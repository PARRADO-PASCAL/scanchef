import assert from 'node:assert/strict';
import { test } from 'node:test';

import recipes from '../data/recipes.json' with { type: 'json' };
import { courseOf } from './browse.ts';
import { categoryEmoji, ingredientEmoji } from './look.ts';

test('every category of the shipped recipes has its own pictogram', () => {
  const unknown = recipes.map(courseOf).filter((c) => categoryEmoji(c) === '🍳');
  assert.deepEqual([...new Set(unknown)], []);
});

test('every ingredient of the shipped recipes has a pictogram, apart from a few cupboard ones', () => {
  const without = new Set(
    recipes.flatMap((r) => r.ingredients.map((i) => i.id)).filter((id) => id && ingredientEmoji(id) === '🛒')
  );
  assert.deepEqual([...without].sort(), []);
});
