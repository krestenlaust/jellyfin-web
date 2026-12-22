import type { Api } from '@jellyfin/sdk/lib/api';
import { BaseItemKind } from '@jellyfin/sdk/lib/generated-client/models/base-item-kind';
import { ImageType } from '@jellyfin/sdk/lib/generated-client/models/image-type';
import { ItemFields } from '@jellyfin/sdk/lib/generated-client/models/item-fields';
import { ItemSortBy } from '@jellyfin/sdk/lib/generated-client/models/item-sort-by';
import { SortOrder } from '@jellyfin/sdk/lib/generated-client/models/sort-order';
import React, { type FC, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDebounceValue } from 'usehooks-ts';

import { useItems } from 'apps/modern/features/libraries/hooks/api/useItems';
import Page from 'components/Page';
import { CardShape } from 'components/cardbuilder/utils/shape';
import { getCardImageUrl } from 'components/cardbuilder/utils/url';
import { appRouter } from 'components/router/appRouter';
import { useApi } from 'hooks/useApi';
import globalize from 'lib/globalize';
import type { ItemDto } from 'types/base/models/item-dto';

import { TvSkeletonPosterGrid } from './TvSkeleton';
import './tvHome.scss';
import './tvSkeleton.scss';
import './tvSearch.scss';

const SEARCH_DEBOUNCE_MS = 250;
const MAX_QUERY_LENGTH = 48;
const RESULTS_LIMIT = 60;
const BROWSE_LIMIT = 24;

const KEYBOARD_ROWS = [
    [ 'A', 'B', 'C', 'D', 'E', 'F' ],
    [ 'G', 'H', 'I', 'J', 'K', 'L' ],
    [ 'M', 'N', 'O', 'P', 'Q', 'R' ],
    [ 'S', 'T', 'U', 'V', 'W', 'X' ],
    [ 'Y', 'Z', '1', '2', '3', '4' ],
    [ '5', '6', '7', '8', '9', '0' ]
];

interface TvSearchCardProps {
    item: ItemDto;
    imageUrl?: string;
    onSelect: (item: ItemDto) => void;
}

const TvSearchCard: FC<TvSearchCardProps> = memo(function TvSearchCardComponent({ item, imageUrl, onSelect }: TvSearchCardProps) {
    const focusedOnMouseDown = useRef(false);

    return (
        <button
            type='button'
            className='tv-search-card focusable'
            aria-label={item.Name ?? undefined}
            onMouseDown={event => {
                focusedOnMouseDown.current = document.activeElement === event.currentTarget;
            }}
            onClick={event => {
                if (event.detail === 0 || focusedOnMouseDown.current) {
                    onSelect(item);
                    return;
                }
                event.currentTarget.focus({ preventScroll: true });
            }}
        >
            <span className='tv-search-card-image'>
                {imageUrl && <img src={imageUrl} alt='' loading='lazy' decoding='async' />}
                {!imageUrl && <span className='tv-search-card-fallback'>{item.Name}</span>}
            </span>
            <span className='tv-search-card-title'>{item.Name}</span>
        </button>
    );
});

interface TvSearchResultsProps {
    api?: Api;
    userId?: string;
    query: string;
    onSelect: (item: ItemDto) => void;
    translate: (key: string) => string;
}

const TvSearchResults: FC<TvSearchResultsProps> = ({ api, userId, query, onSelect, translate }) => {
    const isBrowsing = !query;
    const { data, isPending } = useItems({
        userId,
        searchTerm: query || undefined,
        includeItemTypes: [ BaseItemKind.Movie, BaseItemKind.Series ],
        recursive: true,
        fields: [ ItemFields.PrimaryImageAspectRatio, ItemFields.Overview ],
        sortBy: isBrowsing ? [ ItemSortBy.DatePlayed, ItemSortBy.SortName ] : undefined,
        sortOrder: isBrowsing ? [ SortOrder.Ascending ] : undefined,
        imageTypeLimit: 1,
        enableImageTypes: [ ImageType.Primary, ImageType.Backdrop, ImageType.Thumb ],
        enableTotalRecordCount: false,
        limit: isBrowsing ? BROWSE_LIMIT : RESULTS_LIMIT
    });

    const items = data?.Items;
    const imageUrls = useMemo(() => (items ?? []).map(item => getCardImageUrl({
        api,
        item,
        options: { width: 400 },
        shape: CardShape.Portrait
    }).imgUrl), [ api, items ]);

    if (isPending) {
        return <TvSkeletonPosterGrid count={18} />;
    }

    if (!items?.length) {
        return <p className='tv-search-message'>{translate('MessageNothingHere')}</p>;
    }

    return (
        <div className='tv-search-grid focuscontainer-y'>
            {items.map((item, index) => (
                <TvSearchCard
                    key={item.Id ?? `${item.Name}-${index}`}
                    item={item}
                    imageUrl={imageUrls[index]}
                    onSelect={onSelect}
                />
            ))}
        </div>
    );
};

function getNextCardIndex(index: number, columns: number, total: number, key: string): number {
    const column = index % columns;
    if (key === 'ArrowRight') return column < columns - 1 ? index + 1 : index;
    if (key === 'ArrowLeft') return index - 1;
    if (key === 'ArrowDown') return index + columns < total ? index + columns : index;
    return index - columns >= 0 ? index - columns : index;
}

