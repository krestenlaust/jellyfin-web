import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';

import type { ItemDto } from 'types/base/models/item-dto';

const useItemsMock = vi.fn();

vi.mock('apps/modern/features/libraries/hooks/api/useItems', () => ({
    useItems: (...args: unknown[]) => useItemsMock(...args)
}));

vi.mock('hooks/useApi', () => ({
    useApi: () => ({
        api: {},
        serverId: 'server-1',
        user: { Id: 'user-1' }
    })
}));

const showItemMock = vi.fn();
vi.mock('components/router/appRouter', () => ({
    appRouter: { showItem: (...args: unknown[]) => showItemMock(...args) }
}));

vi.mock('lib/globalize', () => ({
    default: { translate: (key: string) => key }
}));

vi.mock('components/Page', () => ({
    default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>
}));

vi.mock('components/cardbuilder/utils/url', () => ({
    getCardImageUrl: () => ({ imgUrl: '/image.jpg' })
}));

vi.mock('usehooks-ts', () => ({
    useDebounceValue: (value: string) => [ value, () => undefined ]
}));

import TvSearch from '../routes/TvSearch';

const movie: ItemDto = { Id: 'movie-1', Type: 'Movie', Name: '3 Body Problem Movie' };
const series: ItemDto = { Id: 'series-1', Type: 'Series', Name: '3 Body Problem' };

describe('TvSearch', () => {
    beforeEach(() => {
        useItemsMock.mockReset();
        showItemMock.mockReset();
        useItemsMock.mockReturnValue({ data: { Items: [ movie, series ] }, isPending: false });
    });

    test('browses a populated default grid sorted by least recently played', () => {
        const { container } = render(<TvSearch />);

        expect(useItemsMock).toHaveBeenCalledWith(expect.objectContaining({
            searchTerm: undefined,
            includeItemTypes: [ 'Movie', 'Series' ],
            sortBy: [ 'DatePlayed', 'SortName' ],
            sortOrder: [ 'Ascending' ],
            limit: 24
        }));
        expect(screen.getByRole('button', { name: '3 Body Problem' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: '3 Body Problem Movie' })).toBeInTheDocument();
        expect(container.querySelectorAll('.tv-search-card')).toHaveLength(2);
    });

    test('shows poster skeletons while results load', () => {
        useItemsMock.mockReturnValue({ data: undefined, isPending: true });
        const { container } = render(<TvSearch />);

        expect(container.querySelectorAll('.tv-skeleton-poster')).toHaveLength(18);
        expect(container.querySelector('.tv-search-card')).not.toBeInTheDocument();
    });

    test('builds the query from the on-screen keyboard', () => {
        render(<TvSearch />);

        for (const label of [ '3', 'ButtonSpace', 'B', 'O', 'D', 'Y' ]) {
            fireEvent.click(document.querySelector(`.tv-key[aria-label="${label}"]`)!);
        }

        expect(document.querySelector('.tv-search-query')?.textContent).toBe('3 BODY');
        expect(useItemsMock).toHaveBeenLastCalledWith(expect.objectContaining({
            searchTerm: '3 BODY',
            sortBy: undefined,
            sortOrder: undefined,
            limit: 60
        }));

        fireEvent.click(document.querySelector('.tv-key[aria-label="Delete"]')!);
        expect(document.querySelector('.tv-search-query')?.textContent).toBe('3 BOD');

        fireEvent.click(document.querySelector('.tv-key[aria-label="Reset"]')!);
        expect(document.querySelector('.tv-search-query')?.textContent).toBe('Search');
    });

    test('opens a result through the shared item route', () => {
        render(<TvSearch />);
        fireEvent.click(screen.getByRole('button', { name: '3 Body Problem' }));

        expect(showItemMock).toHaveBeenCalledWith(series, 'server-1', { serverId: 'server-1' });
    });
});
