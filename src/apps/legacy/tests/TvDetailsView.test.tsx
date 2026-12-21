import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import type { ItemDto } from 'types/base/models/item-dto';

import { TvDetailsView } from '../routes/TvDetailsView';

const series: ItemDto = { Id: 'series-1', Type: 'Series', Name: 'Series', Overview: 'Series overview', CommunityRating: 8.4 };
const season: ItemDto = {
    Id: 'season-1',
    Type: 'Season',
    SeriesId: 'series-1',
    Name: 'Season 1',
    IndexNumber: 1,
    Overview: 'Season overview',
    ChildCount: 12
};
const secondSeason: ItemDto = { ...season, Id: 'season-2', Name: 'Season 2', IndexNumber: 2, ChildCount: 10 };
const movie: ItemDto = { Id: 'movie-1', Type: 'Movie', Name: 'Movie', Overview: 'Movie overview', Genres: [ 'Drama' ] };
const nextEpisode: ItemDto = {
    Id: 'episode-next',
    Type: 'Episode',
    SeriesId: 'series-1',
    SeasonId: 'season-1',
    IndexNumber: 2,
    Name: 'Next episode',
    Overview: 'Next episode overview',
    RunTimeTicks: 1000,
    UserData: { Key: 'episode-next', PlaybackPositionTicks: 250 }
};

const defaultProps = {
    item: series,
    playItem: series,
    playLabel: 'PlayNext',
    series,
    seasons: [ season, secondSeason ],
    getImageUrl: () => '/image.jpg',
    translate: (key: string) => key,
    onPlay: vi.fn(),
    onSelectSeason: vi.fn()
};

