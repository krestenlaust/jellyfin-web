import { describe, expect, test, vi } from 'vitest';

import { LEGACY_USER_ROUTES } from '../routes/legacyRoutes/user';

vi.mock('components/layoutManager', () => ({
    default: { tv: true }
}));

describe('legacy user routes', () => {
    test('omits the legacy home route in TV layout', () => {
        expect(LEGACY_USER_ROUTES.find(route => route.path === 'home')).toBeUndefined();
    });
});
