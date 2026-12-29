/* eslint-env jest */
import SeerrStatus from './SeerrStatus';

function derive(overrides = {}) {
  return SeerrStatus.derive({
    isLoading: false,
    isStatusError: false,
    showType: 'movie',
    isRequestPending: false,
    current: 0,
    total: 1,
    ringProgress: null,
    isRingProgressPlaceholder: false,
    ...overrides
  });
}

describe('SeerrStatus.derive', () => {
  test('loading takes precedence over every other state', () => {
    expect(derive({
      isLoading: true,
      isStatusError: true,
      showType: 'tv',
      isRequestPending: true,
      current: 8,
      total: 8
    })).toBe(SeerrStatus.LOADING);
  });

  test('status errors take precedence over media states', () => {
    expect(derive({
      isStatusError: true,
      showType: 'tv',
      isRequestPending: true,
      current: 8,
      total: 8
    })).toBe(SeerrStatus.ERROR);
  });

  test('a complete TV series returns complete', () => {
    expect(derive({
      showType: 'tv',
      isRequestPending: true,
      current: 8,
      total: 8
    })).toBe(SeerrStatus.COMPLETE);
  });

  test('a pending TV series with no downloaded episodes returns pending', () => {
    expect(derive({
      showType: 'tv',
      isRequestPending: true,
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
      isRequestPending: false,
      current,
      total
    })).toBe(SeerrStatus.PARTIAL_SERIES);
  });

  test('partial TV progress with a pending request remains partial series', () => {
    expect(derive({
      showType: 'tv',
      isRequestPending: true,
      current: 3,
      total: 8
    })).toBe(SeerrStatus.PARTIAL_SERIES);
  });

  test('a movie download at 100 percent returns complete', () => {
    expect(derive({
      ringProgress: 100,
      isRingProgressPlaceholder: false,
      isRequestPending: true
    })).toBe(SeerrStatus.COMPLETE);
  });

  test('placeholder progress at 100 percent does not represent completion', () => {
    expect(derive({
      ringProgress: 100,
      isRingProgressPlaceholder: true,
      isRequestPending: true
    })).toBe(SeerrStatus.PENDING);
  });

  test('a partial movie download with a pending request returns pending', () => {
    expect(derive({
      ringProgress: 42,
      isRequestPending: true
    })).toBe(SeerrStatus.PENDING);
  });

  test('a movie without progress or a pending request returns idle', () => {
    expect(derive()).toBe(SeerrStatus.IDLE);
  });

  test('a partial movie download without a pending request returns idle', () => {
    expect(derive({ ringProgress: 42 })).toBe(SeerrStatus.IDLE);
  });
});
