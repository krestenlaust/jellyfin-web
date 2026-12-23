import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { ImageType } from '@jellyfin/sdk/lib/generated-client/models/image-type';
import { ItemFields } from '@jellyfin/sdk/lib/generated-client/models/item-fields';
import { ItemSortBy } from '@jellyfin/sdk/lib/generated-client/models/item-sort-by';
import { MediaType } from '@jellyfin/sdk/lib/generated-client/models/media-type';
import { SortOrder } from '@jellyfin/sdk/lib/generated-client/models/sort-order';
import React, { type FC, useCallback, useEffect, useMemo, useRef } from 'react';

import { useItems } from 'apps/modern/features/libraries/hooks/api/useItems';
import { useResumeItems } from 'apps/legacy/features/libraries/api/useResumeItems';
import { useNextUp } from 'apps/legacy/features/libraries/api/useNextUp';
import { useLatestMedia } from 'apps/legacy/features/libraries/api/useLatestMedia';
import Page from 'components/Page';
import { CardShape } from 'components/cardbuilder/utils/shape';
import { getCardImageUrl } from 'components/cardbuilder/utils/url';
import { appRouter } from 'components/router/appRouter';
import { useApi } from 'hooks/useApi';
import { getItemQuery } from 'hooks/useItem';
import globalize from 'lib/globalize';
import type { ItemDto } from 'types/base/models/item-dto';
import { queryClient } from 'utils/query/queryClient';

import { TvHomeView } from './TvHomeView';
import { getTvHomeRows } from './tvHomeModel';
import { getTvDetailsSeasonsQuery } from './tvDetailsQueries';

const ROW_LIMIT = 12;
const fields = [ ItemFields.Overview, ItemFields.PrimaryImageAspectRatio ];
const imageTypes = [ ImageType.Primary, ImageType.Backdrop, ImageType.Thumb ];

const TvHome: FC = () => {
    const { api, serverId, user } = useApi();
    const resumeQuery = useResumeItems({
        userId: user?.Id,
        limit: ROW_LIMIT,
        fields,
        mediaTypes: [ MediaType.Video ],
        enableUserData: true,
        imageTypeLimit: 1,
        enableImageTypes: imageTypes,
        enableTotalRecordCount: false
    });
    const nextUpQuery = useNextUp({
        userId: user?.Id,
        limit: ROW_LIMIT,
        fields,
        enableUserData: true,
        imageTypeLimit: 1,
        enableImageTypes: imageTypes,
        enableTotalRecordCount: false
    });
    const latestQuery = useLatestMedia({
        userId: user?.Id,
        limit: ROW_LIMIT,
        fields,
        enableUserData: true,
        imageTypeLimit: 1,
        enableImageTypes: imageTypes,
        groupItems: true
    });
    const categoryParams = {
        userId: user?.Id,
        recursive: true,
        limit: ROW_LIMIT,
        fields,
        enableUserData: true,
        imageTypeLimit: 1,
        enableImageTypes: imageTypes,
        sortBy: [ ItemSortBy.SortName ],
        sortOrder: [ SortOrder.Ascending ],
        enableTotalRecordCount: false
    };
    const movieQuery = useItems({
        ...categoryParams,
        includeItemTypes: [ BaseItemKind.Movie ]
    });
    const seriesQuery = useItems({
        ...categoryParams,
        includeItemTypes: [ BaseItemKind.Series ]
    });
    const collectionQuery = useItems({
        ...categoryParams,
        includeItemTypes: [ BaseItemKind.BoxSet ]
    });
    const favoritesQuery = useItems({
        ...categoryParams,
        includeItemTypes: [ BaseItemKind.Movie, BaseItemKind.Series ],
        isFavorite: true
    });
    const genreItemsQuery = useItems({
        userId: user?.Id,
        recursive: true,
        fields: [ ...fields, ItemFields.Genres ],
        enableUserData: true,
        imageTypeLimit: 1,
        enableImageTypes: imageTypes,
        sortBy: [ ItemSortBy.SortName ],
        sortOrder: [ SortOrder.Ascending ],
        enableTotalRecordCount: false,
        includeItemTypes: [ BaseItemKind.Movie, BaseItemKind.Series ]
    });

    const rows = useMemo(() => getTvHomeRows({
        resumeItems: resumeQuery.data?.Items,
        nextUpItems: nextUpQuery.data?.Items,
        latestItems: latestQuery.data,
        movieItems: movieQuery.data?.Items,
        seriesItems: seriesQuery.data?.Items,
        collectionItems: collectionQuery.data?.Items,
        favoriteItems: favoritesQuery.data?.Items,
        genreItems: genreItemsQuery.data?.Items
    }), [ resumeQuery.data, nextUpQuery.data, latestQuery.data, movieQuery.data, seriesQuery.data, collectionQuery.data, favoritesQuery.data, genreItemsQuery.data ]);

    const hero = rows.find(row => row.id === 'continue-watching')?.items[0]
        ?? rows.find(row => row.id === 'recently-added')?.items[0];

    const getImageUrl = useCallback((item: ItemDto, width: number) => getCardImageUrl({
        api,
        item,
        options: {
            width,
            preferThumb: true,
            showTitle: true
        },
        shape: CardShape.Backdrop
    }).imgUrl, [ api ]);

    const onSelect = useCallback((item: ItemDto) => {
        const itemServerId = item.ServerId ?? serverId;
        if (!itemServerId) return;

        appRouter.showItem(item, itemServerId, { serverId: itemServerId });
    }, [ serverId ]);

    const prefetchTimer = useRef<number | undefined>(undefined);

    const prefetchDetails = useCallback((itemId: string, itemType: string) => {
        if (!api || !user?.Id) return;
        const userId = user.Id;
        void queryClient.query(getItemQuery(api, itemId, userId)).catch(() => undefined);
        if (itemType !== 'Series') return;
        void queryClient.query(getTvDetailsSeasonsQuery(api, itemId, userId, serverId)).catch(() => undefined);
    }, [ api, serverId, user?.Id ]);

    const onFocusItem = useCallback((itemId: string, itemType?: string) => {
        window.clearTimeout(prefetchTimer.current);
        if (itemType !== 'Series' && itemType !== 'Movie') return;
        prefetchTimer.current = window.setTimeout(() => prefetchDetails(itemId, itemType), 200);
    }, [ prefetchDetails ]);

    useEffect(() => () => window.clearTimeout(prefetchTimer.current), []);

    const translate = useCallback((key: string) => globalize.translate(key), []);

    return (
        <Page
            id='tvHomePage'
            className='mainAnimatedPage tv-home-page'
            isBackButtonEnabled={false}
            shouldAutoFocus={false}
        >
            <TvHomeView
                hero={hero}
                isLoading={resumeQuery.isPending || nextUpQuery.isPending || latestQuery.isPending}
                rows={rows}
                getImageUrl={getImageUrl}
                onSelect={onSelect}
                onFocusItem={onFocusItem}
                translate={translate}
            />
        </Page>
    );
};

export default TvHome;
