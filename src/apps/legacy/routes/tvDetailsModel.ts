import type { ItemDto } from 'types/base/models/item-dto';

export const TV_DETAILS_BATCH_SIZE = 24;

export function getSeriesId(item?: ItemDto): string | undefined {
    if (!item) return undefined;
    return (item.Type === 'Series' ? item.Id : item.SeriesId) ?? undefined;
}

export function getRouteSeasonId(item?: ItemDto): string | undefined {
    if (item?.Type === 'Season') return item.Id ?? undefined;
    if (item?.Type === 'Episode') return item.SeasonId ?? undefined;
    return undefined;
}

export function getDefaultSeason(seasons: ItemDto[]): ItemDto | undefined {
    const orderedSeasons = [ ...seasons ].sort((a, b) => (a.IndexNumber ?? 0) - (b.IndexNumber ?? 0));
    return orderedSeasons.find(season => season.IndexNumber !== 0) ?? orderedSeasons[0];
}

export function getTvItemTitle(item: ItemDto): string | undefined {
    if (item.SeriesName && (item.Type === 'Season' || item.Type === 'Episode')) {
        return `${item.SeriesName}: ${item.Name ?? ''}`;
    }
    return item.Name ?? undefined;
}

export function getEpisodeTitle(episode: ItemDto): string | undefined {
    const title = episode.Name ?? '';
    return episode.IndexNumber == null ? title : `${episode.IndexNumber}. ${title}`;
}

export function sortEpisodes(episodes: ItemDto[]): ItemDto[] {
    return [ ...episodes ].sort((a, b) => (a.IndexNumber ?? 0) - (b.IndexNumber ?? 0));
}

export function formatTvRuntime(ticks?: number | null): string | undefined {
    if (!ticks) return undefined;

    const totalMinutes = Math.round(ticks / 600000000);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours > 0) {
        return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
    }
    return `${totalMinutes}m`;
}

export function getTvEndsAt(item?: ItemDto, now = new Date()): string | undefined {
    if (!item?.RunTimeTicks) return undefined;

    const position = item.UserData?.Played ? 0 : (item.UserData?.PlaybackPositionTicks ?? 0);
    const remainingTicks = Math.max(0, item.RunTimeTicks - position);
    const end = new Date(now.getTime() + remainingTicks / 10000);
    const hours = String(end.getHours()).padStart(2, '0');
    const minutes = String(end.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
}
