/* eslint-env jest */
const {
  getTvEpisodeCounts,
  isMovieAvailable,
  normalizeEpisodeCount
} = require('../../overseerrRequester');

describe('movie availability', () => {
  test('regular completed status is available', () => {
    expect(isMovieAvailable({ status: 5, status4k: 1 })).toBe(true);
  });

  test('4K completed status is available', () => {
    expect(isMovieAvailable({ status: 1, status4k: 5 })).toBe(true);
  });

  test('neither completed status is unavailable', () => {
    expect(isMovieAvailable({ status: 1, status4k: 1 })).toBe(false);
  });
});

describe('TV episode counts', () => {
  test('uses TMDB episode counts for available seasons', () => {
    expect(getTvEpisodeCounts(
      [
        { seasonNumber: 1, status: 5, status4k: 1 },
        { seasonNumber: 2, status: 4, status4k: 1 }
      ],
      [
        { seasonNumber: 1, episodeCount: 8 },
        { seasonNumber: 2, episodeCount: 10 }
      ],
      false
    )).toEqual({ current: 8, total: 18 });
  });

  test('uses 4K status for 4K availability', () => {
    expect(getTvEpisodeCounts(
      [
        { seasonNumber: 1, status: 5, status4k: 5 }
      ],
      [
        { seasonNumber: 1, episode_count: 8 }
      ],
      true
    )).toEqual({ current: 8, total: 8 });
  });

  test('normalizes missing and invalid counts', () => {
    expect(normalizeEpisodeCount(null)).toBe(0);
    expect(normalizeEpisodeCount(globalThis.undefined)).toBe(0);
    expect(normalizeEpisodeCount(NaN)).toBe(0);
    expect(normalizeEpisodeCount(-1)).toBe(0);
    expect(normalizeEpisodeCount(3.8)).toBe(3);
  });
});
