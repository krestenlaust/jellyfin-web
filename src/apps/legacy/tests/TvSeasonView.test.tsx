import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import type { ItemDto } from 'types/base/models/item-dto';

import { TvSeasonView } from '../routes/TvSeasonView';

const series: ItemDto = { Id: 'series-1', Type: 'Series', Name: 'Series' };
const season: ItemDto = { Id: 'season-1', Type: 'Season', SeriesId: 'series-1', SeriesName: 'Series', Name: 'Season 1', IndexNumber: 1, ChildCount: 2 };
const secondSeason: ItemDto = { ...season, Id: 'season-2', Name: 'Season 2', IndexNumber: 2, ChildCount: 2 };
const firstEpisode: ItemDto = {
    Id: 'episode-1',
    Type: 'Episode',
    SeriesId: 'series-1',
    SeasonId: 'season-1',
    SeriesName: 'Series',
    SeasonName: 'Season 1',
    IndexNumber: 1,
    Name: 'First episode',
    Overview: 'First overview',
    RunTimeTicks: 1000,
    UserData: { Key: 'episode-1', PlaybackPositionTicks: 250 }
};
const secondEpisode: ItemDto = { ...firstEpisode, Id: 'episode-2', IndexNumber: 2, Name: 'Second episode' };

const defaultProps = {
    item: firstEpisode,
    series,
    seasons: [ season, secondSeason ],
    episodes: [ firstEpisode, secondEpisode ],
    selectedSeasonId: 'season-1',
    selectedEpisodeId: 'episode-1',
    visibleEpisodeCount: 24,
    isLoading: false,
    getImageUrl: () => '/image.jpg',
    translate: (key: string) => key,
    onPlay: vi.fn(),
    onSelectSeason: vi.fn(),
    onSelectEpisode: vi.fn(),
    onShowSeries: vi.fn(),
    onLoadMore: vi.fn()
};

describe('TvSeasonView', () => {
    test('uses a vertical episode explorer with clear selection', () => {
        const onSelectEpisode = vi.fn();
        const onSelectSeason = vi.fn();
        const onShowSeries = vi.fn();
        const onPlay = vi.fn();
        const { container } = render(
            <TvSeasonView
                { ...defaultProps }
                onSelectEpisode={onSelectEpisode}
                onSelectSeason={onSelectSeason}
                onShowSeries={onShowSeries}
                onPlay={onPlay}
            />
        );

        expect(container.querySelector('.tv-season-sidebar')).toBeInTheDocument();
        expect(container.querySelector('.tv-season-rail')).toBeInTheDocument();
        expect(container.querySelector('.tv-season-episode-viewport')).toBeInTheDocument();
        expect(container.querySelector('.tv-detail-hero-compact')).not.toBeInTheDocument();
        expect(container.querySelector('.tv-detail-episode-grid')).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: '1. First episode' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.queryByRole('button', { name: 'Play' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Resume' })).not.toBeInTheDocument();

        fireEvent.focus(screen.getByRole('button', { name: '2. Second episode' }));
        expect(onSelectEpisode).toHaveBeenCalledWith(secondEpisode);
        fireEvent.click(screen.getByRole('button', { name: '2. Second episode' }));
        expect(onPlay).toHaveBeenCalledWith(secondEpisode);
        fireEvent.focus(screen.getByRole('button', { name: /Season 2/ }));
        expect(onSelectSeason).toHaveBeenCalledWith(secondSeason);
        fireEvent.click(screen.getByRole('button', { name: 'Series' }));
        expect(onShowSeries).toHaveBeenCalled();
    });

    test('loads more episodes without changing the vertical layout', () => {
        const onLoadMore = vi.fn();
        const { rerender } = render(
            <TvSeasonView { ...defaultProps } visibleEpisodeCount={ 2 } onLoadMore={onLoadMore} />
        );
        rerender(<TvSeasonView { ...defaultProps } visibleEpisodeCount={ 1 } onLoadMore={onLoadMore} />);

        fireEvent.click(screen.getByRole('button', { name: 'ShowMore' }));
        expect(onLoadMore).toHaveBeenCalled();
        expect(document.querySelector('.tv-season-episode-viewport')).toBeInTheDocument();
    });

    test('shows skeleton placeholders while the season loads', () => {
        const { container } = render(
            <TvSeasonView
                { ...defaultProps }
                item={undefined}
                series={undefined}
                isLoading
            />
        );

        expect(container.querySelector('.tv-skeleton-sidebar-title')).toBeInTheDocument();
        expect(container.querySelectorAll('.tv-skeleton-list-item').length).toBeGreaterThan(0);
        expect(container.textContent).not.toContain('Loading');
    });

    test('moves focus between the season rail and the first episode', () => {
        render(<TvSeasonView { ...defaultProps } />);

        const seasonOne = screen.getByRole('button', { name: /Season 1/ });
        const firstEpisodeButton = screen.getByRole('button', { name: '1. First episode' });

        seasonOne.focus();
        fireEvent.keyDown(seasonOne, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(firstEpisodeButton);

        fireEvent.keyDown(firstEpisodeButton, { key: 'ArrowLeft' });
        expect(document.activeElement).toBe(seasonOne);
    });

    test('marks watched episodes with a check badge', () => {
        const watchedEpisode: ItemDto = {
            ...firstEpisode,
            Id: 'episode-3',
            IndexNumber: 3,
            Name: 'Watched episode',
            UserData: { Key: 'episode-3', Played: true }
        };
        render(<TvSeasonView { ...defaultProps } episodes={[ firstEpisode, watchedEpisode ]} />);

        expect(screen.getByRole('button', { name: '1. First episode' }).querySelector('.tv-episode-watched')).not.toBeInTheDocument();
        const watchedButton = screen.getByRole('button', { name: '3. Watched episode' });
        expect(watchedButton.querySelector('.tv-episode-watched .material-icons')).toHaveTextContent('check');
    });
});
