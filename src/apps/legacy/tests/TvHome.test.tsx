import React, { type ReactNode } from 'react';
import { render } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';

import TvHome from '../routes/TvHome';

const { showItemMock, tvHomeViewMock } = vi.hoisted(() => ({
    showItemMock: vi.fn(),
    tvHomeViewMock: vi.fn()
}));

vi.mock('hooks/useApi', () => ({
    useApi: () => ({
        api: {},
        serverId: 'server-1',
        user: { Id: 'user-1' }
    })
}));

vi.mock('apps/legacy/features/libraries/api/useResumeItems', () => ({
    useResumeItems: () => ({
        data: { Items: [ { Id: 'resume-1', Name: 'Resume item' } ] }
    })
}));

vi.mock('apps/legacy/features/libraries/api/useNextUp', () => ({
    useNextUp: () => ({ data: { Items: [] } })
}));

vi.mock('apps/legacy/features/libraries/api/useLatestMedia', () => ({
    useLatestMedia: () => ({
        data: [ { Id: 'latest-1', Name: 'Latest item' } ]
    })
}));

vi.mock('apps/modern/features/libraries/hooks/api/useItems', () => ({
    useItems: () => ({ data: { Items: [] } })
}));

vi.mock('components/cardbuilder/utils/url', () => ({
    getCardImageUrl: vi.fn(() => ({ imgUrl: '/image.jpg' }))
}));

vi.mock('components/router/appRouter', () => ({
    appRouter: { showItem: showItemMock }
}));

vi.mock('components/Page', () => ({
    default: ({ children }: { children: ReactNode }) => children
}));

vi.mock('lib/globalize', () => ({
    default: { translate: (key: string) => key }
}));

vi.mock('../routes/TvHomeView', () => ({
    TvHomeView: (props: unknown) => {
        tvHomeViewMock(props);
        return null;
    }
}));

describe('TvHome', () => {
    test('uses existing queries and opens highlighted media through the existing router', () => {
        render(<TvHome />);

        const props = tvHomeViewMock.mock.calls.at(-1)?.[0];
        expect(props.rows.map((row: { id: string }) => row.id)).toEqual([
            'continue-watching',
            'recently-added'
        ]);

        props.onSelect(props.hero.item);
        expect(showItemMock).toHaveBeenCalledWith(props.hero.item, 'server-1', { serverId: 'server-1' });
    });
});
