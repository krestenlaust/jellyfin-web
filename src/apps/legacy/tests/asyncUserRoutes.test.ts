import { describe, expect, test, vi } from 'vitest';

import { ASYNC_USER_ROUTES } from '../routes/asyncRoutes/user';

vi.mock('components/layoutManager', () => ({
    default: { tv: true }
}));

describe('legacy async user routes', () => {
    test('lazy-loads the TV home, series details, and season explorer routes in TV layout', () => {
        expect(ASYNC_USER_ROUTES).toContainEqual({ path: 'home', page: 'TvHome' });
        expect(ASYNC_USER_ROUTES).toContainEqual({ path: 'tvdetails', page: 'TvDetails' });
        expect(ASYNC_USER_ROUTES).toContainEqual({ path: 'tvseason', page: 'TvSeason' });
        expect(ASYNC_USER_ROUTES).toContainEqual({ path: 'search', page: 'TvSearch' });
        expect(ASYNC_USER_ROUTES).not.toContainEqual({ path: 'search', page: 'search' });
    });
});
