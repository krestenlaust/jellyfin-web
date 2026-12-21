import React, { memo } from 'react';

import type { ItemDto } from 'types/base/models/item-dto';

import { getTvEndsAt, getTvItemTitle } from './tvDetailsModel';
import './tvHome.scss';
import './tvDetails.scss';

export type TvDetailsPage = 'play' | 'episodes' | 'subtitles' | 'credits' | 'details';

export interface TvPlaybackOptions {
    mediaSourceId?: string;
    audioStreamIndex?: number;
    subtitleStreamIndex?: number;
}

interface TvDetailsSidebarProps {
    item?: ItemDto;
    series?: ItemDto;
    playItem?: ItemDto;
    playLabel?: string;
    seasons?: ItemDto[];
    selectedSeasonId?: string;
    mode?: 'series' | 'season';
    activePage?: TvDetailsPage;
    isFavorite?: boolean;
    isPlayed?: boolean;
    canFavorite?: boolean;
    canMarkPlayed?: boolean;
    translate: (key: string) => string;
    onPageChange?: (page: TvDetailsPage) => void;
    onPlay?: () => void;
    onSelectSeason?: (season: ItemDto) => void;
    onShowSeries?: () => void;
    onOpenEpisodes?: () => void;
    onShowMediaInfo?: () => void;
    onToggleFavorite?: () => void;
    onTogglePlayed?: () => void;
}

function getEndsAtLabel(playItem: ItemDto | undefined, isSeasonMode: boolean, translate: (key: string) => string) {
    if (isSeasonMode) return undefined;
    const endsAt = getTvEndsAt(playItem);
    return endsAt ? translate('EndsAtValue').replace('{0}', endsAt) : undefined;
}

function getFavoriteLabel(translate: (key: string) => string, isFavorite: boolean) {
    return translate(isFavorite ? 'Favorite' : 'AddToFavorites');
}

function getPlayedLabel(translate: (key: string) => string, isPlayed: boolean) {
    return translate(isPlayed ? 'MarkUnplayed' : 'MarkPlayed');
}

