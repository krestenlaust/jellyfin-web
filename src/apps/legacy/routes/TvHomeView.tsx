import React, { type FC, memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { ItemDto } from 'types/base/models/item-dto';

import { getTvProgress, type TvHomeCard, type TvHomeRow } from './tvHomeModel';
import { formatTvRuntime, getEpisodeTitle } from './tvDetailsModel';
import { TvSkeletonHero, TvSkeletonRow } from './TvSkeleton';
import './tvHome.scss';

interface TvCardProps {
    card: TvHomeCard;
    imageUrl?: string;
    onSelect: (item: ItemDto) => void;
    copy: number;
    index: number;
    isCopyEnd: boolean;
    showHeroContent: boolean;
}

const TvCardHeroContent: FC<{ card: TvHomeCard }> = ({ card }) => {
    const nextUpItem = card.nextUpItem?.UserData?.Played ? undefined : card.nextUpItem;
    const runtimeItem = nextUpItem ?? card.item;
    const runtime = formatTvRuntime(runtimeItem?.RunTimeTicks);
    const genres = card.item.Genres?.slice(0, 3).join(', ');
    const episodeCount = card.item.Type === 'Series' ? card.item.RecursiveItemCount : undefined;
    const nextEpisodeTitle = nextUpItem ? getEpisodeTitle(nextUpItem) : undefined;
    const overview = nextUpItem?.Overview ?? card.item.Overview;

    return (
        <span className='tv-card-hero'>
            <span className='tv-card-hero-title'>{card.item.Name}</span>
            <span className='tv-card-hero-status'>
                <span>{card.watched ? 'Watched' : 'Unplayed'}</span>
                {nextEpisodeTitle && <span>NextUp: {nextEpisodeTitle}</span>}
            </span>
            <span className='tv-card-hero-meta'>
                {card.item.ProductionYear && <span>{card.item.ProductionYear}</span>}
                {card.item.OfficialRating && <span>{card.item.OfficialRating}</span>}
                {card.item.CommunityRating != null && (
                    <span className='tv-rating'>
                        <span className='material-icons tv-rating-star' aria-hidden='true'>star</span>
                        {card.item.CommunityRating.toFixed(1)}
                    </span>
                )}
                {genres && <span>{genres}</span>}
                {runtime && <span>{runtime}</span>}
                {episodeCount != null && <span>{episodeCount} Episodes</span>}
            </span>
            {overview && <span className='tv-card-hero-overview'>{overview}</span>}
        </span>
    );
};

const TvCard: FC<TvCardProps> = ({ card, imageUrl, onSelect, copy, index, isCopyEnd, showHeroContent }) => {
    const progress = getTvProgress(card.progressItem ?? card.item);
    const title = card.item.Name;
    const isMiddleCopy = copy === TAPE_MIDDLE_COPY;
    const focusedOnMouseDown = useRef(false);

    return (
        <button
            type='button'
            className={`tv-card focusable${isCopyEnd ? ' tv-card-copy-end' : ''}`}
            data-copy={copy}
            data-index={index}
            data-item-id={card.item.Id}
            data-item-type={card.item.Type}
            aria-hidden={isMiddleCopy ? undefined : true}
            aria-label={title ?? undefined}
            tabIndex={isMiddleCopy ? undefined : -1}
            onMouseDown={event => {
                focusedOnMouseDown.current = document.activeElement === event.currentTarget;
            }}
            onClick={event => {
                if (event.detail === 0 || focusedOnMouseDown.current) {
                    onSelect(card.item);
                    return;
                }
                event.currentTarget.focus({ preventScroll: true });
            }}
        >
            <span className='tv-card-image'>
                {imageUrl && <img src={imageUrl} alt='' loading='lazy' decoding='async' />}
                {!imageUrl && <span className='tv-card-fallback'>{card.item.Name}</span>}
                {showHeroContent && <TvCardHeroContent card={card} />}
                {progress > 0 && (
                    <span
                        className='tv-progress'
                        role='progressbar'
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={progress}
                    >
                        <span className='tv-progress-fill' style={{ width: `${progress}%` }} />
                    </span>
                )}
            </span>
            <span className='tv-card-title'>{title}</span>
        </button>
    );
};

interface TvRowProps {
    row: TvHomeRow;
    title: string;
    getImageUrl: (item: ItemDto, width: number) => string | undefined;
    onSelect: (item: ItemDto) => void;
}

const TAPE_MIN_COPIES = 3;
const TAPE_MIDDLE_COPY = 1;

function getTapeCopies(itemCount: number) {
    return Math.max(TAPE_MIN_COPIES, Math.ceil(5 / Math.max(1, itemCount)) + 2);
}

const scrollAnimations = new WeakMap<HTMLElement, number>();

const HERO_IMAGE_CACHE_LIMIT = 6;
const heroImageLoaders = new Map<string, Promise<void>>();

function preloadHeroImage(url: string): Promise<void> {
    const cached = heroImageLoaders.get(url);
    if (cached) {
        heroImageLoaders.delete(url);
        heroImageLoaders.set(url, cached);
        return cached;
    }

    const image = new Image();
    image.decoding = 'async';
    image.src = url;
    const promise = new Promise<void>(resolve => {
        const done = () => resolve();
        if (typeof image.decode === 'function') {
            image.decode().then(done, done);
        } else if (image.complete) {
            done();
        } else {
            image.onload = done;
            image.onerror = done;
        }
    });
    heroImageLoaders.set(url, promise);

    while (heroImageLoaders.size > HERO_IMAGE_CACHE_LIMIT) {
        const oldest = heroImageLoaders.keys().next().value;
        if (oldest === undefined || oldest === url) break;
        heroImageLoaders.delete(oldest);
    }

    return promise;
}

function getHeroImageUrl(card: TvHomeCard, getImageUrl: (item: ItemDto, width: number) => string | undefined) {
    const nextUpItem = card.nextUpItem?.UserData?.Played ? undefined : card.nextUpItem;
    return getImageUrl(nextUpItem ?? card.item, 1280);
}

const HeroBackdrop: FC<{ url?: string }> = ({ url }) => {
    const [ layers, setLayers ] = useState<[string | undefined, string | undefined]>([ url, undefined ]);
    const [ activeLayer, setActiveLayer ] = useState(url ? 0 : -1);
    const activeRef = useRef(url ? 0 : -1);

    useEffect(() => {
        if (!url || activeRef.current >= 0 && layers[activeRef.current] === url) return;
        const target = activeRef.current === 0 ? 1 : 0;
        let cancelled = false;

        const reveal = () => {
            if (cancelled) return;
            setLayers(previous => {
                const next: [string | undefined, string | undefined] = [ previous[0], previous[1] ];
                next[target] = url;
                return next;
            });
            activeRef.current = target;
            setActiveLayer(target);
        };

        void preloadHeroImage(url).then(reveal);

        return () => {
            cancelled = true;
        };
    }, [ layers, url ]);

    return (
        <div className='tv-hero-backdrop' aria-hidden='true'>
            {[ 0, 1 ].map(index => layers[index] ? (
                <img
                    key={index}
                    className={`tv-hero-backdrop-layer${activeLayer === index ? ' active' : ''}`}
                    src={layers[index]}
                    alt=''
                    decoding='async'
                />
            ) : null)}
        </div>
    );
};

function focusElement(element: HTMLElement | null | undefined) {
    if (!element) return;
    try {
        element.focus({ preventScroll: true });
    } catch {
        element.focus();
    }
}

function measureCycleWidth(rowItems: HTMLElement) {
    const active = document.activeElement;
    const activeCard = active instanceof HTMLElement && rowItems.contains(active) ?
        active.closest<HTMLElement>('.tv-card') :
        null;
    const activeCopy = activeCard ? Number(activeCard.dataset.copy) : -1;
    const firstCopy = activeCopy === 0 ? 1 : 0;
    const first = rowItems.querySelector<HTMLElement>(`.tv-card[data-copy="${firstCopy}"][data-index="0"]`);
    const next = rowItems.querySelector<HTMLElement>(`.tv-card[data-copy="${firstCopy + 1}"][data-index="0"]`);
    if (!first || !next) return 0;
    return next.getBoundingClientRect().left - first.getBoundingClientRect().left;
}

function getMiddleCard(rowItems: HTMLElement, index: string | undefined) {
    if (index === undefined) return null;
    return rowItems.querySelector<HTMLElement>(`.tv-card[data-copy="${TAPE_MIDDLE_COPY}"][data-index="${index}"]`);
}

function canonicalCard(card: HTMLElement) {
    const copy = Number(card.dataset.copy);
    if (!Number.isFinite(copy) || copy === TAPE_MIDDLE_COPY) return card;
    const rowItems = card.closest<HTMLElement>('.tv-row-items');
    return rowItems ? getMiddleCard(rowItems, card.dataset.index) ?? card : card;
}

function normalizeTape(rowItems: HTMLElement) {
    const cycleWidth = measureCycleWidth(rowItems);
    if (cycleWidth <= 0) return;

    const active = document.activeElement;
    const activeCard = active instanceof HTMLElement && rowItems.contains(active) ?
        active.closest<HTMLElement>('.tv-card') :
        null;

    if (!activeCard) {
        const offset = ((rowItems.scrollLeft % cycleWidth) + cycleWidth) % cycleWidth;
        rowItems.scrollLeft = TAPE_MIDDLE_COPY * cycleWidth + offset;
        return;
    }

    const copy = Number(activeCard.dataset.copy);
    if (!Number.isFinite(copy) || copy === TAPE_MIDDLE_COPY) return;

    rowItems.classList.add('tv-tape-snap');
    rowItems.scrollLeft -= (copy - TAPE_MIDDLE_COPY) * cycleWidth;
    focusElement(getMiddleCard(rowItems, activeCard.dataset.index));
    if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => rowItems.classList.remove('tv-tape-snap'));
    } else {
        rowItems.classList.remove('tv-tape-snap');
    }
}

