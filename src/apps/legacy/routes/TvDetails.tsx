import { ImageType } from '@jellyfin/sdk/lib/generated-client/models/image-type';
import { ItemFields } from '@jellyfin/sdk/lib/generated-client/models/item-fields';
import type { BaseItemPerson } from '@jellyfin/sdk/lib/generated-client/models/base-item-person';
import { getShowApi } from '@jellyfin/sdk/lib/utils/api/show-api';
import { getUserDataApi } from '@jellyfin/sdk/lib/utils/api/user-data-api';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { type FC, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { getNextUpQuery } from 'apps/legacy/features/libraries/api/useNextUp';
import Page from 'components/Page';
import { CardShape } from 'components/cardbuilder/utils/shape';
import { getCardImageUrl } from 'components/cardbuilder/utils/url';
import itemHelper from 'components/itemHelper';
import { playbackManager } from 'components/playback/playbackmanager';
import { appRouter } from 'components/router/appRouter';
import { useApi } from 'hooks/useApi';
import { getItemQuery } from 'hooks/useItem';
import globalize from 'lib/globalize';
import { ServerConnections } from 'lib/jellyfin-apiclient';
import type { ItemDto } from 'types/base/models/item-dto';
import Events from 'utils/events';

import { TvDetailsView } from './TvDetailsView';
import { TvSeasonView } from './TvSeasonView';
import type { TvDetailsPage, TvPlaybackOptions } from './TvDetailsSidebar';
import {
    getDefaultSeason,
    getRouteSeasonId,
    getSeriesId,
    sortEpisodes,
    TV_DETAILS_BATCH_SIZE
} from './tvDetailsModel';

const detailFields = [ ItemFields.Overview, ItemFields.PrimaryImageAspectRatio, ItemFields.ChildCount, ItemFields.MediaSources, ItemFields.People, ItemFields.Genres, ItemFields.Studios ];
const detailImageTypes = [ ImageType.Primary, ImageType.Backdrop, ImageType.Thumb ];

type TvDetailsMode = 'series' | 'season';

function getTvDetailsPath(seriesId: string, serverId?: string, seasonId?: string): string {
    const serverQuery = serverId ? `&serverId=${serverId}` : '';
    const seasonQuery = seasonId ? `&seasonId=${seasonId}` : '';
    return `tvdetails?id=${seriesId}${serverQuery}${seasonQuery}`;
}

function getPlayItem(selectedItem?: ItemDto, nextUpItem?: ItemDto, series?: ItemDto): ItemDto | undefined {
    return nextUpItem ?? selectedItem ?? series;
}

function getSeriesRedirect(
    mode: TvDetailsMode,
    fromSeries: boolean,
    seriesId?: string,
    serverId?: string
): string | undefined {
    if (mode !== 'season' || fromSeries || !seriesId || !serverId) return undefined;
    return getTvDetailsPath(seriesId, serverId);
}

function isSeasonExplorerAllowed(mode: TvDetailsMode, fromSeries: boolean): boolean {
    return mode !== 'season' || fromSeries;
}

function getInitialPage(seasonId?: string): TvDetailsPage {
    return seasonId ? 'episodes' : 'play';
}

function isExplorerOpen(overlayOpen: boolean, activePage: TvDetailsPage): boolean {
    if (overlayOpen) return true;
    return activePage === 'episodes';
}

function canSearchForSubtitles(user: ReturnType<typeof useApi>['user'], playItem?: ItemDto) {
    return Boolean(playItem && user && itemHelper.canEditSubtitles(user, playItem));
}

function openSubtitleEditor(playItem: ItemDto | undefined, routeServerId?: string, currentServerId?: string) {
    if (!playItem?.Id) return;
    const serverId = playItem.ServerId ?? routeServerId ?? currentServerId;
    if (!serverId) return;
    void import('components/subtitleeditor/subtitleeditor').then(({ default: subtitleEditor }) => {
        subtitleEditor.show(playItem.Id!, serverId).catch(() => undefined);
    }).catch(() => undefined);
}

function openMediaInfo(playItem: ItemDto | undefined, routeServerId?: string, currentServerId?: string) {
    if (!playItem?.Id) return;
    const serverId = playItem.ServerId ?? routeServerId ?? currentServerId;
    if (!serverId) return;
    void import('components/itemMediaInfo/itemMediaInfo').then(({ default: itemMediaInfo }) => {
        itemMediaInfo.show(playItem.Id!, serverId).catch(() => undefined);
    }).catch(() => undefined);
}

interface TvDetailsProps {
    mode?: TvDetailsMode;
}

const TvDetails: FC<TvDetailsProps> = ({ mode = 'series' }) => {
    const [ searchParams ] = useSearchParams();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const itemId = searchParams.get('id') ?? undefined;
    const routeSeriesId = searchParams.get('seriesId') ?? undefined;
    const fromSeries = searchParams.get('from') === 'series' && Boolean(routeSeriesId);
    const routeServerId = searchParams.get('serverId') ?? searchParams.get('serverid') ?? undefined;
    const initialSeasonId = searchParams.get('seasonId') ?? undefined;
    const overlayOpen = mode === 'season';
    const [ activePage, setActivePage ] = useState<TvDetailsPage>(() => getInitialPage(initialSeasonId));
    const explorerOpen = isExplorerOpen(overlayOpen, activePage);
    const { api: currentApi, user, serverId: currentServerId } = useApi();
    const userId = user?.Id ?? undefined;
    const api = useMemo(() => {
        if (routeServerId && routeServerId !== currentServerId) {
            return ServerConnections.getApi(routeServerId) ?? currentApi;
        }
        return currentApi;
    }, [ currentApi, currentServerId, routeServerId ]);

    const itemQuery = useQuery(getItemQuery(api, itemId, userId));
    const item = itemQuery.data;
    const seriesId = getSeriesId(item) ?? routeSeriesId;
    const seriesQuery = useQuery(getItemQuery(api, seriesId, userId));
    const series = item?.Type === 'Series' ? item : seriesQuery.data;

    const nextUpQuery = useQuery({
        ...getNextUpQuery(api, {
            seriesId,
            userId,
            limit: 1,
            fields: detailFields,
            enableUserData: true,
            enableImageTypes: detailImageTypes,
            imageTypeLimit: 1,
            enableTotalRecordCount: false
        }),
        enabled: Boolean(api && seriesId && userId)
    });
    const nextUpItem = nextUpQuery.data?.Items?.[0];

    const seasonsQuery = useQuery({
        queryKey: [ 'TvDetails', 'Seasons', routeServerId, seriesId, userId ],
        queryFn: async ({ signal }) => {
            const response = await getShowApi(api!).getSeasons({
                seriesId: seriesId!,
                userId,
                fields: detailFields,
                enableUserData: true,
                enableImageTypes: detailImageTypes,
                imageTypeLimit: 1
            }, { signal });
            return response.data;
        },
        enabled: Boolean(api && seriesId && userId)
    });
    const seasons = useMemo(() => seasonsQuery.data?.Items ?? [], [ seasonsQuery.data ]);
    const routeSeasonId = searchParams.get('seasonId') ?? getRouteSeasonId(item);
    const defaultSeason = getDefaultSeason(seasons);

    const [ selectedSeasonId, setSelectedSeasonId ] = useState<string>();
    const [ selectedItem, setSelectedItem ] = useState<ItemDto>();
    const [ selectedEpisodeId, setSelectedEpisodeId ] = useState<string>();
    const [ visibleEpisodeCount, setVisibleEpisodeCount ] = useState(TV_DETAILS_BATCH_SIZE);
    const activeSeasonId = selectedSeasonId ?? routeSeasonId ?? defaultSeason?.Id ?? undefined;
    const redirectSeriesId = routeSeriesId ?? seriesId;
    const redirectServerId = series?.ServerId ?? item?.ServerId ?? routeServerId ?? currentServerId;
    const seriesRedirect = getSeriesRedirect(mode, fromSeries, redirectSeriesId, redirectServerId);

    useEffect(() => {
        if (!seriesRedirect) return;
        void appRouter.show(seriesRedirect, undefined, true);
    }, [ seriesRedirect ]);

    const episodesQuery = useQuery({
        queryKey: [ 'TvDetails', 'Episodes', routeServerId, seriesId, activeSeasonId, userId ],
        queryFn: async ({ signal }) => {
            const response = await getShowApi(api!).getEpisodes({
                seriesId: seriesId!,
                seasonId: activeSeasonId,
                userId,
                fields: detailFields,
                enableUserData: true,
                enableImageTypes: detailImageTypes,
                imageTypeLimit: 1
            }, { signal });
            return response.data;
        },
        enabled: explorerOpen && Boolean(api && seriesId && activeSeasonId && userId)
    });
    const episodes = useMemo(() => sortEpisodes(episodesQuery.data?.Items ?? []), [ episodesQuery.data ]);

    const previousItemId = useRef(itemId);
    useEffect(() => {
        if (previousItemId.current === itemId) return;
        previousItemId.current = itemId;
        setActivePage(getInitialPage(initialSeasonId));
    }, [ initialSeasonId, itemId ]);

    useEffect(() => {
        setSelectedItem(item);
        setSelectedEpisodeId(item?.Type === 'Episode' ? item.Id ?? undefined : undefined);
        setSelectedSeasonId(undefined);
        setVisibleEpisodeCount(TV_DETAILS_BATCH_SIZE);
    }, [ item ]);

    useEffect(() => {
        if (explorerOpen) return;
        setSelectedItem(item);
        setSelectedEpisodeId(item?.Type === 'Episode' ? item.Id ?? undefined : undefined);
        setSelectedSeasonId(undefined);
    }, [ explorerOpen, item ]);

    useEffect(() => {
        setVisibleEpisodeCount(TV_DETAILS_BATCH_SIZE);
    }, [ activeSeasonId ]);

    useLayoutEffect(() => {
        if (!explorerOpen) return;
        const viewport = document.querySelector<HTMLElement>('.tv-season-episode-viewport');
        if (viewport) viewport.scrollTop = 0;
    }, [ activeSeasonId, explorerOpen ]);

    useLayoutEffect(() => {
        if (!explorerOpen || !selectedEpisodeId) return;
        const viewport = document.querySelector<HTMLElement>('.tv-season-episode-viewport');
        const element = Array.from(viewport?.querySelectorAll<HTMLElement>('[data-detail-episode-id]') ?? [])
            .find(candidate => candidate.dataset.detailEpisodeId === selectedEpisodeId);
        if (!viewport || !element) return;

        const viewportRect = viewport.getBoundingClientRect();
        const elementRect = element.getBoundingClientRect();
        if (elementRect.top < viewportRect.top) {
            viewport.scrollTop += elementRect.top - viewportRect.top - 16;
        } else if (elementRect.bottom > viewportRect.bottom) {
            viewport.scrollTop += elementRect.bottom - viewportRect.bottom + 16;
        }
    }, [ explorerOpen, selectedEpisodeId, episodes ]);

    useEffect(() => {
        if (!overlayOpen) return;
        const overlay = document.querySelector<HTMLElement>('.tv-season-overlay');
        const target = overlay?.querySelector<HTMLElement>(
            '[data-detail-episode-id].selected, .tv-season-rail-item[aria-pressed="true"], .tv-season-episode, .tv-season-rail-item, button'
        );
        target?.focus({ preventScroll: true });
    }, [ activeSeasonId, overlayOpen ]);

    const previousOverlayOpen = useRef(overlayOpen);
    useEffect(() => {
        if (previousOverlayOpen.current && !overlayOpen) {
            const seasonId = selectedSeasonId ?? activeSeasonId;
            const seasonButton = Array.from(document.querySelectorAll<HTMLElement>('[data-season-id]'))
                .find(element => element.dataset.seasonId === seasonId);
            seasonButton?.focus({ preventScroll: true });
        }
        previousOverlayOpen.current = overlayOpen;
    }, [ activeSeasonId, overlayOpen, selectedSeasonId ]);

    const selectedEpisodeIndex = episodes.findIndex(episode => episode.Id === selectedEpisodeId);
    let requiredEpisodeCount = TV_DETAILS_BATCH_SIZE;
    if (selectedEpisodeIndex >= 0) {
        requiredEpisodeCount = Math.ceil((selectedEpisodeIndex + 1) / TV_DETAILS_BATCH_SIZE) * TV_DETAILS_BATCH_SIZE;
    }
    const episodeCount = Math.max(visibleEpisodeCount, requiredEpisodeCount);
    const playItem = getPlayItem(selectedItem, nextUpItem, series);

    const getImageUrl = useCallback((itemToImage: ItemDto, width: number) => getCardImageUrl({
        api,
        item: itemToImage,
        options: {
            width,
            preferThumb: true,
            showTitle: true
        },
        shape: CardShape.Backdrop
    }).imgUrl, [ api ]);

    const getBackdropUrl = useCallback((itemToImage: ItemDto, width: number) => getCardImageUrl({
        api,
        item: itemToImage,
        options: {
            width,
            preferThumb: false,
            showTitle: false
        },
        shape: CardShape.Backdrop
    }).imgUrl, [ api ]);

    const getPersonImageUrl = useCallback((person: BaseItemPerson) => {
        if (!api || !person.Id || !person.PrimaryImageTag) return undefined;
        return getCardImageUrl({
            api,
            item: person as unknown as ItemDto,
            options: {
                width: 260,
                preferThumb: false,
                showTitle: false
            },
            shape: CardShape.Portrait
        }).imgUrl;
    }, [ api ]);

    const actionItem = series ?? item;
    const isFavorite = Boolean(actionItem?.UserData?.IsFavorite);
    const isPlayed = Boolean(actionItem?.UserData?.Played);
    const canFavorite = Boolean(actionItem?.Id && itemHelper.canRate(actionItem));
    const canMarkPlayed = Boolean(actionItem?.Id && itemHelper.canMarkPlayed(actionItem));

    const updateUserData = useCallback((target: ItemDto, userData: ItemDto['UserData']) => {
        if (!api || !userId || !target.Id) return;
        queryClient.setQueryData<ItemDto>(
            getItemQuery(api, target.Id, userId).queryKey,
            (previous) => previous ? {
                ...previous,
                UserData: {
                    ...previous.UserData,
                    ...userData
                } as ItemDto['UserData']
            } : previous
        );
    }, [ api, queryClient, userId ]);

    const onToggleFavorite = useCallback(async () => {
        if (!api || !userId || !actionItem?.Id) return;
        const userDataApi = getUserDataApi(api);
        const response = actionItem.UserData?.IsFavorite ?
            await userDataApi.unmarkFavoriteItem({ userId, itemId: actionItem.Id }) :
            await userDataApi.markFavoriteItem({ userId, itemId: actionItem.Id });
        updateUserData(actionItem, response.data);
    }, [ actionItem, api, updateUserData, userId ]);

    const onTogglePlayed = useCallback(async () => {
        if (!api || !userId || !actionItem?.Id) return;
        const userDataApi = getUserDataApi(api);
        const response = actionItem.UserData?.Played ?
            await userDataApi.markUnplayedItem({ userId, itemId: actionItem.Id }) :
            await userDataApi.markPlayedItem({ userId, itemId: actionItem.Id });
        updateUserData(actionItem, response.data);
    }, [ actionItem, api, updateUserData, userId ]);

    const onPlay = useCallback((itemToPlay: ItemDto, playbackOptions?: TvPlaybackOptions) => {
        const playServerId = itemToPlay.ServerId ?? routeServerId ?? currentServerId;
        if (!itemToPlay.Id || !playServerId) return;

        void playbackManager.play({
            ids: [ itemToPlay.Id ],
            serverId: playServerId,
            startPositionTicks: itemToPlay.UserData?.Played ? 0 : itemToPlay.UserData?.PlaybackPositionTicks || 0,
            enableNextEpisodeAutoPlay: false,
            mediaSourceId: playbackOptions?.mediaSourceId,
            audioStreamIndex: playbackOptions?.audioStreamIndex,
            subtitleStreamIndex: playbackOptions?.subtitleStreamIndex
        });
    }, [ currentServerId, routeServerId ]);

    const onSelectSeason = useCallback((season: ItemDto) => {
        if (mode === 'season') {
            setSelectedSeasonId(season.Id ?? undefined);
            setSelectedItem(season);
            setSelectedEpisodeId(undefined);
            return;
        }

        setActivePage('episodes');
        setSelectedSeasonId(season.Id ?? undefined);
        setSelectedEpisodeId(undefined);
    }, [ mode ]);

    const onSelectEpisode = useCallback((episode: ItemDto) => {
        setSelectedItem(episode);
        setSelectedEpisodeId(episode.Id ?? undefined);
    }, []);

    const onShowSeries = useCallback(() => {
        if (!overlayOpen) return;

        const seriesItemId = series?.Id ?? seriesId;
        const serverId = series?.ServerId ?? item?.ServerId ?? routeServerId ?? currentServerId;
        if (seriesItemId && serverId) {
            navigate(`/${getTvDetailsPath(seriesItemId, serverId)}`, { replace: true });
        } else {
            void appRouter.back();
        }
    }, [ currentServerId, overlayOpen, item, navigate, routeServerId, series, seriesId ]);

    const onSearchSubtitles = useCallback(() => {
        openSubtitleEditor(playItem, routeServerId, currentServerId);
    }, [ currentServerId, playItem, routeServerId ]);

    const onShowMediaInfo = useCallback(() => {
        openMediaInfo(playItem, routeServerId, currentServerId);
    }, [ currentServerId, playItem, routeServerId ]);

    useEffect(() => {
        const onPlaybackStop = () => {
            void queryClient.invalidateQueries({ queryKey: [ 'TvDetails' ] });
            if (!userId) return;
            void queryClient.invalidateQueries({ queryKey: [ 'User', userId, 'Items' ] });
            void queryClient.invalidateQueries({ queryKey: [ 'User', userId, 'NextUp' ] });
            void queryClient.invalidateQueries({ queryKey: [ 'User', userId, 'ResumeItems' ] });
        };

        Events.on(playbackManager, 'playbackstop', onPlaybackStop);
        return () => Events.off(playbackManager, 'playbackstop', onPlaybackStop);
    }, [ queryClient, userId ]);

    const canSearchSubtitles = canSearchForSubtitles(user, playItem);

    const onLoadMore = useCallback(() => {
        setVisibleEpisodeCount(count => count + TV_DETAILS_BATCH_SIZE);
    }, []);

    const onShowMetadata = useCallback((metadataItem: ItemDto) => {
        const targetServerId = metadataItem.ServerId ?? routeServerId ?? currentServerId;
        if (!targetServerId) return;
        appRouter.showItem(metadataItem, targetServerId, { serverId: targetServerId });
    }, [ currentServerId, routeServerId ]);

    const translate = useCallback((key: string) => globalize.translate(key), []);
    const seriesLoading = itemQuery.isPending || Boolean(seriesId && seasonsQuery.isPending);
    const episodesLoading = explorerOpen
        && (seriesLoading || Boolean(activeSeasonId && episodesQuery.isPending));

    const backdropUrl = useMemo(() => {
        const source = series ?? selectedItem;
        return source ? getBackdropUrl(source, 1920) : undefined;
    }, [ getBackdropUrl, selectedItem, series ]);

    if (!isSeasonExplorerAllowed(mode, fromSeries)) return null;

    return (
        <Page
            id='tvDetailsPage'
            className='mainAnimatedPage tv-home-page tv-details-page'
            isBackButtonEnabled
            shouldAutoFocus={!overlayOpen && Boolean(selectedItem)}
        >
            <div
                className='tv-details-page-content'
                aria-hidden={overlayOpen || undefined}
                ref={(element) => {
                    element?.toggleAttribute('inert', overlayOpen);
                }}
            >
                <TvDetailsView
                    item={selectedItem}
                    playItem={playItem}
                    playLabel={nextUpItem ? translate('PlayNext') : undefined}
                    series={series}
                    nextUpItem={nextUpItem}
                    seasons={seasons}
                    episodes={episodes}
                    selectedSeasonId={activeSeasonId}
                    selectedEpisodeId={selectedEpisodeId}
                    visibleEpisodeCount={episodeCount}
                    isEpisodesLoading={episodesLoading}
                    isLoading={seriesLoading}
                    backdropUrl={backdropUrl}
                    activePage={activePage}
                    isFavorite={isFavorite}
                    isPlayed={isPlayed}
                    canFavorite={canFavorite}
                    canMarkPlayed={canMarkPlayed}
                    getImageUrl={getImageUrl}
                    getPersonImageUrl={getPersonImageUrl}
                    translate={translate}
                    onPlay={onPlay}
                    onSelectSeason={onSelectSeason}
                    onSelectEpisode={onSelectEpisode}
                    onLoadMore={onLoadMore}
                    onPageChange={setActivePage}
                    onShowMetadata={onShowMetadata}
                    onSearchSubtitles={onSearchSubtitles}
                    canSearchSubtitles={canSearchSubtitles}
                    onShowMediaInfo={playItem ? onShowMediaInfo : undefined}
                    onToggleFavorite={onToggleFavorite}
                    onTogglePlayed={onTogglePlayed}
                />
            </div>
            {overlayOpen && (
                <div
                    className='tv-season-overlay focuscontainer-y'
                    role='dialog'
                    aria-modal='true'
                    aria-label={translate('Episodes')}
                >
                    <TvSeasonView
                        item={selectedItem}
                        series={series}
                        seasons={seasons}
                        episodes={episodes}
                        selectedSeasonId={activeSeasonId}
                        selectedEpisodeId={selectedEpisodeId}
                        visibleEpisodeCount={episodeCount}
                        isLoading={episodesLoading}
                        getImageUrl={getImageUrl}
                        translate={translate}
                        onPlay={onPlay}
                        onSelectSeason={onSelectSeason}
                        onSelectEpisode={onSelectEpisode}
                        onShowSeries={onShowSeries}
                        onLoadMore={onLoadMore}
                    />
                </div>
            )}
        </Page>
    );
};

export default TvDetails;
