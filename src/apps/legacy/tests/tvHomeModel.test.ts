import { describe, expect, test } from 'vitest';

import type { ItemDto } from 'types/base/models/item-dto';

import { getTvHomeRows, getTvProgress, isTvDetailsPath, isTvHomePath, isTvSeasonPath } from '../routes/tvHomeModel';

describe('getTvHomeRows', () => {
    test('omits empty rows and keeps discovery rows in priority order', () => {
        const rows = getTvHomeRows({
            resumeItems: [ { Id: 'resume-1', Name: 'Resume item' } ],
            nextUpItems: [],
            latestItems: [ { Id: 'latest-1', Name: 'Latest item' } ]
        });

        expect(rows.map(row => row.id)).toEqual([ 'continue-watching', 'recently-added' ]);
    });

    test('collapses episodes from the same series into one series card', () => {
        const firstEpisode: ItemDto = { Id: 'episode-1', Type: 'Episode', SeriesId: 'series-1', SeriesName: 'Series', Name: 'First' };
        const secondEpisode: ItemDto = { Id: 'episode-2', Type: 'Episode', SeriesId: 'series-1', SeriesName: 'Series', Name: 'Second' };
        const nextEpisode: ItemDto = { ...secondEpisode, Id: 'episode-3', Name: 'Next' };
        const rows = getTvHomeRows({
            resumeItems: [ firstEpisode, secondEpisode ],
            nextUpItems: [ nextEpisode ],
            latestItems: []
        });
        const continueWatching = rows.find(row => row.id === 'continue-watching');

        expect(continueWatching?.items).toHaveLength(1);
        expect(continueWatching?.items[0].item).toMatchObject({ Id: 'series-1', Type: 'Series', Name: 'Series' });
        expect(continueWatching?.items[0].nextUpItem?.Id).toBe('episode-3');
        expect(continueWatching?.items[0].watched).toBe(false);
    });

    test('marks a series watched when all grouped episodes are played', () => {
        const rows = getTvHomeRows({
            resumeItems: [
                { Id: 'episode-1', Type: 'Episode', SeriesId: 'series-1', SeriesName: 'Series', UserData: { Key: 'episode-1', Played: true } },
                { Id: 'episode-2', Type: 'Episode', SeriesId: 'series-1', SeriesName: 'Series', UserData: { Key: 'episode-2', Played: true } }
            ],
            nextUpItems: [],
            latestItems: []
        });

        expect(rows[0].items[0].watched).toBe(true);
    });

    test('keeps continue watching first and removes its content from later rows', () => {
        const resumeMovie: ItemDto = { Id: 'movie-1', Type: 'Movie', Name: 'Resumed movie' };
        const latestMovie: ItemDto = { Id: 'movie-1', Type: 'Movie', Name: 'Resumed movie' };
        const nextUpEpisode: ItemDto = { Id: 'episode-1', Type: 'Episode', SeriesId: 'series-1', SeriesName: 'Series' };
        const latestSeries: ItemDto = { Id: 'series-1', Type: 'Series', Name: 'Series' };
        const rows = getTvHomeRows({
            resumeItems: [ resumeMovie, nextUpEpisode ],
            nextUpItems: [ nextUpEpisode ],
            latestItems: [ latestMovie, latestSeries, { Id: 'movie-2', Type: 'Movie', Name: 'Other movie' } ]
        });

        expect(rows.map(row => row.id)).toEqual([ 'continue-watching', 'recently-added' ]);
        expect(rows[0].items.map(card => card.item.Id)).toEqual([ 'movie-1', 'series-1' ]);
        expect(rows[1].items.map(card => card.item.Id)).toEqual([ 'movie-2' ]);
    });

    test('adds movie, TV show and favorite categories without repeating earlier content', () => {
        const rows = getTvHomeRows({
            resumeItems: [ { Id: 'movie-1', Type: 'Movie', Name: 'Resumed movie' } ],
            latestItems: [ { Id: 'movie-2', Type: 'Movie', Name: 'Latest movie' } ],
            movieItems: [
                { Id: 'movie-1', Type: 'Movie', Name: 'Resumed movie' },
                { Id: 'movie-2', Type: 'Movie', Name: 'Latest movie' },
                { Id: 'movie-3', Type: 'Movie', Name: 'Library movie' }
            ],
            seriesItems: [
                { Id: 'series-1', Type: 'Series', Name: 'Library series' },
                { Id: 'series-2', Type: 'Series', Name: 'Another series' }
            ],
            collectionItems: [
                { Id: 'collection-1', Type: 'BoxSet', Name: 'Collection' },
                { Id: 'movie-3', Type: 'Movie', Name: 'Library movie' }
            ],
            favoriteItems: [
                { Id: 'series-1', Type: 'Series', Name: 'Library series' },
                { Id: 'collection-1', Type: 'BoxSet', Name: 'Collection' },
                { Id: 'movie-4', Type: 'Movie', Name: 'Favorite movie' }
            ]
        });

        expect(rows.map(row => row.id)).toEqual([
            'continue-watching',
            'recently-added',
            'movies',
            'tv-shows',
            'collections',
            'favorites'
        ]);
        expect(rows.find(row => row.id === 'movies')?.items.map(card => card.item.Id)).toEqual([ 'movie-3' ]);
        expect(rows.find(row => row.id === 'tv-shows')?.items.map(card => card.item.Id)).toEqual([ 'series-1', 'series-2' ]);
        expect(rows.find(row => row.id === 'collections')?.items.map(card => card.item.Id)).toEqual([ 'collection-1' ]);
        expect(rows.find(row => row.id === 'favorites')?.items.map(card => card.item.Id)).toEqual([ 'movie-4' ]);
    });
    test('merges next-up items into the continue watching row', () => {
        const resumeMovie: ItemDto = { Id: 'movie-1', Type: 'Movie', Name: 'Resumed movie' };
        const nextUpEpisode: ItemDto = { Id: 'episode-1', Type: 'Episode', SeriesId: 'series-1', SeriesName: 'Series', Name: 'Next' };
        const rows = getTvHomeRows({
            resumeItems: [ resumeMovie ],
            nextUpItems: [ nextUpEpisode ],
            latestItems: []
        });

        expect(rows.map(row => row.id)).toEqual([ 'continue-watching' ]);
        expect(rows[0].items.map(card => card.item.Id)).toEqual([ 'movie-1', 'series-1' ]);
    });
    test('adds balanced genre rows that cover every library item', () => {
        const items: ItemDto[] = [
            { Id: 'drama-1', Type: 'Movie', Name: 'Drama One', Genres: [ 'Drama' ] },
            { Id: 'sci-1', Type: 'Series', Name: 'Sci One', Genres: [ 'Sci-Fi & Fantasy', 'Science Fiction' ] },
            { Id: 'action-1', Type: 'Movie', Name: 'Action One', Genres: [ 'Action', 'Adventure' ] },
            { Id: 'family-1', Type: 'Series', Name: 'Family One', Genres: [ 'Animation', 'Kids' ] },
            { Id: 'other-1', Type: 'Movie', Name: 'Other One', Genres: [ 'Anime' ] }
        ];
        const rows = getTvHomeRows({
            nextUpItems: [],
            latestItems: [],
            genreItems: items
        });
        const genreRows = rows.filter(row => row.id.startsWith('genre-'));
        const visibleIds = genreRows.flatMap(row => row.items.map(card => card.item.Id));

        expect(genreRows.map(row => row.id)).toEqual([
            'genre-sci-fi-fantasy',
            'genre-action-adventure',
            'genre-drama',
            'genre-animation-family',
            'genre-other-genres'
        ]);
        expect(genreRows.find(row => row.id === 'genre-sci-fi-fantasy')?.title).toBe('Sci-Fi & Fantasy');
        expect(genreRows.find(row => row.id === 'genre-animation-family')?.title).toBe('Animation & Family');
        const actualIds = [ ...visibleIds ].sort((a, b) => String(a).localeCompare(String(b)));
        const expectedIds = items.map(item => item.Id).sort((a, b) => String(a).localeCompare(String(b)));
        expect(actualIds).toEqual(expectedIds);
    });
});

describe('isTvHomePath', () => {
    test('matches only the TV home route', () => {
        expect(isTvHomePath('/home', true)).toBe(true);
        expect(isTvHomePath('/details', true)).toBe(false);
        expect(isTvHomePath('/home', false)).toBe(false);
    });
});

describe('isTvDetailsPath', () => {
    test('matches only the unified TV details route', () => {
        expect(isTvDetailsPath('/tvdetails', true)).toBe(true);
        expect(isTvDetailsPath('/details', true)).toBe(false);
        expect(isTvDetailsPath('/tvdetails', false)).toBe(false);
    });
});

describe('isTvSeasonPath', () => {
    test('matches only the separate TV season explorer route', () => {
        expect(isTvSeasonPath('/tvseason', true)).toBe(true);
        expect(isTvSeasonPath('/tvdetails', true)).toBe(false);
        expect(isTvSeasonPath('/tvseason', false)).toBe(false);
    });
});

describe('getTvProgress', () => {
    test('uses the server playback position and runtime', () => {
        expect(getTvProgress({
            RunTimeTicks: 1000,
            UserData: { Key: 'resume-1', PlaybackPositionTicks: 250 }
        })).toBe(25);
    });
});