function focusRowCard(row: HTMLElement, card: HTMLElement, direction: -1 | 1) {
    const rowItems = row.querySelector<HTMLElement>('.tv-row-items');
    if (!rowItems) return false;
    if (Number(card.dataset.copy) !== TAPE_MIDDLE_COPY) normalizeTape(rowItems);
    const current = document.activeElement;
    const activeCard = current instanceof HTMLElement ? current.closest<HTMLElement>('.tv-card') ?? card : card;
    const cards = Array.from(rowItems.querySelectorAll<HTMLElement>('.tv-card'));
    const nextCard = cards[cards.indexOf(activeCard) + direction];
    if (!nextCard) return false;
    focusElement(nextCard);
    return true;
}

function animateScroll(
    element: HTMLElement,
    left: number | undefined,
    top: number | undefined,
    onComplete?: () => void
) {
    if (left === undefined && top === undefined) return;

    const currentLeft = element.scrollLeft;
    const currentTop = element.scrollTop;
    const targetLeft = left === undefined ? currentLeft : left;
    const targetTop = top === undefined ? currentTop : top;

    const previousFrame = scrollAnimations.get(element);
    if (previousFrame !== undefined) cancelAnimationFrame(previousFrame);

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (typeof requestAnimationFrame === 'undefined'
        || reducedMotion
        || (Math.abs(targetLeft - currentLeft) < 1 && Math.abs(targetTop - currentTop) < 1)) {
        if (left !== undefined) element.scrollLeft = targetLeft;
        if (top !== undefined) element.scrollTop = targetTop;
        onComplete?.();
        return;
    }

    const start = performance.now();
    const duration = 160;

    const step = (now: number) => {
        const progress = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        element.scrollLeft = currentLeft + (targetLeft - currentLeft) * eased;
        element.scrollTop = currentTop + (targetTop - currentTop) * eased;
        if (progress < 1) {
            scrollAnimations.set(element, requestAnimationFrame(step));
        } else {
            scrollAnimations.delete(element);
            onComplete?.();
        }
    };

    scrollAnimations.set(element, requestAnimationFrame(step));
}

