import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import type { ItemDto } from 'types/base/models/item-dto';

import type { TvHomeCard } from '../routes/tvHomeModel';
import { TvHomeView } from '../routes/TvHomeView';

const hero: ItemDto = {
    Id: 'hero-1',
    Type: 'Series',
    Name: 'Hero title',
    Overview: 'Hero overview',
    ProductionYear: 2025,
    OfficialRating: 'TV-14',
    CommunityRating: 8.4,
    Genres: [ 'Drama', 'Fantasy' ],
    RecursiveItemCount: 12,
    RunTimeTicks: 36000000000,
    UserData: { Key: 'hero-1', PlaybackPositionTicks: 9000000000 }
};

const nextEpisode: ItemDto = {
    Id: 'next-episode',
    Type: 'Episode',
    SeriesId: 'hero-1',
    SeriesName: 'Hero title',
    IndexNumber: 2,
    Name: 'Next episode',
    Overview: 'Next episode overview',
    RunTimeTicks: 36000000000
};

const previewItem: ItemDto = {
    Id: 'preview-1',
    Type: 'Series',
    Name: 'Preview title',
    Overview: 'Preview overview',
    ProductionYear: 2026
};

function makeCard(item: ItemDto, nextUpItem?: ItemDto, watched = false): TvHomeCard {
    return { item, nextUpItem, progressItem: item, watched };
}

const heroCard = makeCard(hero, nextEpisode);
const previewCard = makeCard(previewItem);

describe('TvHomeView', () => {
    test('opens the highlighted series and shows watched and next-episode information', () => {
        const onSelect = vi.fn();
        const { container } = render(
            <TvHomeView
                hero={heroCard}
                rows={[ { id: 'continue-watching', titleKey: 'HeaderContinueWatching', items: [ heroCard ] } ]}
                getImageUrl={() => '/image.jpg'}
                onSelect={onSelect}
                translate={(key: string) => key}
            />
        );

        const heroElement = container.querySelector<HTMLElement>('.tv-hero')!;
        const heroRegion = within(heroElement);

        expect(heroRegion.getByRole('heading', { name: 'Hero title' })).toBeInTheDocument();
        expect(screen.getByText('HeaderContinueWatching')).toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '25');
        expect(heroRegion.getByText('Unplayed')).toBeInTheDocument();
        expect(heroRegion.getByText('NextUp: 2. Next episode')).toBeInTheDocument();
        expect(heroRegion.getByText('Next episode overview')).toBeInTheDocument();
        expect(heroRegion.getByText('Drama, Fantasy')).toBeInTheDocument();
        const rating = heroRegion.getByText('8.4').closest('.tv-rating');
        expect(rating?.querySelector('.tv-rating-star')).toHaveTextContent('star');
        expect(rating?.querySelector('.tv-rating-star')).toHaveAttribute('aria-hidden', 'true');
        expect(heroRegion.getByText('1h')).toBeInTheDocument();
        expect(heroRegion.getByText('12 Episodes')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Play' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'ButtonInfo' })).not.toBeInTheDocument();

        fireEvent.click(container.querySelector('.tv-hero')!);
        expect(onSelect).toHaveBeenCalledWith(hero);
    });

    test('keeps the hero on the most recent item and shows focused card info inline', () => {
        const onSelect = vi.fn();
        const { container } = render(
            <TvHomeView
                hero={heroCard}
                rows={[ {
                    id: 'continue-watching',
                    titleKey: 'HeaderContinueWatching',
                    items: [ heroCard, previewCard ]
                } ]}
                getImageUrl={() => '/image.jpg'}
                onSelect={onSelect}
                translate={(key: string) => key}
            />
        );

        const previewButton = screen.getByRole('button', { name: 'Preview title' });
        fireEvent.focus(previewButton);

        expect(screen.getByRole('heading', { name: 'Hero title' })).toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: 'Preview title' })).not.toBeInTheDocument();
        expect(previewButton.querySelector('.tv-card-hero-title')).toHaveTextContent('Preview title');
        expect(previewButton.querySelector('.tv-card-hero-overview')).toHaveTextContent('Preview overview');
        expect(previewButton.querySelector('.tv-card-hero-meta')).toHaveTextContent('2026');

        fireEvent.keyDown(container.querySelector('.tv-hero')!, { key: 'Enter' });
        expect(onSelect).toHaveBeenCalledWith(hero);
    });

    test('shows skeleton placeholders while the home rows load', () => {
        const { container } = render(
            <TvHomeView
                isLoading
                rows={[]}
                getImageUrl={() => '/image.jpg'}
                onSelect={vi.fn()}
                translate={(key: string) => key}
            />
        );

        expect(container.querySelector('.tv-skeleton-hero')).toBeInTheDocument();
        expect(container.querySelectorAll('.tv-row-skeleton')).toHaveLength(3);
        expect(container.querySelector('.tv-empty')).not.toBeInTheDocument();
    });

    test('does not change the hero preview on mouse hover', () => {
        render(
            <TvHomeView
                hero={heroCard}
                rows={[ { id: 'continue-watching', titleKey: 'HeaderContinueWatching', items: [ heroCard, previewCard ] } ]}
                getImageUrl={() => '/image.jpg'}
                onSelect={vi.fn()}
                translate={(key: string) => key}
            />
        );

        const previewButton = screen.getByRole('button', { name: 'Preview title' });
        fireEvent.mouseEnter(previewButton);
        expect(screen.getByRole('heading', { name: 'Hero title' })).toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: 'Preview title' })).not.toBeInTheDocument();

        fireEvent.focus(previewButton);
        expect(screen.getByRole('heading', { name: 'Hero title' })).toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: 'Preview title' })).not.toBeInTheDocument();
        expect(previewButton.querySelector('.tv-card-hero-title')).toHaveTextContent('Preview title');
    });

    test('mouse click focuses a card first and opens it on the second click', () => {
        const onSelect = vi.fn();
        render(
            <TvHomeView
                hero={heroCard}
                rows={[ { id: 'continue-watching', titleKey: 'HeaderContinueWatching', items: [ heroCard, previewCard ] } ]}
                getImageUrl={() => '/image.jpg'}
                onSelect={onSelect}
                translate={(key: string) => key}
            />
        );

        const previewButton = screen.getByRole('button', { name: 'Preview title' });
        fireEvent.mouseDown(previewButton);
        fireEvent.click(previewButton, { detail: 1 });
        expect(document.activeElement).toBe(previewButton);
        expect(onSelect).not.toHaveBeenCalled();

        fireEvent.mouseDown(previewButton);
        fireEvent.click(previewButton, { detail: 1 });
        expect(onSelect).toHaveBeenCalledWith(previewItem);
    });

    test('returns from hero to the previously focused card when arrowing down', () => {
        const { container } = render(
            <TvHomeView
                hero={heroCard}
                rows={[ { id: 'continue-watching', titleKey: 'HeaderContinueWatching', items: [ heroCard, previewCard ] } ]}
                getImageUrl={() => '/image.jpg'}
                onSelect={vi.fn()}
                translate={(key: string) => key}
            />
        );

        const cards = container.querySelectorAll<HTMLElement>('.tv-card[data-copy="1"]');
        const heroElement = container.querySelector<HTMLElement>('.tv-hero');

        fireEvent.focus(cards[1]);
        fireEvent.keyDown(cards[1], { key: 'ArrowUp' });
        expect(document.activeElement).toBe(heroElement);

        fireEvent.keyDown(heroElement!, { key: 'ArrowDown' });
        expect(document.activeElement).toBe(cards[1]);
    });
});
