import React, { type FC, useCallback, useEffect, useRef, useState } from 'react';

import type { BaseItemPerson } from '@jellyfin/sdk/lib/generated-client/models/base-item-person';
import type { ItemDto } from 'types/base/models/item-dto';

import { getTvProgress } from './tvHomeModel';
import { formatTvRuntime, getDefaultSeason, getEpisodeTitle } from './tvDetailsModel';
import TvCreditsPage from './TvCreditsPage';
import TvDetailsInfoPage from './TvDetailsInfoPage';
import TvDetailsSidebar, { type TvDetailsPage, type TvPlaybackOptions } from './TvDetailsSidebar';
import TvEpisodesPage from './TvEpisodesPage';
import TvSubtitlesPage from './TvSubtitlesPage';
import { TvSkeletonList, TvSkeletonSidebar } from './TvSkeleton';
import { focusElement, focusFirstFocusable, hasFocusableToLeftInPane, isInWrappedGroup, moveInWrappedGroup } from './tvPaneNavigation';
import './tvHome.scss';
import './tvDetails.scss';

export interface TvDetailsViewProps {
    item?: ItemDto;
    playItem?: ItemDto;
    playLabel?: string;
    series?: ItemDto;
    nextUpItem?: ItemDto;
    seasons: ItemDto[];
    episodes?: ItemDto[];
    selectedSeasonId?: string;
    selectedEpisodeId?: string;
    visibleEpisodeCount?: number;
    isEpisodesLoading?: boolean;
    isLoading?: boolean;
    backdropUrl?: string;
    activePage?: TvDetailsPage;
    isFavorite?: boolean;
    isPlayed?: boolean;
    canFavorite?: boolean;
    canMarkPlayed?: boolean;
    getImageUrl: (item: ItemDto, width: number) => string | undefined;
    getPersonImageUrl?: (person: BaseItemPerson) => string | undefined;
    translate: (key: string) => string;
    onPlay: (item: ItemDto, options?: TvPlaybackOptions) => void;
    onSelectSeason: (season: ItemDto) => void;
    onSelectEpisode?: (episode: ItemDto) => void;
    onLoadMore?: () => void;
    onPageChange?: (page: TvDetailsPage) => void;
    onShowMetadata?: (item: ItemDto) => void;
    onSearchSubtitles?: () => void;
    canSearchSubtitles?: boolean;
    onShowMediaInfo?: () => void;
    onToggleFavorite?: () => void;
    onTogglePlayed?: () => void;
}

function navigateTvDetailsPanes(layout: HTMLElement, target: HTMLElement, key: string): boolean {
    if (key === 'ArrowRight') {
        if (target.closest('.tv-details-sidebar')) {
            const browser = layout.querySelector<HTMLElement>('.tv-series-browser');
            const firstEpisode = browser?.querySelector<HTMLElement>('.tv-episodes-viewport .tv-season-episode');
            return firstEpisode ? focusElement(firstEpisode) : focusFirstFocusable(browser);
        }
        if (isInWrappedGroup(target)) {
            moveInWrappedGroup(target, 'right');
            return true;
        }
        return false;
    }

    const browser = layout.querySelector<HTMLElement>('.tv-series-browser');
    if (!target.closest('.tv-series-browser') || !browser) return false;
    if (moveInWrappedGroup(target, 'left')) return true;
    if (!isInWrappedGroup(target) && hasFocusableToLeftInPane(target, browser)) return false;

    const sidebar = layout.querySelector<HTMLElement>('.tv-details-sidebar');
    const navButton = sidebar?.querySelector<HTMLElement>('.tv-nav-button[aria-current="page"]')
        ?? sidebar?.querySelector<HTMLElement>('.tv-nav-button');
    return focusElement(navButton);
}