function getBaseCardWidth(
    rowItems: HTMLElement,
    activeCard: HTMLElement | null,
    previousCard: HTMLElement | null
) {
    for (const candidate of rowItems.querySelectorAll<HTMLElement>('.tv-card')) {
        if (candidate === activeCard || candidate === previousCard) continue;
        const width = candidate.getBoundingClientRect().width;
        if (width > 0) return width;
    }
    return 0;
}

function getFocusScrollLeft(
    rowItems: HTMLElement,
    card: HTMLElement,
    itemCount: number,
    activeCard: HTMLElement | null,
    previousCard: HTMLElement | null
) {
    const baseWidth = getBaseCardWidth(rowItems, activeCard, previousCard);
    if (baseWidth > 0) {
        const gap = parseFloat(getComputedStyle(rowItems).columnGap || getComputedStyle(rowItems).gap) || 0;
        const copyEnd = rowItems.querySelector<HTMLElement>('.tv-card-copy-end');
        const copyEndMargin = copyEnd ? parseFloat(getComputedStyle(copyEnd).marginRight) || 0 : 0;
        const cycleWidth = itemCount * baseWidth + itemCount * gap + copyEndMargin;
        const copy = Number(card.dataset.copy) || 0;
        const index = Number(card.dataset.index) || 0;
        return copy * cycleWidth + index * (baseWidth + gap);
    }

    const cardRect = card.getBoundingClientRect();
    const itemsRect = rowItems.getBoundingClientRect();
    const paddingLeft = parseFloat(getComputedStyle(rowItems).paddingLeft) || 0;
    return rowItems.scrollLeft + cardRect.left - itemsRect.left - paddingLeft;
}

