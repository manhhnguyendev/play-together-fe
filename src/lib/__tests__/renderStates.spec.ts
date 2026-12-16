import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Every list on a screen has three states a person can land in: still loading, nothing to show, and the
 * request failed. When only the third is missing the screen silently shrinks and the person cannot tell an
 * empty account from a broken network — which is how a dead button got reported as a dead screen. These
 * assertions read the source rather than render it because this repo has no component-test runner; they
 * fail the moment a branch is deleted, which is the regression that keeps happening.
 */
const screen = (relative: string): string =>
  readFileSync(resolve(__dirname, '..', '..', relative), 'utf8');

describe('list render states', () => {
  it('says so when the hobby picker has no games to pick from', () => {
    expect(screen('app/update-hobbies.tsx')).toContain('ListEmptyComponent');
  });

  it('surfaces a failed favourites read instead of an unticked list', () => {
    const source = screen('app/favorite-games.tsx');
    expect(source).toContain('favoritesQuery.isError');
    expect(source).toContain('games.length === 0');
  });

  it('shows something when the filter has no games to filter by', () => {
    expect(screen('app/filter.tsx')).toMatch(
      /\(gamesQuery\.data \?\? \[\]\)\.length === 0/,
    );
  });

  it('explains a player with no online hours, and asks before it says so', () => {
    const source = screen('app/player/[id].tsx');
    expect(source).toContain('datings.length === 0');
    // Loading has to be tested first: while the request is in flight the array is empty too, and an
    // empty-state copy placed before the spinner tells a person their hours are missing before they load.
    expect(source.indexOf('datingsQuery.isLoading')).toBeLessThan(
      source.indexOf('datings.length === 0'),
    );
  });

  it('reports a failed or empty own-hours read on the hiring manager', () => {
    const source = screen('app/manage-hiring.tsx');
    expect(source).toContain('datingsQuery.isError');
    expect(source).toContain('(datingsQuery.data ?? []).length === 0');
  });

  it('keeps the session sections on screen when they come back empty', () => {
    const source = screen('components/player/PlayerDashboard.tsx');
    const required = [
      'error={liveQuery.isError && live.length === 0}',
      'error={scheduledQuery.isError && scheduled.length === 0}',
      'ratingsQuery.isError && ratings.length === 0',
    ];
    expect(required.filter((needle) => !source.includes(needle))).toEqual([]);
    // The two sections used to unmount themselves at zero rows; nothing else may bring that back.
    expect(source).not.toMatch(/live\.length > 0 \? \(/);
    expect(source).not.toMatch(/scheduled\.length > 0 \? \(/);
  });

  it('renders the progress card even when its request failed', () => {
    const source = readFileSync(
      resolve(__dirname, '..', '..', 'app/history/[orderId].tsx'),
      'utf8',
    );
    expect(source).toContain('historyQuery.isError && timeline.length === 0');
    expect(source).toContain('timeline.length === 0');
    // The card used to be wrapped in `timeline.length > 0`, which hid the retry with it.
    expect(source).not.toContain('{timeline.length > 0 ? (');
  });

  it('gives the picker sheet a line to read when there is nothing to pick', () => {
    const source = screen('components/ui/SelectField.tsx');
    const required = [
      'ListEmptyComponent',
      'options.length === 0',
      "emptyText = 'Chưa có lựa chọn nào'",
    ];
    expect(required.filter((needle) => !source.includes(needle))).toEqual([]);
    // An empty sheet reads as a broken control, so the panel has to announce that the list is empty.
    expect(source).toContain('accessibilityRole="summary"');
  });
});
