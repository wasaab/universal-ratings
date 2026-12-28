/* eslint-env jest */
import SeerrStatus from './SeerrStatus';

function derive(overrides = {}) {
  return SeerrStatus.derive({
    loading: false,
    statusError: false,
    showType: 'movie',
    requestPending: false,
    current: 0,
    total: 1,
    ringProgress: null,
    ringProgressIsPlaceholder: false,
    ...overrides
  });
}

describe('SeerrStatus.derive', () => {
  test('loading takes precedence over every other state', () => {
    expect(derive({
      loading: true,
      statusError: true,
      showType: 'tv',
      requestPending: true,
      current: 8,
      total: 8
    })).toBe(SeerrStatus.LOADING);
  });

  test('status errors take precedence over media states', () => {
    expect(derive({
      statusError: true,
      showType: 'tv',
      requestPending: true,
      current: 8,
      total: 8
    })).toBe(SeerrStatus.ERROR);
  });

  test('a complete TV series returns complete even when a request remains pending', () => {
    expect(derive({
      showType: 'tv',
      requestPending: true,
      current: 8,
      total: 8
    })).toBe(SeerrStatus.COMPLETE);
  });

  test('a pending TV series with no downloaded episodes returns pending', () => {
    expect(derive({
      showType: 'tv',
      requestPending: true,
      current: 0,
      total: 8
    })).toBe(SeerrStatus.PENDING);
  });

  test.each([
    [1, 8],
    [3, 8],
    [7, 8],
    [0, 0]
  ])('TV availability %i/%i returns partial series', (current, total) => {
    expect(derive({
      showType: 'tv',
      requestPending: false,
      current,
      total
    })).toBe(SeerrStatus.PARTIAL_SERIES);
  });

  test('partial TV progress with a pending request remains partial series', () => {
    expect(derive({
      showType: 'tv',
      requestPending: true,
      current: 3,
      total: 8
    })).toBe(SeerrStatus.PARTIAL_SERIES);
  });

  test('a movie download at 100 percent returns complete', () => {
    expect(derive({
      ringProgress: 100,
      ringProgressIsPlaceholder: false,
      requestPending: true
    })).toBe(SeerrStatus.COMPLETE);
  });

  test('placeholder progress at 100 percent does not represent completion', () => {
    expect(derive({
      ringProgress: 100,
      ringProgressIsPlaceholder: true,
      requestPending: true
    })).toBe(SeerrStatus.PENDING);
  });

  test('a partial movie download with a pending request returns pending', () => {
    expect(derive({
      ringProgress: 42,
      requestPending: true
    })).toBe(SeerrStatus.PENDING);
  });

  test('a movie without progress or a pending request returns idle', () => {
    expect(derive()).toBe(SeerrStatus.IDLE);
  });

  test('a partial movie download without a pending request returns idle', () => {
    expect(derive({ ringProgress: 42 })).toBe(SeerrStatus.IDLE);
  });
});