const CARD_IMAGE_PRELOAD_COUNT = 2;

function preloadCardImages(rowItems: HTMLElement, card: HTMLElement) {
    const cards = rowItems.querySelectorAll<HTMLElement>(`.tv-card[data-copy="${TAPE_MIDDLE_COPY}"]`);
    const count = cards.length;
    if (!count) return;
    const currentIndex = Number(card.dataset.index);
    const startIndex = Number.isFinite(currentIndex) ? currentIndex : 0;
    for (let offset = 0; offset <= Math.min(CARD_IMAGE_PRELOAD_COUNT, count - 1); offset++) {
        const image = cards[(startIndex + offset) % count].querySelector<HTMLImageElement>('img');
        if (!image || image.loading === 'eager') continue;
        image.loading = 'eager';
    }
}

function clearRowNeighbors(homeElement: HTMLElement) {
    for (const element of homeElement.querySelectorAll('.tv-row-neighbor')) {
        element.classList.remove('tv-row-neighbor');
    }
}

function anchorCardInHome(homeElement: HTMLElement, card: HTMLElement) {
    const content = homeElement.querySelector<HTMLElement>('.tv-home-content');
    if (!content) return;

    homeElement.classList.add('tv-home-row-focused');
    clearRowNeighbors(homeElement);
    const previousRow = card.closest<HTMLElement>('.tv-row')?.previousElementSibling;
    if (previousRow instanceof HTMLElement && previousRow.classList.contains('tv-row')) {
        previousRow.classList.add('tv-row-neighbor');
    }
    const apply = () => {
        if (document.activeElement !== card) return;
        const contentRect = content.getBoundingClientRect();
        const cardRect = card.getBoundingClientRect();
        const expandRatio = parseFloat(getComputedStyle(homeElement).getPropertyValue('--tv-card-expand-ratio')) || 1;
        const anchorTop = Math.max(8, Math.min(20, window.innerHeight * 0.012));
        const rise = cardRect.height * Math.max(0, expandRatio - 1);
        const cardTop = cardRect.top - contentRect.top;
        const offset = anchorTop - (cardTop - rise);
        const transform = Math.abs(offset) < 0.5 ? '' : `translate3d(0, ${offset}px, 0)`;
        if (content.style.transform === transform) return;
        content.style.transform = transform;
    };
    apply();
    requestAnimationFrame(apply);
}

