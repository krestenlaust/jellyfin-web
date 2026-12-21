import type { ItemDto } from 'types/base/models/item-dto';

export interface TvHomeCard {
    item: ItemDto;
    nextUpItem?: ItemDto;
    progressItem?: ItemDto;
    watched: boolean;
}

export interface TvHomeRow {
    id: string;
    titleKey: string;
    items: TvHomeCard[];
}

interface TvHomeRowsInput {
    resumeItems?: ItemDto[] | null;
    nextUpItems?: ItemDto[] | null;
    latestItems?: ItemDto[] | null;
    movieItems?: ItemDto[] | null;
    seriesItems?: ItemDto[] | null;
    collectionItems?: ItemDto[] | null;
    favoriteItems?: ItemDto[] | null;
}

export function isTvHomePath(pathname: string, isTv: boolean): boolean {
    return isTv && pathname === '/home';
}

export function isTvDetailsPath(pathname: string, isTv: boolean): boolean {
    return isTv && pathname === '/tvdetails';
}

export function isTvSeasonPath(pathname: string, isTv: boolean): boolean {
    return isTv && pathname === '/tvseason';
}

export function getTvProgress(item: ItemDto): number {
    const runtime = item.RunTimeTicks;
    const position = item.UserData?.PlaybackPositionTicks;

    if (!runtime || !position) return 0;

    return Math.min(100, Math.round((position / runtime) * 100));
}

function isEpisode(item: ItemDto): boolean {
    return item.Type === 'Episode' || item.Type === 'Season';
}

function getCardKey(item: ItemDto): string | undefined {
    if (isEpisode(item)) return item.SeriesId ?? item.SeriesName ?? item.Id ?? undefined;
    return item.Id ?? undefined;
}

function toCardItem(item: ItemDto): ItemDto {
    if (!isEpisode(item)) return item;

    return {
        ...item,
        Id: item.SeriesId ?? item.Id,
        Type: 'Series',
        Name: item.SeriesName ?? item.Name,
        SeriesId: undefined,
        SeriesName: undefined,
        SeasonId: undefined,
        SeasonName: undefined,
        IndexNumber: undefined,
        RunTimeTicks: undefined,
        UserData: undefined,
        ImageTags: {
            ...item.ImageTags,
            Primary: item.SeriesPrimaryImageTag ?? item.ImageTags?.Primary ?? null,
            Thumb: item.SeriesThumbImageTag ?? item.ImageTags?.Thumb ?? null,
            Logo: item.ParentLogoImageTag ?? item.ImageTags?.Logo ?? null
        }
    };
}

function groupCards(items: ItemDto[] | null | undefined, nextUpBySeries: Map<string, ItemDto>): TvHomeCard[] {
    const groups = new Map<string, ItemDto[]>();

    for (const item of items ?? []) {
        const key = getCardKey(item);
        if (!key) continue;
        const group = groups.get(key) ?? [];
        group.push(item);
        groups.set(key, group);
    }

    return Array.from(groups, ([ key, group ]) => {
        const representative = group[0];
        return {
            item: toCardItem(representative),
            nextUpItem: nextUpBySeries.get(key) ?? (isEpisode(representative) ? representative : undefined),
            progressItem: representative,
            watched: group.every(item => item.UserData?.Played === true)
        };
    });
}

export function getTvHomeRows({
    resumeItems,
    nextUpItems,
    latestItems,
    movieItems,
    seriesItems,
    collectionItems,
    favoriteItems
}: TvHomeRowsInput): TvHomeRow[] {
    const nextUpBySeries = new Map<string, ItemDto>();
    for (const item of nextUpItems ?? []) {
        const key = getCardKey(item);
        if (key && !nextUpBySeries.has(key)) nextUpBySeries.set(key, item);
    }

    const seen = new Set<string>();
    const definitions: TvHomeRow[] = [
        { id: 'continue-watching', titleKey: 'HeaderContinueWatching', items: groupCards(resumeItems, nextUpBySeries) },
        { id: 'next-up', titleKey: 'NextUp', items: groupCards(nextUpItems, nextUpBySeries) },
        { id: 'recently-added', titleKey: 'HeaderLatestMedia', items: groupCards(latestItems, nextUpBySeries) },
        { id: 'movies', titleKey: 'Movies', items: groupCards(movieItems, nextUpBySeries) },
        { id: 'tv-shows', titleKey: 'TypeOptionPluralSeries', items: groupCards(seriesItems, nextUpBySeries) },
        { id: 'collections', titleKey: 'Collections', items: groupCards(collectionItems, nextUpBySeries) },
        { id: 'favorites', titleKey: 'Favorites', items: groupCards(favoriteItems, nextUpBySeries) }
    ];

    return definitions
        .map(row => ({
            ...row,
            items: row.items.filter(card => {
                const key = getCardKey(card.item);
                if (!key) return false;
                if (seen.has(key)) return false;
                seen.add(key);
                return true;
            })
        }))
        .filter(row => row.items.length > 0);
}