export const TvDetailsView: FC<TvDetailsViewProps> = ({
    item,
    playItem,
    playLabel,
    series,
    nextUpItem,
    seasons,
    episodes = [],
    selectedSeasonId,
    selectedEpisodeId,
    visibleEpisodeCount = 24,
    isEpisodesLoading = false,
    isLoading = false,
    backdropUrl,
    activePage,
    isFavorite = false,
    isPlayed = false,
    canFavorite = false,
    canMarkPlayed = false,
    getImageUrl,
    getPersonImageUrl,
    translate,
    onPlay,
    onSelectSeason,
    onSelectEpisode,
    onLoadMore,
    onPageChange,
    onShowMetadata,
    onSearchSubtitles,
    canSearchSubtitles = true,
    onShowMediaInfo,
    onToggleFavorite,
    onTogglePlayed
}) => {
    const [ internalPage, setInternalPage ] = useState<TvDetailsPage>('play');
    const [ audioStreamIndex, setAudioStreamIndex ] = useState<number>();
    const [ subtitleStreamIndex, setSubtitleStreamIndex ] = useState<number>(-1);
    const [ loadedBackdropUrl, setLoadedBackdropUrl ] = useState<string>();
    const layoutRef = useRef<HTMLDivElement>(null);
    const page = activePage ?? internalPage;
    const changePage = onPageChange ?? setInternalPage;

    useEffect(() => {
        const layout = layoutRef.current;
        if (!layout) return;

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            if (!navigateTvDetailsPanes(layout, event.target as HTMLElement, event.key)) return;
            event.preventDefault();
            event.stopPropagation();
        };

        layout.addEventListener('keydown', onKeyDown);
        return () => layout.removeEventListener('keydown', onKeyDown);
    }, []);

    useEffect(() => {
        if (!backdropUrl) {
            setLoadedBackdropUrl(undefined);
            return;
        }
        let cancelled = false;
        const reveal = () => {
            if (!cancelled) setLoadedBackdropUrl(backdropUrl);
        };
        const loader = new Image();
        loader.decoding = 'async';
        loader.src = backdropUrl;
        if (typeof loader.decode === 'function') {
            loader.decode().then(reveal, reveal);
        } else if (loader.complete) {
            reveal();
        } else {
            loader.onload = reveal;
            loader.onerror = reveal;
        }
        return () => {
            cancelled = true;
        };
    }, [ backdropUrl ]);

    useEffect(() => {
        const source = playItem?.MediaSources?.[0];
        const audio = source?.MediaStreams?.filter(stream => stream.Type === 'Audio') ?? [];
        setAudioStreamIndex(source?.DefaultAudioStreamIndex ?? audio[0]?.Index);
        setSubtitleStreamIndex(source?.DefaultSubtitleStreamIndex ?? -1);
    }, [ playItem ]);

    const handlePlay = useCallback(() => {
        if (!playItem) return;
        const source = playItem.MediaSources?.[0];
        const audio = source?.MediaStreams?.filter(stream => stream.Type === 'Audio') ?? [];
        const subtitles = source?.MediaStreams?.filter(stream => stream.Type === 'Subtitle') ?? [];
        const options: TvPlaybackOptions = {};
        if (source?.Id) options.mediaSourceId = source.Id;
        if (audio.length > 0 && audioStreamIndex != null) options.audioStreamIndex = audioStreamIndex;
        if (subtitles.length > 0) options.subtitleStreamIndex = subtitleStreamIndex;

        if (Object.keys(options).length > 0) {
            onPlay(playItem, options);
        } else {
            onPlay(playItem);
        }
    }, [ audioStreamIndex, onPlay, playItem, subtitleStreamIndex ]);

    const nextEpisodeImage = nextUpItem ? getImageUrl(nextUpItem, 480) : undefined;
    const nextEpisodeProgress = nextUpItem ? getTvProgress(nextUpItem) : 0;
    const nextEpisodeRuntime = nextUpItem ? formatTvRuntime(nextUpItem.RunTimeTicks) : undefined;
    const nextEpisode = nextUpItem ? (
        <article className='tv-next-episode' data-next-episode-id={nextUpItem.Id}>
            <div className='tv-next-episode-image'>
                {nextEpisodeImage && <img src={nextEpisodeImage} alt='' loading='lazy' decoding='async' />}
            </div>
            <div className='tv-next-episode-content'>
                <span className='tv-next-episode-label'>{translate('NextUp')}</span>
                <h2>{getEpisodeTitle(nextUpItem)}</h2>
                {nextEpisodeRuntime && (
                    <div className='tv-next-episode-meta'>
                        <span>{nextEpisodeRuntime}</span>
                    </div>
                )}
                {nextUpItem.Overview && <p>{nextUpItem.Overview}</p>}
                {nextEpisodeProgress > 0 && (
                    <div
                        className='tv-next-episode-timeline'
                        role='progressbar'
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={nextEpisodeProgress}
                    >
                        <span className='tv-progress-fill' style={{ width: `${nextEpisodeProgress}%` }} />
                    </div>
                )}
            </div>
        </article>
    ) : null;

    let content: React.ReactNode = null;
    if (isLoading) {
        content = <TvSkeletonList count={4} />;
    } else if (nextUpItem) {
        content = nextEpisode;
    }

    const titleItem = series ?? item;
    const hasDetails = Boolean(item || series);
    const defaultSeason = getDefaultSeason(seasons) ?? seasons[0];

    const renderPageContent = () => {
        let pageContent: React.ReactNode;
        if (isLoading) {
            pageContent = (
                <div className='tv-rows-viewport tv-series-viewport'>
                    <TvSkeletonList count={4} />
                </div>
            );
        } else if (page === 'episodes') {
            pageContent = (
                <TvEpisodesPage
                    seasons={seasons}
                    episodes={episodes}
                    selectedSeasonId={selectedSeasonId ?? defaultSeason?.Id ?? undefined}
                    selectedEpisodeId={selectedEpisodeId}
                    visibleEpisodeCount={visibleEpisodeCount}
                    isLoading={isEpisodesLoading}
                    getImageUrl={getImageUrl}
                    translate={translate}
                    onPlay={episode => onPlay(episode)}
                    onSelectSeason={onSelectSeason}
                    onSelectEpisode={episode => onSelectEpisode?.(episode)}
                    onLoadMore={() => onLoadMore?.()}
                />
            );
        } else if (page === 'subtitles') {
            pageContent = (
                <div className='tv-rows-viewport tv-series-viewport'>
                    <TvSubtitlesPage
                        playItem={playItem}
                        audioStreamIndex={audioStreamIndex}
                        subtitleStreamIndex={subtitleStreamIndex}
                        onAudioStreamChange={setAudioStreamIndex}
                        onSubtitleStreamChange={setSubtitleStreamIndex}
                        onSearchSubtitles={onSearchSubtitles}
                        canSearchSubtitles={canSearchSubtitles}
                        translate={translate}
                    />
                </div>
            );
        } else if (page === 'credits') {
            pageContent = (
                <div className='tv-rows-viewport tv-series-viewport'>
                    <TvCreditsPage
                        people={titleItem?.People ?? []}
                        getPersonImageUrl={getPersonImageUrl}
                        translate={translate}
                        onSelectPerson={person => onShowMetadata?.({
                            Id: person.Id,
                            Name: person.Name,
                            Type: 'Person',
                            ServerId: titleItem?.ServerId
                        } as ItemDto)}
                    />
                </div>
            );
        } else if (page === 'details') {
            pageContent = (
                <div className='tv-rows-viewport tv-series-viewport'>
                    <TvDetailsInfoPage
                        item={titleItem}
                        translate={translate}
                        onSelectMetadata={onShowMetadata}
                    />
                </div>
            );
        } else {
            pageContent = (
                <div className='tv-rows-viewport tv-series-viewport tv-play-viewport'>
                    {content}
                </div>
            );
        }
        return pageContent;
    };
    const pageContent = renderPageContent();

    return (
        <div ref={layoutRef} className={`tv-home tv-details tv-details-layout${hasDetails ? '' : ' tv-details-layout-generic'}`}>
            {loadedBackdropUrl && (
                <div
                    className='tv-details-backdrop'
                    style={{ backgroundImage: `url("${loadedBackdropUrl}")` }}
                    aria-hidden='true'
                />
            )}
            {isLoading ? (
                <TvSkeletonSidebar />
            ) : (
                <TvDetailsSidebar
                    item={item}
                    series={series}
                    playItem={playItem}
                    playLabel={playLabel}
                    seasons={seasons}
                    activePage={page}
                    isFavorite={isFavorite}
                    isPlayed={isPlayed}
                    canFavorite={canFavorite}
                    canMarkPlayed={canMarkPlayed}
                    translate={translate}
                    onPageChange={changePage}
                    onPlay={handlePlay}
                    onSelectSeason={onSelectSeason}
                    onOpenEpisodes={defaultSeason ? () => onSelectSeason(defaultSeason) : undefined}
                    onToggleFavorite={onToggleFavorite}
                    onTogglePlayed={onTogglePlayed}
                    onShowMediaInfo={onShowMediaInfo}
                />
            )}
            <section key={page} className='tv-series-browser' aria-label={item?.Name ?? undefined}>
                {pageContent}
            </section>
        </div>
    );
};
