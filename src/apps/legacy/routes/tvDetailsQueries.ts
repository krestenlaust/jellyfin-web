import type { Api } from '@jellyfin/sdk/lib/api';
import { ImageType } from '@jellyfin/sdk/lib/generated-client/models/image-type';
import { ItemFields } from '@jellyfin/sdk/lib/generated-client/models/item-fields';
import { getShowApi } from '@jellyfin/sdk/lib/utils/api/show-api';
import { queryOptions } from '@tanstack/react-query';

import { getNextUpQuery } from 'apps/legacy/features/libraries/api/useNextUp';

export const TV_DETAILS_FIELDS = [
    ItemFields.Overview,
    ItemFields.PrimaryImageAspectRatio,
    ItemFields.ChildCount,
    ItemFields.MediaSources,
    ItemFields.People,
    ItemFields.Genres,
    ItemFields.Studios
];
export const TV_DETAILS_IMAGE_TYPES = [ ImageType.Primary, ImageType.Backdrop, ImageType.Thumb ];

export const getTvDetailsNextUpQuery = (api?: Api, seriesId?: string, userId?: string) => ({
    ...getNextUpQuery(api, {
        seriesId,
        userId,
        limit: 1,
        fields: TV_DETAILS_FIELDS,
        enableUserData: true,
        enableImageTypes: TV_DETAILS_IMAGE_TYPES,
        imageTypeLimit: 1,
        enableTotalRecordCount: false
    }),
    enabled: Boolean(api && seriesId && userId)
});

export const getTvDetailsSeasonsQuery = (api?: Api, seriesId?: string, userId?: string, serverId?: string) => queryOptions({
    queryKey: [ 'TvDetails', 'Seasons', serverId, seriesId, userId ],
    queryFn: async ({ signal }) => {
        const response = await getShowApi(api!).getSeasons({
            seriesId: seriesId!,
            userId,
            fields: TV_DETAILS_FIELDS,
            enableUserData: true,
            enableImageTypes: TV_DETAILS_IMAGE_TYPES,
            imageTypeLimit: 1
        }, { signal });
        return response.data;
    },
    enabled: Boolean(api && seriesId && userId)
});

export const getTvDetailsEpisodesQuery = (api?: Api, seriesId?: string, seasonId?: string, userId?: string, serverId?: string) => queryOptions({
    queryKey: [ 'TvDetails', 'Episodes', serverId, seriesId, seasonId, userId ],
    queryFn: async ({ signal }) => {
        const response = await getShowApi(api!).getEpisodes({
            seriesId: seriesId!,
            seasonId,
            userId,
            fields: TV_DETAILS_FIELDS,
            enableUserData: true,
            enableImageTypes: TV_DETAILS_IMAGE_TYPES,
            imageTypeLimit: 1
        }, { signal });
        return response.data;
    },
    enabled: Boolean(api && seriesId && seasonId && userId)
});
