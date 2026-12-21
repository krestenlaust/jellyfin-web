import { describe, expect, test } from 'vitest';

import type { ItemDto } from 'types/base/models/item-dto';

import {
    formatTvRuntime,
    getDefaultSeason,
    getEpisodeTitle,
    getRouteSeasonId,
    getSeriesId,
    getTvEndsAt,
    sortEpisodes,
    TV_DETAILS_BATCH_SIZE
} from '../routes/tvDetailsModel';

const series: ItemDto = { Id: 'series-1', Type: 'Series', Name: 'Series' };
const season: ItemDto = { Id: 'season-1', Type: 'Season', SeriesId: 'series-1', IndexNumber: 1 };
const episode: ItemDto = { Id: 'episode-1', Type: 'Episode', SeriesId: 'series-1', SeasonId: 'season-1', IndexNumber: 2, Name: 'Episode' };

describe('TV details model', () => {
    test('resolves series and season context from each route item type', () => {
        expect(getSeriesId(series)).toBe('series-1');
        expect(getSeriesId(season)).toBe('series-1');
        expect(getSeriesId(episode)).toBe('series-1');
        expect(getRouteSeasonId(series)).toBeUndefined();
        expect(getRouteSeasonId(season)).toBe('season-1');
        expect(getRouteSeasonId(episode)).toBe('season-1');
    });

    test('uses the first regular season instead of specials by default', () => {
        const specials: ItemDto = { Id: 'season-0', Type: 'Season', IndexNumber: 0 };
        expect(getDefaultSeason([ specials, season ])).toBe(season);
        expect(getDefaultSeason([ specials ])).toBe(specials);
    });

    test('sorts episodes by index without mutating the query result', () => {
        const first: ItemDto = { ...episode, Id: 'episode-0', IndexNumber: 1 };
        const items = [ episode, first ];
        expect(sortEpisodes(items).map(item => item.Id)).toEqual([ 'episode-0', 'episode-1' ]);
        expect(items.map(item => item.Id)).toEqual([ 'episode-1', 'episode-0' ]);
        expect(getEpisodeTitle(episode)).toBe('2. Episode');
        expect(TV_DETAILS_BATCH_SIZE).toBe(24);
    });

    test('formats runtime and estimates the end time from the remaining runtime', () => {
        const now = new Date(2026, 0, 1, 20, 0, 0);
        const movie: ItemDto = { ...episode, RunTimeTicks: 54000000000 };

        expect(formatTvRuntime(movie.RunTimeTicks)).toBe('1h 30m');
        expect(formatTvRuntime()).toBeUndefined();
        expect(getTvEndsAt(movie, now)).toBe('21:30');
        expect(getTvEndsAt({
            ...movie,
            RunTimeTicks: 36000000000,
            UserData: { Key: 'episode-1', PlaybackPositionTicks: 18000000000 }
        }, now)).toBe('20:30');
        expect(getTvEndsAt(episode, now)).toBeUndefined();
    });
});
