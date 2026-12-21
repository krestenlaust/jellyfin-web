import type { BaseItemDto } from '@jellyfin/sdk/lib/generated-client/models/base-item-dto';
import type { ApiClient } from 'jellyfin-apiclient';
import { describe, expect, test, vi } from 'vitest';

import { translateItemsForPlayback } from '../../../plugins/syncPlay/core/Helper';

vi.mock('@/lib/jellyfin-apiclient', () => ({
    ServerConnections: { getApi: vi.fn() }
}));

describe('translateItemsForPlayback', () => {
    test('does not fetch the next episode when autoplay is disabled for this play', async () => {
        const episode = {
            Id: 'episode-1',
            Type: 'Episode',
            SeriesId: 'series-1'
        } as BaseItemDto;
        const apiClient = {
            getCurrentUserId: vi.fn().mockReturnValue('user-1'),
            getCurrentUser: vi.fn().mockResolvedValue({
                Configuration: { EnableNextEpisodeAutoPlay: true }
            }),
            getEpisodes: vi.fn().mockResolvedValue({ Items: [ episode ] })
        } as unknown as ApiClient;
        const options = {
            enableNextEpisodeAutoPlay: false
        } as unknown as Parameters<typeof translateItemsForPlayback>[2];

        await expect(translateItemsForPlayback(apiClient, [ episode ], options))
            .resolves.toEqual([ episode ]);
        expect(apiClient.getEpisodes).not.toHaveBeenCalled();
    });
});