describe('TvDetailsView series frontpage', () => {
    test('keeps the play page clear of season cards so the backdrop stays visible', () => {
        const { container } = render(<TvDetailsView { ...defaultProps } />);

        expect(screen.getByRole('heading', { name: 'Series' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'PlayNext' })).toBeInTheDocument();
        const rating = screen.getByText('8.4').closest('.tv-rating');
        expect(rating?.querySelector('.tv-rating-star')).toHaveTextContent('star');
        expect(rating?.querySelector('.tv-rating-star')).toHaveAttribute('aria-hidden', 'true');
        expect(container.querySelector('.tv-series-seasons')).not.toBeInTheDocument();
        expect(container.querySelector('.tv-series-season')).not.toBeInTheDocument();
        expect(container.querySelector('.tv-series-viewport')).toHaveClass('tv-play-viewport');
        expect(container.querySelector('.tv-hero')).not.toBeInTheDocument();
    });

    test('plays the selected next item from the left sidebar', () => {
        const onPlay = vi.fn();
        render(<TvDetailsView { ...defaultProps } onPlay={onPlay} />);

        fireEvent.click(screen.getByRole('button', { name: 'PlayNext' }));
        expect(onPlay).toHaveBeenCalledWith(series);
    });

    test('shows the next episode without adding another playback action', () => {
        const { container } = render(
            <TvDetailsView { ...defaultProps } nextUpItem={nextEpisode} playItem={nextEpisode} />
        );

        expect(container.querySelector('.tv-next-episode')).toHaveAttribute('data-next-episode-id', 'episode-next');
        expect(screen.getByText('NextUp')).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: '2. Next episode' })).toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '25');
        expect(screen.getAllByRole('button', { name: 'PlayNext' })).toHaveLength(1);
        expect(container.querySelector('.tv-next-episode-timeline')).toBeInTheDocument();
    });

    test('keeps movie playback controls in the left sidebar', () => {
        const { container } = render(
            <TvDetailsView
                { ...defaultProps }
                item={movie}
                series={undefined}
                seasons={[]}
                playItem={movie}
                playLabel={undefined}
            />
        );

        expect(screen.getByRole('heading', { name: 'Movie' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
        expect(container.querySelector('.tv-details-sidebar')?.textContent).toContain('Play');
        expect(container.querySelector('.tv-series-viewport')).toBeInTheDocument();
        expect(container.querySelector('.tv-hero')).not.toBeInTheDocument();
    });

    test('provides episodes, user data, and playback track controls', () => {
        const onSelectSeason = vi.fn();
        const onToggleFavorite = vi.fn();
        const onTogglePlayed = vi.fn();
        const onPlay = vi.fn();
        const nextEpisodeWithTracks: ItemDto = {
            ...nextEpisode,
            MediaSources: [{
                Id: 'source-1',
                DefaultAudioStreamIndex: 1,
                DefaultSubtitleStreamIndex: 2,
                MediaStreams: [
                    { Type: 'Audio', Index: 0, DisplayTitle: 'French' },
                    { Type: 'Audio', Index: 1, DisplayTitle: 'English' },
                    { Type: 'Subtitle', Index: 2, DisplayTitle: 'English' }
                ]
            }]
        };

        render(
            <TvDetailsView
                { ...defaultProps }
                nextUpItem={nextEpisodeWithTracks}
                playItem={nextEpisodeWithTracks}
                backdropUrl='/backdrop.jpg'
                canFavorite
                canMarkPlayed
                onSelectSeason={onSelectSeason}
                onToggleFavorite={onToggleFavorite}
                onTogglePlayed={onTogglePlayed}
                onPlay={onPlay}
            />
        );

        fireEvent.click(screen.getByRole('button', { name: 'Episodes' }));
        expect(onSelectSeason).toHaveBeenCalledWith(season);
        fireEvent.click(screen.getByRole('button', { name: 'AddToFavorites' }));
        expect(onToggleFavorite).toHaveBeenCalledTimes(1);
        fireEvent.click(screen.getByRole('button', { name: 'MarkPlayed' }));
        expect(onTogglePlayed).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole('button', { name: 'Subtitles' }));
        fireEvent.click(screen.getByRole('button', { name: 'Off' }));
        fireEvent.click(screen.getByRole('button', { name: 'PlayNext' }));
        expect(onPlay).toHaveBeenCalledWith(nextEpisodeWithTracks, {
            mediaSourceId: 'source-1',
            audioStreamIndex: 1,
            subtitleStreamIndex: -1
        });
    });

    test('embeds the episode browser in the right pane', () => {
        const onSelectEpisode = vi.fn();
        const onPlay = vi.fn();
        const episode: ItemDto = {
            ...nextEpisode,
            Id: 'episode-1',
            IndexNumber: 1,
            Name: 'First episode',
            Overview: 'First overview'
        };
        const { container } = render(
            <TvDetailsView
                { ...defaultProps }
                episodes={[ episode ]}
                selectedSeasonId={season.Id ?? undefined}
                selectedEpisodeId={episode.Id ?? undefined}
                onSelectEpisode={onSelectEpisode}
                onPlay={onPlay}
            />
        );

        fireEvent.focus(screen.getByRole('button', { name: 'Episodes' }));
        expect(container.querySelector('.tv-episodes-page')).toBeInTheDocument();
        const episodeButton = screen.getByRole('button', { name: '1. First episode' });
        fireEvent.focus(episodeButton);
        expect(onSelectEpisode).toHaveBeenCalledWith(episode);
        fireEvent.click(episodeButton);
        expect(onPlay).toHaveBeenCalledWith(episode);
    });

    test('shows cast and crew on the credits page', () => {
        const seriesWithPeople: ItemDto = {
            ...series,
            People: [
                { Id: 'person-1', Name: 'Alice Actor', Type: 'Actor', Role: 'Hero' },
                { Id: 'person-2', Name: 'Bob Director', Type: 'Director' }
            ]
        };
        render(
            <TvDetailsView
                { ...defaultProps }
                item={seriesWithPeople}
                series={seriesWithPeople}
            />
        );

        fireEvent.click(screen.getByRole('button', { name: 'Subtitles' }));
        fireEvent.click(screen.getByRole('button', { name: 'HeaderCastAndCrew' }));
        expect(screen.getByRole('heading', { name: 'HeaderCastAndCrew' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Alice Actor' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Bob Director' })).toBeInTheDocument();
    });

    test('exposes the subtitle search action on the subtitles page', () => {
        const onSearchSubtitles = vi.fn();
        render(
            <TvDetailsView
                { ...defaultProps }
                onSearchSubtitles={onSearchSubtitles}
            />
        );

        fireEvent.click(screen.getByRole('button', { name: 'Subtitles' }));
        fireEvent.click(screen.getByRole('button', { name: 'EditSubtitles' }));
        expect(onSearchSubtitles).toHaveBeenCalledTimes(1);
    });

    test('shows skeleton placeholders instead of a loading message', () => {
        const { container } = render(
            <TvDetailsView
                { ...defaultProps }
                item={undefined}
                playItem={undefined}
                series={undefined}
                isLoading
            />
        );

        expect(container.querySelector('.tv-skeleton-sidebar-title')).toBeInTheDocument();
        expect(container.querySelectorAll('.tv-skeleton-list-item').length).toBeGreaterThan(0);
        expect(container.textContent).not.toContain('Loading');
    });

    test('shows metadata links on the details page and opens the browse pages', () => {
        const onShowMetadata = vi.fn();
        const seriesWithMetadata: ItemDto = {
            ...series,
            GenreItems: [
                { Id: 'genre-1', Name: 'Drama' },
                { Id: 'genre-2', Name: 'Sci-Fi' }
            ],
            Studios: [ { Id: 'studio-1', Name: 'Nordisk Film' } ],
            People: [
                { Id: 'person-dir', Name: 'Director Person', Type: 'Director' },
                { Id: 'person-writer', Name: 'Writer Person', Type: 'Writer' },
                { Id: 'person-actor', Name: 'Actor Person', Type: 'Actor' }
            ]
        };
        render(
            <TvDetailsView
                { ...defaultProps }
                item={seriesWithMetadata}
                series={seriesWithMetadata}
                onShowMetadata={onShowMetadata}
            />
        );

        fireEvent.click(screen.getByRole('button', { name: 'Details' }));
        expect(screen.getByRole('heading', { name: 'Details' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Drama' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Nordisk Film' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Director Person' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Writer Person' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Actor Person' })).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: 'Drama' }));
        expect(onShowMetadata).toHaveBeenCalledWith(expect.objectContaining({ Id: 'genre-1', Type: 'Genre' }));
        fireEvent.click(screen.getByRole('button', { name: 'Nordisk Film' }));
        expect(onShowMetadata).toHaveBeenCalledWith(expect.objectContaining({ Id: 'studio-1', Type: 'Studio' }));
        fireEvent.click(screen.getByRole('button', { name: 'Director Person' }));
        expect(onShowMetadata).toHaveBeenCalledWith(expect.objectContaining({ Id: 'person-dir', Type: 'Person' }));
    });

    test('opens the person page from cast and crew credits', () => {
        const onShowMetadata = vi.fn();
        const seriesWithPeople: ItemDto = {
            ...series,
            People: [ { Id: 'person-actor', Name: 'Alice Actor', Type: 'Actor', Role: 'Hero' } ]
        };
        render(
            <TvDetailsView
                { ...defaultProps }
                item={seriesWithPeople}
                series={seriesWithPeople}
                onShowMetadata={onShowMetadata}
            />
        );

        fireEvent.click(screen.getByRole('button', { name: 'HeaderCastAndCrew' }));
        fireEvent.click(screen.getByRole('button', { name: 'Alice Actor' }));
        expect(onShowMetadata).toHaveBeenCalledWith(expect.objectContaining({ Id: 'person-actor', Type: 'Person' }));
    });

    test('moves focus from the sidebar to the top of the content and back to the active page', () => {
        const seriesWithMetadata: ItemDto = {
            ...series,
            GenreItems: [ { Id: 'genre-1', Name: 'Drama' } ],
            Studios: [ { Id: 'studio-1', Name: 'Studio A' } ]
        };
        render(
            <TvDetailsView
                { ...defaultProps }
                item={seriesWithMetadata}
                series={seriesWithMetadata}
                activePage='details'
                onShowMetadata={vi.fn()}
            />
        );

        const detailsButton = screen.getByRole('button', { name: 'Details' });
        const genreButton = screen.getByRole('button', { name: 'Drama' });
        const studioButton = screen.getByRole('button', { name: 'Studio A' });

        detailsButton.focus();
        fireEvent.keyDown(detailsButton, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(genreButton);
        expect(document.activeElement).not.toBe(studioButton);

        fireEvent.keyDown(genreButton, { key: 'ArrowLeft' });
        expect(document.activeElement).toBe(detailsButton);
    });

    test('enters the top of cast and crew from the sidebar', () => {
        const seriesWithPeople: ItemDto = {
            ...series,
            People: [
                { Id: 'person-1', Name: 'Alice Actor', Type: 'Actor' },
                { Id: 'person-2', Name: 'Bob Actor', Type: 'Actor' }
            ]
        };
        render(
            <TvDetailsView
                { ...defaultProps }
                item={seriesWithPeople}
                series={seriesWithPeople}
                activePage='credits'
                onShowMetadata={vi.fn()}
            />
        );

        const creditsButton = screen.getByRole('button', { name: 'HeaderCastAndCrew' });
        creditsButton.focus();
        fireEvent.keyDown(creditsButton, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Alice Actor' }));
    });

    test('navigates horizontally within wrapped season buttons and exits from the first item', () => {
        const specials: ItemDto = { ...season, Id: 'season-0', Name: 'Specials', IndexNumber: 0 };
        render(
            <TvDetailsView
                { ...defaultProps }
                seasons={[ specials, season, secondSeason ]}
                activePage='episodes'
                onSelectSeason={vi.fn()}
            />
        );

        const specialsButton = screen.getByRole('button', { name: 'Specials' });
        const seasonOneButton = screen.getByRole('button', { name: /Season 1/ });
        const seasonTwoButton = screen.getByRole('button', { name: /Season 2/ });

        seasonTwoButton.focus();
        fireEvent.keyDown(seasonTwoButton, { key: 'ArrowLeft' });
        expect(document.activeElement).toBe(seasonOneButton);

        seasonOneButton.focus();
        fireEvent.keyDown(seasonOneButton, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(seasonTwoButton);

        specialsButton.focus();
        fireEvent.keyDown(specialsButton, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(seasonOneButton);

        seasonTwoButton.focus();
        fireEvent.keyDown(seasonTwoButton, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(seasonTwoButton);

        specialsButton.focus();
        fireEvent.keyDown(specialsButton, { key: 'ArrowLeft' });
        expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Episodes' }));
    });

    test('opens media info from the sidebar info button', () => {
        const onShowMediaInfo = vi.fn();
        render(<TvDetailsView { ...defaultProps } onShowMediaInfo={onShowMediaInfo} />);

        const infoButton = screen.getByRole('button', { name: 'MoreMediaInfo' });
        expect(infoButton).toContainElement(infoButton.querySelector('.material-icons'));
        expect(infoButton.textContent).toContain('info');
        fireEvent.click(infoButton);
        expect(onShowMediaInfo).toHaveBeenCalledTimes(1);
    });

    test('enters the episodes page on the first episode rather than the season selector', () => {
        const episode: ItemDto = {
            ...nextEpisode,
            Id: 'episode-1',
            IndexNumber: 1,
            Name: 'First episode',
            Overview: 'First overview'
        };
        render(
            <TvDetailsView
                { ...defaultProps }
                episodes={[ episode ]}
                selectedSeasonId={season.Id ?? undefined}
                activePage='episodes'
            />
        );

        const episodesButton = screen.getByRole('button', { name: 'Episodes' });
        const firstEpisodeButton = screen.getByRole('button', { name: '1. First episode' });
        const firstSeasonButton = screen.getByRole('button', { name: /Season 1/ });

        episodesButton.focus();
        fireEvent.keyDown(episodesButton, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(firstEpisodeButton);
        expect(document.activeElement).not.toBe(firstSeasonButton);
    });
});