const TvRow = memo(function TvRowComponent({ row, title, getImageUrl, onSelect }: TvRowProps) {
    const rowRef = useRef<HTMLElement>(null);
    const rowItemsRef = useRef<HTMLDivElement>(null);
    const imageUrls = useMemo(() => row.items.map(card => getImageUrl(card.item, 640)), [ getImageUrl, row.items ]);
    const copyIndices = useMemo(
        () => Array.from({ length: getTapeCopies(row.items.length) }, (_, index) => index),
        [ row.items.length ]
    );

    useEffect(() => {
        const rowItems = rowItemsRef.current;
        if (!rowItems) return;
        const active = document.activeElement;
        const activeCard = active instanceof HTMLElement && rowItems.contains(active) ?
            active.closest<HTMLElement>('.tv-card') : null;
        if (activeCard) {
            const targetLeft = getFocusScrollLeft(rowItems, activeCard, row.items.length, activeCard, null);
            animateScroll(rowItems, targetLeft, undefined, () => normalizeTape(rowItems));
            const viewport = rowRef.current?.closest<HTMLElement>('.tv-home');
            if (viewport) anchorCardInHome(viewport, activeCard);
            return;
        }
        const cycleWidth = measureCycleWidth(rowItems);
        if (cycleWidth > 0 && rowItems.scrollLeft === 0) {
            rowItems.scrollLeft = TAPE_MIDDLE_COPY * cycleWidth;
        }
    }, [ row.id, row.items.length ]);

    useEffect(() => {
        const rowItems = rowItemsRef.current;
        const active = document.activeElement;
        if (!rowItems || !(active instanceof HTMLElement) || !rowItems.contains(active)) return;
        const activeCard = active.closest<HTMLElement>('.tv-card');
        if (activeCard) preloadCardImages(rowItems, activeCard);
    }, [ imageUrls ]);

    const onFocusCapture = (event: React.FocusEvent<HTMLElement>) => {
        const rowElement = rowRef.current;
        if (!rowElement) return;

        const card = (event.target as HTMLElement).closest<HTMLElement>('.tv-card');
        const rowItems = rowElement.querySelector<HTMLElement>('.tv-row-items');
        if (card && rowItems) {
            const active = document.activeElement;
            const activeCard = active instanceof HTMLElement && rowItems.contains(active) ?
                active.closest<HTMLElement>('.tv-card') :
                null;
            const previousCard = event.relatedTarget instanceof HTMLElement ?
                event.relatedTarget.closest<HTMLElement>('.tv-card') :
                null;
            const targetLeft = getFocusScrollLeft(rowItems, card, row.items.length, activeCard, previousCard);
            animateScroll(rowItems, targetLeft, undefined, () => normalizeTape(rowItems));
            preloadCardImages(rowItems, card);
        }

        const viewport = rowElement.closest<HTMLElement>('.tv-home');
        if (viewport && card) anchorCardInHome(viewport, card);
    };

    return (
        <section ref={rowRef} className='tv-row' onFocusCapture={onFocusCapture}>
            <h2>{title}</h2>
            <div ref={rowItemsRef} className='tv-row-items focuscontainer-x' data-scroll-mode-x='custom'>
                {copyIndices.map(copy => row.items.map((card, index) => {
                    const itemKey = card.item.Id ?? `${row.id}-${index}`;
                    const showHeroContent = copy === TAPE_MIDDLE_COPY
                        || (copy === 0 && index === row.items.length - 1)
                        || (copy === TAPE_MIDDLE_COPY + 1 && index === 0);
                    return (
                        <TvCard
                            key={`${copy}-${itemKey}`}
                            card={card}
                            imageUrl={imageUrls[index]}
                            onSelect={onSelect}
                            copy={copy}
                            index={index}
                            isCopyEnd={index === row.items.length - 1}
                            showHeroContent={showHeroContent}
                        />
                    );
                }))}
            </div>
        </section>
    );
});

export interface TvHomeViewProps {
    hero?: TvHomeCard;
    isLoading?: boolean;
    rows: TvHomeRow[];
    getImageUrl: (item: ItemDto, width: number) => string | undefined;
    onSelect: (item: ItemDto) => void;
    onFocusItem?: (itemId: string, itemType?: string) => void;
    translate: (key: string) => string;
}

let lastSelectedItemId: string | null | undefined;

function isArrowKey(key: string) {
    return key === 'ArrowUp' || key === 'ArrowDown' || key === 'ArrowLeft' || key === 'ArrowRight';
}

function getFirstRowReturnCard(homeElement: HTMLElement, lastFocusedCards: Map<HTMLElement, HTMLElement>) {
    const firstRow = homeElement.querySelector<HTMLElement>('.tv-rows .tv-row');
    if (!firstRow) return undefined;

    const rememberedCard = lastFocusedCards.get(firstRow);
    if (rememberedCard && firstRow.contains(rememberedCard)) return rememberedCard;
    return firstRow.querySelector<HTMLElement>(`.tv-card[data-copy="${TAPE_MIDDLE_COPY}"]`) ?? undefined;
}

function handleHeroKeyDown(
    event: KeyboardEvent,
    target: HTMLElement,
    homeElement: HTMLElement,
    lastFocusedCards: Map<HTMLElement, HTMLElement>
) {
    if (event.key !== 'ArrowDown' || !target.closest('.tv-hero')) return false;

    const nextCard = getFirstRowReturnCard(homeElement, lastFocusedCards);
    if (!nextCard) return false;

    event.preventDefault();
    event.stopPropagation();
    focusElement(nextCard);
    return true;
}

