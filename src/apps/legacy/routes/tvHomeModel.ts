import type { ItemDto } from 'types/base/models/item-dto';

export interface TvHomeCard {
    item: ItemDto;
    nextUpItem?: ItemDto;
    progressItem?: ItemDto;
    watched: boolean;
}

export interface TvHomeRow {
    id: string;
    titleKey?: string;
    title?: string;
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
    genreItems?: ItemDto[] | null;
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

interface TvGenreGroup {
    id: string;
    title: string;
    genres: string[];
}

const TV_GENRE_GROUPS: TvGenreGroup[] = [
    { id: 'sci-fi-fantasy', title: 'Sci-Fi & Fantasy', genres: [ 'Sci-Fi & Fantasy', 'Science Fiction', 'Sci-fi og Fantasy', 'Fantasy' ] },
    { id: 'action-adventure', title: 'Action & Adventure', genres: [ 'Action', 'Adventure', 'Action & Adventure' ] },
    { id: 'drama', title: 'Drama', genres: [ 'Drama' ] },
    { id: 'comedy', title: 'Comedy', genres: [ 'Comedy' ] },
    { id: 'crime-mystery', title: 'Crime & Mystery', genres: [ 'Crime', 'Mystery' ] },
    { id: 'animation-family', title: 'Animation & Family', genres: [ 'Animation', 'Family', 'Familie', 'Kids', 'Børn' ] },
    { id: 'thriller-horror', title: 'Thriller & Horror', genres: [ 'Thriller', 'Horror' ] },
    { id: 'romance', title: 'Romance', genres: [ 'Romance' ] },
    { id: 'documentary-more', title: 'Documentary & More', genres: [ 'Documentary', 'Reality', 'Music', 'TV Movie', 'Western', 'War', 'War & Politics' ] }
];

function getMatchingGenreGroups(item: ItemDto, groups: TvGenreGroup[]) {
    const genres = new Set(item.Genres ?? []);
    return groups.filter(group => group.genres.some(genre => genres.has(genre)));
}

function getGenreGroups(allItems: ItemDto[]): TvGenreGroup[] {
    const knownGenres = new Set(TV_GENRE_GROUPS.flatMap(group => group.genres));
    const otherGenres = new Set<string>();

    for (const item of allItems) {
        for (const genre of item.Genres ?? []) {
            if (!knownGenres.has(genre)) otherGenres.add(genre);
        }
    }

    if (otherGenres.size === 0) return [ ...TV_GENRE_GROUPS ];

    const genres = Array.from(otherGenres).sort((a, b) => String(a).localeCompare(String(b)));
    return [
        ...TV_GENRE_GROUPS,
        {
            id: 'other-genres',
            title: genres.slice(0, 3).join(' & '),
            genres
        }
    ];
}

function assignGenreItems(
    items: ItemDto[],
    seen: Set<string>,
    groups: TvGenreGroup[]
): { assigned: Map<string, ItemDto[]>, unmatched: ItemDto[] } {
    const assigned = new Map<string, ItemDto[]>(groups.map(group => [ group.id, [] ]));
    const unmatched: ItemDto[] = [];
    const candidates: { item: ItemDto, groups: TvGenreGroup[] }[] = [];

    for (const item of items) {
        const key = getCardKey(item);
        if (!key || seen.has(key)) continue;
        const matchingGroups = getMatchingGenreGroups(item, groups);
        if (matchingGroups.length === 0) {
            unmatched.push(item);
        } else {
            candidates.push({ item, groups: matchingGroups });
        }
    }

    candidates.sort((a, b) => a.groups.length - b.groups.length
        || String(a.item.Name ?? '').localeCompare(String(b.item.Name ?? '')));

    const groupOrder = new Map(groups.map((group, index) => [ group.id, index ]));
    for (const candidate of candidates) {
        const target = candidate.groups.reduce((best, group) => {
            const bestCount = assigned.get(best.id)?.length ?? 0;
            const groupCount = assigned.get(group.id)?.length ?? 0;
            if (groupCount !== bestCount) return groupCount < bestCount ? group : best;
            return (groupOrder.get(group.id) ?? 0) < (groupOrder.get(best.id) ?? 0) ? group : best;
        }, candidate.groups[0]);
        assigned.get(target.id)?.push(candidate.item);
    }

    return { assigned, unmatched };
}

function buildGenreRows(
    genreItems: ItemDto[] | null | undefined,
    seen: Set<string>,
    nextUpBySeries: Map<string, ItemDto>
): TvHomeRow[] {
    const allItems = genreItems ?? [];
    if (allItems.length === 0) return [];

    const groups = getGenreGroups(allItems);
    const { assigned, unmatched } = assignGenreItems(allItems, seen, groups);
    const rows: TvHomeRow[] = [];

    for (const group of groups) {
        const rowItems = assigned.get(group.id) ?? [];
        if (rowItems.length === 0) continue;
        for (const item of rowItems) {
            const key = getCardKey(item);
            if (key) seen.add(key);
        }
        rows.push({
            id: `genre-${group.id}`,
            title: group.title,
            items: groupCards(rowItems, nextUpBySeries)
        });
    }

    if (unmatched.length > 0) {
        for (const item of unmatched) {
            const key = getCardKey(item);
            if (key) seen.add(key);
        }
        rows.push({
            id: 'genre-more',
            titleKey: 'More',
            items: groupCards(unmatched, nextUpBySeries)
        });
    }

    return rows;
}

export function getTvHomeRows({
    resumeItems,
    nextUpItems,
    latestItems,
    movieItems,
    seriesItems,
    collectionItems,
    favoriteItems,
    genreItems
}: TvHomeRowsInput): TvHomeRow[] {
    const nextUpBySeries = new Map<string, ItemDto>();
    for (const item of nextUpItems ?? []) {
        const key = getCardKey(item);
        if (key && !nextUpBySeries.has(key)) nextUpBySeries.set(key, item);
    }

    const seen = new Set<string>();
    const definitions: TvHomeRow[] = [
        {
            id: 'continue-watching',
            titleKey: 'HeaderContinueWatching',
            items: [
                ...groupCards(resumeItems, nextUpBySeries),
                ...groupCards(nextUpItems, nextUpBySeries)
            ]
        },
        { id: 'recently-added', titleKey: 'HeaderLatestMedia', items: groupCards(latestItems, nextUpBySeries) },
        { id: 'movies', titleKey: 'Movies', items: groupCards(movieItems, nextUpBySeries) },
        { id: 'tv-shows', titleKey: 'TypeOptionPluralSeries', items: groupCards(seriesItems, nextUpBySeries) },
        { id: 'collections', titleKey: 'Collections', items: groupCards(collectionItems, nextUpBySeries) },
        { id: 'favorites', titleKey: 'Favorites', items: groupCards(favoriteItems, nextUpBySeries) }
    ];

    const rows = definitions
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

    return [ ...rows, ...buildGenreRows(genreItems, seen, nextUpBySeries) ];
}
