import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addRecent, stillRecent } from './recent.ts';
import type { Recipe } from './recipes.ts';

const recipe = (id: string) => ({ id }) as Recipe;
const DAY = 24 * 60 * 60 * 1000;
const ids = (list: { recipe: Recipe }[]) => list.map(({ recipe }) => recipe.id);

test('keeps what searches found, each recipe once', () => {
  const first = addRecent([], [recipe('a'), recipe('b')], 0);
  assert.deepEqual(ids(addRecent(first, [recipe('b'), recipe('c')], DAY)), ['b', 'c', 'a']);
});

test('forgets a recipe a week after it was last found', () => {
  const list = addRecent(addRecent([], [recipe('a'), recipe('b')], 0), [recipe('b')], 6 * DAY);
  assert.deepEqual(ids(stillRecent(list, 7 * DAY)), ['b']);
});

test('keeps at most 200 recipes, the newest', () => {
  const old = addRecent([], Array.from({ length: 200 }, (_, i) => recipe(`old-${i}`)), 0);
  const list = addRecent(old, [recipe('new')], 1);
  assert.equal(list.length, 200);
  assert.equal(list[0].recipe.id, 'new');
});