function focusCardGridNeighbor(card: HTMLElement, key: string, lastKey: HTMLElement | null) {
    const grid = card.closest<HTMLElement>('.tv-search-grid');
    if (!grid) return;
    const cards = Array.from(grid.querySelectorAll<HTMLElement>('.tv-search-card'));
    const columns = getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length;
    if (columns < 1) return;
    const index = cards.indexOf(card);

    if (key === 'ArrowLeft' && index % columns === 0) {
        const fallbackKey = document.querySelector<HTMLElement>('.tv-key');
        (lastKey ?? fallbackKey)?.focus();
        return;
    }

    const nextIndex = getNextCardIndex(index, columns, cards.length, key);
    if (nextIndex !== index) cards[nextIndex]?.focus();
}

function focusGridFromKeyboard(keyElement: HTMLElement, results: HTMLElement | null) {
    const rowKeys = Array.from(keyElement.parentElement?.querySelectorAll<HTMLElement>('.tv-key') ?? []);
    if (rowKeys.indexOf(keyElement) !== rowKeys.length - 1) return false;
    const firstCard = results?.querySelector<HTMLElement>('.tv-search-card');
    if (!firstCard) return false;
    firstCard.focus();
    return true;
}

const TvSearch: FC = () => {
    const { api, serverId, user } = useApi();
    const [ query, setQuery ] = useState('');
    const [ debouncedQuery ] = useDebounceValue(query, SEARCH_DEBOUNCE_MS);
    const translate = useCallback((key: string) => globalize.translate(key), []);

    const onSelect = useCallback((item: ItemDto) => {
        const itemServerId = item.ServerId ?? serverId;
        if (!itemServerId) return;
        appRouter.showItem(item, itemServerId, { serverId: itemServerId });
    }, [ serverId ]);

    const appendKey = useCallback((key: string) => {
        setQuery(previous => previous.length >= MAX_QUERY_LENGTH ? previous : previous + key);
    }, []);

    const onBackspace = useCallback(() => {
        setQuery(previous => previous.slice(0, -1));
    }, []);

    const onClear = useCallback(() => {
        setQuery('');
    }, []);

    const lastKeyRef = useRef<HTMLElement | null>(null);
    const resultsRef = useRef<HTMLDivElement>(null);

    const searchRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const element = searchRef.current;
        if (!element) return;

        const onKeyDown = (event: KeyboardEvent) => {
            const key = event.key;
            if (key !== 'ArrowLeft' && key !== 'ArrowRight' && key !== 'ArrowUp' && key !== 'ArrowDown') return;
            const target = event.target as HTMLElement;
            const card = target.closest<HTMLElement>('.tv-search-card');
            if (card) {
                event.preventDefault();
                event.stopPropagation();
                focusCardGridNeighbor(card, key, lastKeyRef.current);
                return;
            }
            const keyElement = target.closest<HTMLElement>('.tv-key');
            if (!keyElement || key !== 'ArrowRight') return;
            if (focusGridFromKeyboard(keyElement, resultsRef.current)) {
                event.preventDefault();
                event.stopPropagation();
            }
        };

        element.addEventListener('keydown', onKeyDown);
        return () => element.removeEventListener('keydown', onKeyDown);
    }, []);

    const trimmedQuery = debouncedQuery.trim();

    return (
        <Page
            id='tvSearchPage'
            title={translate('Search')}
            className='mainAnimatedPage tv-search-page'
            isBackButtonEnabled
            shouldAutoFocus
        >
            <div ref={searchRef} className='tv-search'>
                <div
                    className='tv-search-panel'
                    onFocusCapture={event => {
                        const key = (event.target as HTMLElement).closest<HTMLElement>('.tv-key');
                        if (key) lastKeyRef.current = key;
                    }}
                >
                    <div className='tv-search-query' aria-live='polite'>
                        {query ? (
                            <span className='tv-search-query-text'>{query}</span>
                        ) : (
                            <span className='tv-search-placeholder'>{translate('Search')}</span>
                        )}
                    </div>
                    <div className='tv-search-keyboard' role='group' aria-label={translate('Search')}>
                        {KEYBOARD_ROWS.map(row => (
                            <div key={row.join('')} className='tv-search-keyrow'>
                                {row.map(key => (
                                    <button
                                        key={key}
                                        type='button'
                                        className='tv-key focusable'
                                        aria-label={key}
                                        onClick={() => appendKey(key)}
                                    >
                                        {key}
                                    </button>
                                ))}
                            </div>
                        ))}
                        <div className='tv-search-keyrow'>
                            <button
                                type='button'
                                className='tv-key tv-key-wide focusable'
                                aria-label={translate('ButtonSpace')}
                                onClick={() => appendKey(' ')}
                            >
                                {translate('ButtonSpace')}
                            </button>
                            <button
                                type='button'
                                className='tv-key tv-key-wide focusable'
                                aria-label={translate('Delete')}
                                onClick={onBackspace}
                            >
                                {translate('Delete')}
                            </button>
                            <button
                                type='button'
                                className='tv-key tv-key-wide focusable'
                                aria-label={translate('Reset')}
                                onClick={onClear}
                            >
                                {translate('Reset')}
                            </button>
                        </div>
                    </div>
                </div>
                <div ref={resultsRef} className='tv-search-results'>
                    <TvSearchResults
                        key={trimmedQuery}
                        api={api}
                        userId={user?.Id}
                        query={trimmedQuery}
                        onSelect={onSelect}
                        translate={translate}
                    />
                </div>
            </div>
        </Page>
    );
};

export default TvSearch;
