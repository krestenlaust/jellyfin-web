import React, { type FC, memo, useEffect, useRef } from 'react';

import type { ItemDto } from 'types/base/models/item-dto';

import { getTvProgress } from './tvHomeModel';
import { getEpisodeTitle } from './tvDetailsModel';
import TvDetailsSidebar from './TvDetailsSidebar';
import { TvSkeletonList, TvSkeletonSidebar } from './TvSkeleton';
import { focusElement, focusFirstFocusable, hasFocusableToLeftInPane } from './tvPaneNavigation';
import './tvHome.scss';
import './tvDetails.scss';

interface TvSeasonEpisodeProps {
    episode: ItemDto;
    imageUrl?: string;
    selected: boolean;
    onSelect: (episode: ItemDto) => void;
    onPlay: (episode: ItemDto) => void;
}

export const TvSeasonEpisode = memo(function TvSeasonEpisodeComponent({ episode, imageUrl, selected, onSelect, onPlay }: TvSeasonEpisodeProps) {
    const progress = getTvProgress(episode);
    const played = episode.UserData?.Played === true;
    const title = getEpisodeTitle(episode);

    return (
        <button
            type='button'
            className={`tv-season-episode focusable${selected ? ' selected' : ''}${played ? ' watched' : ''}`}
            aria-label={title ?? undefined}
            aria-pressed={selected}
            data-detail-episode-id={episode.Id}
            onFocus={() => onSelect(episode)}
            onClick={() => onPlay(episode)}
        >
            <span className='tv-season-episode-image'>
                {imageUrl && <img src={imageUrl} alt='' loading='lazy' decoding='async' />}
                {!imageUrl && <span className='tv-season-episode-fallback'>{episode.Name}</span>}
                {played && (
                    <span className='tv-episode-watched' aria-hidden='true'>
                        <span className='material-icons'>check</span>
                    </span>
                )}
                {progress > 0 && (
                    <span
                        className='tv-progress'
                        role='progressbar'
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={progress}
                    >
                        <span className='tv-progress-fill' style={{ width: `${progress}%` }} />
                    </span>
                )}
            </span>
            <span className='tv-season-episode-content'>
                <span className='tv-season-episode-title'>{title}</span>
                {episode.Overview && <span className='tv-season-episode-overview'>{episode.Overview}</span>}
            </span>
        </button>
    );
});

export interface TvSeasonViewProps {
    item?: ItemDto;
    series?: ItemDto;
    seasons: ItemDto[];
    episodes: ItemDto[];
    selectedSeasonId?: string;
    selectedEpisodeId?: string;
    visibleEpisodeCount: number;
    isLoading: boolean;
    getImageUrl: (item: ItemDto, width: number) => string | undefined;
    translate: (key: string) => string;
    onPlay: (item: ItemDto) => void;
    onSelectSeason: (season: ItemDto) => void;
    onSelectEpisode: (episode: ItemDto) => void;
    onShowSeries: () => void;
    onLoadMore: () => void;
}

export const TvSeasonView: FC<TvSeasonViewProps> = ({
    item,
    series,
    seasons,
    episodes,
    selectedSeasonId,
    selectedEpisodeId,
    visibleEpisodeCount,
    isLoading,
    getImageUrl,
    translate,
    onPlay,
    onSelectSeason,
    onSelectEpisode,
    onShowSeries,
    onLoadMore
}) => {
    const selectedSeason = seasons.find(season => season.Id === selectedSeasonId);
    const visibleEpisodes = episodes.slice(0, visibleEpisodeCount);
    const viewRef = useRef<HTMLDivElement>(null);
    let content: React.ReactNode = null;

    useEffect(() => {
        const view = viewRef.current;
        if (!view) return;

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            const target = event.target as HTMLElement;

            if (event.key === 'ArrowRight') {
                if (!target.closest('.tv-details-sidebar')) return;
                if (!focusFirstFocusable(view.querySelector<HTMLElement>('.tv-season-browser'))) return;
            } else {
                const browser = view.querySelector<HTMLElement>('.tv-season-browser');
                if (!target.closest('.tv-season-browser') || !browser) return;
                if (hasFocusableToLeftInPane(target, browser)) return;
                const sidebar = view.querySelector<HTMLElement>('.tv-details-sidebar');
                const railItem = sidebar?.querySelector<HTMLElement>('.tv-season-rail-item[aria-pressed="true"]')
                    ?? sidebar?.querySelector<HTMLElement>('.tv-season-rail-item')
                    ?? sidebar?.querySelector<HTMLElement>('.tv-button');
                if (!focusElement(railItem)) return;
            }

            event.preventDefault();
            event.stopPropagation();
        };

        view.addEventListener('keydown', onKeyDown);
        return () => view.removeEventListener('keydown', onKeyDown);
    }, []);

    if (isLoading) {
        content = <TvSkeletonList count={4} />;
    } else if (series) {
        content = (
            <>
                <div className='tv-season-episodes'>
                    {visibleEpisodes.map(episode => (
                        <TvSeasonEpisode
                            key={episode.Id}
                            episode={episode}
                            imageUrl={getImageUrl(episode, 480)}
                            selected={episode.Id === selectedEpisodeId}
                            onSelect={onSelectEpisode}
                            onPlay={onPlay}
                        />
                    ))}
                </div>
                {visibleEpisodeCount < episodes.length && (
                    <button
                        type='button'
                        className='tv-button tv-button-secondary focusable tv-details-more'
                        onClick={onLoadMore}
                    >
                        {translate('ShowMore')}
                    </button>
                )}
            </>
        );
    } else if (item?.Genres?.length) {
        content = <p className='tv-details-genres'>{item.Genres.join(', ')}</p>;
    }

    return (
        <div ref={viewRef} className={`tv-home tv-details tv-season-details${series ? '' : ' tv-season-details-generic'}`}>
            {isLoading ? (
                <TvSkeletonSidebar compact />
            ) : (series || item) && (
                <TvDetailsSidebar
                    mode='season'
                    item={item}
                    series={series}
                    seasons={seasons}
                    selectedSeasonId={selectedSeasonId}
                    translate={translate}
                    onSelectSeason={onSelectSeason}
                    onShowSeries={onShowSeries}
                />
            )}
            <section className='tv-season-browser' aria-label={selectedSeason?.Name ?? translate('Episodes')}>
                {series || isLoading ? (
                    <div className='tv-rows-viewport tv-season-episode-viewport'>
                        {content}
                    </div>
                ) : content}
            </section>
        </div>
    );
};