function handleCardKeyDown(
    event: KeyboardEvent,
    target: HTMLElement,
    lastFocusedCards: Map<HTMLElement, HTMLElement>
) {
    const card = target.closest<HTMLElement>('.tv-card');
    const row = card?.closest<HTMLElement>('.tv-row');
    const rowsContainer = row?.parentElement;
    if (!card || !row || !rowsContainer) return;

    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        if (!focusRowCard(row, card, event.key === 'ArrowRight' ? 1 : -1)) return;
        event.preventDefault();
        event.stopPropagation();
        return;
    }

    const rowElements = Array.from(rowsContainer.querySelectorAll<HTMLElement>('.tv-row'));
    const rowIndex = rowElements.indexOf(row);
    const nextRowIndex = rowIndex + (event.key === 'ArrowDown' ? 1 : -1);

    event.preventDefault();
    event.stopPropagation();

    if (nextRowIndex < 0) {
        const home = rowsContainer.closest<HTMLElement>('.tv-home');
        focusElement(home?.querySelector<HTMLElement>('.tv-hero'));
        const content = home?.querySelector<HTMLElement>('.tv-home-content');
        if (content) content.style.transform = '';
        home?.classList.remove('tv-home-row-focused');
        if (home) clearRowNeighbors(home);
        return;
    }
    if (nextRowIndex >= rowElements.length) return;

    const nextRow = rowElements[nextRowIndex];
    const rememberedCard = lastFocusedCards.get(nextRow);
    const nextCards = Array.from(nextRow.querySelectorAll<HTMLElement>(`.tv-card[data-copy="${TAPE_MIDDLE_COPY}"]`));
    const nextCard = rememberedCard && nextRow.contains(rememberedCard) ?
        rememberedCard :
        nextCards[0];
    focusElement(nextCard);
}