const TvDetailsSidebar = memo(function TvDetailsSidebarComponent({
    item,
    series,
    playItem,
    playLabel: customPlayLabel,
    seasons = [],
    selectedSeasonId,
    mode = 'series',
    activePage = 'play',
    isFavorite = false,
    isPlayed = false,
    canFavorite = false,
    canMarkPlayed = false,
    translate,
    onPageChange,
    onPlay,
    onSelectSeason,
    onShowSeries,
    onOpenEpisodes,
    onShowMediaInfo,
    onToggleFavorite,
    onTogglePlayed
}: TvDetailsSidebarProps) {
    const titleItem = series ?? item;

    if (!titleItem) return null;

    const isSeasonMode = mode === 'season';
    const defaultPlayLabel = playItem?.UserData?.PlaybackPositionTicks ? translate('ButtonResume') : translate('Play');
    const playLabel = customPlayLabel ?? defaultPlayLabel;
    const genres = titleItem.Genres?.slice(0, 2).join(', ');
    const endsAtLabel = getEndsAtLabel(playItem, isSeasonMode, translate);
    const favoriteLabel = getFavoriteLabel(translate, isFavorite);
    const playedLabel = getPlayedLabel(translate, isPlayed);
    const hasUserActions = !isSeasonMode && Boolean(onShowMediaInfo || (onToggleFavorite && canFavorite) || (onTogglePlayed && canMarkPlayed));
    let context: string | null | undefined;
    if (item?.Type === 'Episode') {
        context = item.SeasonName;
    } else if (item?.Type === 'Season') {
        context = item.Name;
    }

    const selectPage = (page: TvDetailsPage) => {
        onPageChange?.(page);
    };

    return (
        <aside className={`tv-details-sidebar${isSeasonMode ? ' tv-season-sidebar' : ''}`}>
            <div className='tv-details-sidebar-content'>
                <header className='tv-details-sidebar-header'>
                    <h1>{getTvItemTitle(titleItem)}</h1>
                    {context && <p className='tv-details-context'>{context}</p>}
                    {!isSeasonMode && (
                        <>
                            <div className='tv-details-meta'>
                                {titleItem.ProductionYear && <span>{titleItem.ProductionYear}</span>}
                                {titleItem.OfficialRating && <span>{titleItem.OfficialRating}</span>}
                                {titleItem.CommunityRating != null && (
                                    <span className='tv-rating'>
                                        <span className='material-icons tv-rating-star' aria-hidden='true'>star</span>
                                        {titleItem.CommunityRating.toFixed(1)}
                                    </span>
                                )}
                                {genres && <span>{genres}</span>}
                            </div>
                            {endsAtLabel && <p className='tv-details-ends-at'>{endsAtLabel}</p>}
                            {titleItem.Overview && <p className='tv-details-overview'>{titleItem.Overview}</p>}
                        </>
                    )}
                    {!isSeasonMode && hasUserActions && (
                        <div className='tv-user-actions'>
                            {onToggleFavorite && canFavorite && (
                                <button
                                    type='button'
                                    className='tv-button-compact tv-icon-button noautofocus focusable'
                                    aria-label={favoriteLabel}
                                    title={favoriteLabel}
                                    aria-pressed={isFavorite}
                                    onClick={onToggleFavorite}
                                >
                                    <span className='material-icons' aria-hidden='true'>star</span>
                                </button>
                            )}
                            {onTogglePlayed && canMarkPlayed && (
                                <button
                                    type='button'
                                    className='tv-button-compact tv-icon-button noautofocus focusable'
                                    aria-label={playedLabel}
                                    title={playedLabel}
                                    aria-pressed={isPlayed}
                                    onClick={onTogglePlayed}
                                >
                                    <span className='material-icons' aria-hidden='true'>check</span>
                                </button>
                            )}
                            {onShowMediaInfo && (
                                <button
                                    type='button'
                                    className='tv-button-compact tv-icon-button noautofocus focusable'
                                    aria-label={translate('MoreMediaInfo')}
                                    title={translate('MoreMediaInfo')}
                                    onClick={onShowMediaInfo}
                                >
                                    <span className='material-icons' aria-hidden='true'>info</span>
                                </button>
                            )}
                        </div>
                    )}
                    {!isSeasonMode && (
                        <nav className='tv-details-nav' aria-label={translate('Menu')}>
                            {onPlay && (
                                <button
                                    type='button'
                                    className='tv-nav-button tv-nav-button-primary focusable'
                                    disabled={!playItem}
                                    aria-current={activePage === 'play' ? 'page' : undefined}
                                    onFocus={() => selectPage('play')}
                                    onClick={() => onPlay()}
                                >
                                    {playLabel}
                                </button>
                            )}
                            {onOpenEpisodes && (
                                <button
                                    type='button'
                                    className='tv-nav-button focusable'
                                    aria-current={activePage === 'episodes' ? 'page' : undefined}
                                    onFocus={() => selectPage('episodes')}
                                    onClick={() => {
                                        selectPage('episodes');
                                        onOpenEpisodes();
                                    }}
                                >
                                    {translate('Episodes')}
                                </button>
                            )}
                            {onPageChange && (
                                <>
                                    <button
                                        type='button'
                                        className='tv-nav-button focusable'
                                        aria-current={activePage === 'subtitles' ? 'page' : undefined}
                                        onFocus={() => selectPage('subtitles')}
                                        onClick={() => selectPage('subtitles')}
                                    >
                                        {translate('Subtitles')}
                                    </button>
                                    <button
                                        type='button'
                                        className='tv-nav-button focusable'
                                        aria-current={activePage === 'credits' ? 'page' : undefined}
                                        onFocus={() => selectPage('credits')}
                                        onClick={() => selectPage('credits')}
                                    >
                                        {translate('HeaderCastAndCrew')}
                                    </button>
                                    <button
                                        type='button'
                                        className='tv-nav-button focusable'
                                        aria-current={activePage === 'details' ? 'page' : undefined}
                                        onFocus={() => selectPage('details')}
                                        onClick={() => selectPage('details')}
                                    >
                                        {translate('Details')}
                                    </button>
                                </>
                            )}
                        </nav>
                    )}
                    {isSeasonMode && (
                        <div className='tv-actions'>
                            {onShowSeries && (
                                <button
                                    type='button'
                                    className='tv-button tv-button-secondary focusable'
                                    onClick={onShowSeries}
                                >
                                    {translate('Series')}
                                </button>
                            )}
                        </div>
                    )}
                </header>
                {isSeasonMode && (
                    <nav className='tv-season-rail' aria-label={translate('HeaderSeasons')}>
                        <h2>{translate('HeaderSeasons')}</h2>
                        {seasons.map(season => {
                            const label = season.Name ?? `${translate('Season')} ${season.IndexNumber ?? ''}`;
                            const episodeCount = season.ChildCount ?? season.RecursiveItemCount;

                            return (
                                <button
                                    type='button'
                                    key={season.Id}
                                    className='tv-season-rail-item focusable'
                                    aria-pressed={season.Id === selectedSeasonId}
                                    onFocus={() => onSelectSeason?.(season)}
                                    onClick={() => onSelectSeason?.(season)}
                                >
                                    <span className='tv-season-rail-name'>{label}</span>
                                    {episodeCount != null && (
                                        <span className='tv-season-rail-count'>{episodeCount} {translate('Episodes')}</span>
                                    )}
                                </button>
                            );
                        })}
                    </nav>
                )}
            </div>
        </aside>
    );
});

export default TvDetailsSidebar;
