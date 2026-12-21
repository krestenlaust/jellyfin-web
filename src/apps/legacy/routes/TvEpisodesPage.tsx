import React, { type FC } from 'react';

import type { ItemDto } from 'types/base/models/item-dto';

import { TvSeasonEpisode } from './TvSeasonView';
import { TvSkeletonList } from './TvSkeleton';
import './tvHome.scss';
import './tvDetails.scss';

interface TvEpisodesPageProps {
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
    onLoadMore: () => void;
}

const TvEpisodesPage: FC<TvEpisodesPageProps> = ({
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
    onLoadMore
}) => {
    const visibleEpisodes = episodes.slice(0, visibleEpisodeCount);

    return (
        <div className='tv-episodes-page'>
            <div className='tv-episodes-seasons' role='group' aria-label={translate('HeaderSeasons')}>
                {seasons.map(season => {
                    const label = season.Name ?? `${translate('Season')} ${season.IndexNumber ?? ''}`;
                    return (
                        <button
                            type='button'
                            key={season.Id}
                            className='tv-episodes-season focusable'
                            aria-pressed={season.Id === selectedSeasonId}
                            onFocus={() => onSelectSeason(season)}
                            onClick={() => onSelectSeason(season)}
                        >
                            {label}
                        </button>
                    );
                })}
            </div>
            <div className='tv-rows-viewport tv-season-episode-viewport tv-episodes-viewport'>
                {isLoading ? (
                    <TvSkeletonList count={5} />
                ) : (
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
                )}
            </div>
        </div>
    );
};

export default TvEpisodesPage;