export const TvHomeView: FC<TvHomeViewProps> = ({
    hero,
    isLoading = false,
    rows,
    getImageUrl,
    onSelect,
    onFocusItem,
    translate
}) => {
    const preview = hero;
    const nextUpItem = preview?.nextUpItem?.UserData?.Played ? undefined : preview?.nextUpItem;
    const previewImage = useMemo(
        () => preview ? getHeroImageUrl(preview, getImageUrl) : undefined,
        [ getImageUrl, preview ]
    );

    const homeRef = useRef<HTMLDivElement>(null);
    const lastFocusedCards = useRef(new Map<HTMLElement, HTMLElement>());
    const initialFocusDone = useRef(false);
    const onFocusItemRef = useRef(onFocusItem);

    useEffect(() => {
        onFocusItemRef.current = onFocusItem;
    }, [ onFocusItem ]);

    const handleSelect = useCallback((item: ItemDto) => {
        lastSelectedItemId = item.Id;
        onSelect(item);
    }, [ onSelect ]);

    useEffect(() => {
        if (initialFocusDone.current) return;
        const homeElement = homeRef.current;
        if (!homeElement) return;
        const cards = Array.from(homeElement.querySelectorAll<HTMLElement>(`.tv-row .tv-card[data-copy="${TAPE_MIDDLE_COPY}"]`));
        const rememberedCard = lastSelectedItemId ? cards.find(card => card.dataset.itemId === lastSelectedItemId) : undefined;
        const targetCard = rememberedCard ?? cards[0];
        if (!targetCard) return;
        initialFocusDone.current = true;
        lastSelectedItemId = undefined;
        focusElement(targetCard);
    }, [ rows ]);

    useEffect(() => {
        const homeElement = homeRef.current;
        if (!homeElement) return;

        const handleFocusIn = (event: FocusEvent) => {
            const card = (event.target as HTMLElement).closest<HTMLElement>('.tv-card');
            const row = card?.closest<HTMLElement>('.tv-row');
            if (card && row) {
                lastFocusedCards.current.set(row, canonicalCard(card));
                if (card.dataset.itemId) onFocusItemRef.current?.(card.dataset.itemId, card.dataset.itemType);
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (!isArrowKey(event.key)) return;

            const target = event.target as HTMLElement;
            if (!handleHeroKeyDown(event, target, homeElement, lastFocusedCards.current)) {
                handleCardKeyDown(event, target, lastFocusedCards.current);
            }
        };

        homeElement.addEventListener('focusin', handleFocusIn);
        homeElement.addEventListener('keydown', handleKeyDown);
        return () => {
            homeElement.removeEventListener('focusin', handleFocusIn);
            homeElement.removeEventListener('keydown', handleKeyDown);
        };
    }, []);

    const runtimeItem = nextUpItem ?? preview?.item;
    const runtime = runtimeItem ? formatTvRuntime(runtimeItem.RunTimeTicks) : undefined;
    const genres = preview?.item.Genres?.slice(0, 3).join(', ');
    const episodeCount = preview?.item.Type === 'Series' ? preview.item.RecursiveItemCount : undefined;
    const nextEpisodeTitle = nextUpItem ? getEpisodeTitle(nextUpItem) : undefined;
    const overview = nextUpItem?.Overview ?? preview?.item.Overview;

    const showSkeleton = isLoading && rows.length === 0;

    return (
        <div ref={homeRef} className='tv-home tv-home-scroll'>
            <div className='tv-home-content'>
                {showSkeleton && (
                    <>
                        <div className='tv-hero tv-hero-skeleton'>
                            <TvSkeletonHero />
                        </div>
                        <div className='tv-rows-viewport'>
                            <div className='tv-rows'>
                                {[ 0, 1, 2 ].map(index => (
                                    <TvSkeletonRow key={index} />
                                ))}
                            </div>
                        </div>
                    </>
                )}
                {!showSkeleton && preview && (
                    <div
                        className='tv-hero focusable'
                        data-preview-id={preview.item.Id}
                        role='button'
                        tabIndex={0}
                        aria-label={preview.item.Name ?? undefined}
                        onFocus={() => {
                            homeRef.current?.classList.remove('tv-home-row-focused');
                            if (homeRef.current) clearRowNeighbors(homeRef.current);
                            const content = homeRef.current?.querySelector<HTMLElement>('.tv-home-content');
                            if (content) content.style.transform = '';
                            if (preview.item.Id) onFocusItemRef.current?.(preview.item.Id, preview.item.Type);
                        }}
                        onClick={() => handleSelect(preview.item)}
                        onKeyDown={event => {
                            if (event.key !== 'Enter' && event.key !== ' ') return;
                            event.preventDefault();
                            handleSelect(preview.item);
                        }}
                    >
                        {previewImage && <HeroBackdrop url={previewImage} />}
                        <div className='tv-hero-content' aria-live='polite'>
                            <h1>{preview.item.Name}</h1>
                            <div className='tv-hero-status'>
                                <span>{translate(preview.watched ? 'Watched' : 'Unplayed')}</span>
                                {nextEpisodeTitle && <span>{translate('NextUp')}: {nextEpisodeTitle}</span>}
                            </div>
                            <div className='tv-hero-meta'>
                                {preview.item.ProductionYear && <span>{preview.item.ProductionYear}</span>}
                                {preview.item.OfficialRating && <span>{preview.item.OfficialRating}</span>}
                                {preview.item.CommunityRating != null && (
                                    <span className='tv-rating'>
                                        <span className='material-icons tv-rating-star' aria-hidden='true'>star</span>
                                        {preview.item.CommunityRating.toFixed(1)}
                                    </span>
                                )}
                                {genres && <span>{genres}</span>}
                                {runtime && <span>{runtime}</span>}
                                {episodeCount != null && <span>{episodeCount} {translate('Episodes')}</span>}
                            </div>
                            <p>{overview ?? ''}</p>
                        </div>
                    </div>
                )}
                {!showSkeleton && (
                    <div className='tv-rows-viewport' data-scroll-mode-y='custom'>
                        {rows.length > 0 ? (
                            <div className='tv-rows'>
                                {rows.map(row => (
                                    <TvRow
                                        key={row.id}
                                        row={row}
                                        title={row.title ?? (row.titleKey ? translate(row.titleKey) : '')}
                                        getImageUrl={getImageUrl}
                                        onSelect={handleSelect}
                                    />
                                ))}
                            </div>
                        ) : <p className='tv-empty'>{translate('MessageNothingHere')}</p>}
                    </div>
                )}
            </div>
        </div>
    );
};
