import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { cookingIngredientOf, ingredientOf } from './ingredients.ts';
import { filterByMissing, suggest, type Recipe } from './recipes.ts';

const recipes = JSON.parse(
  readFileSync(new URL('../data/recipes.json', import.meta.url), 'utf8')
) as Recipe[];

test('recognises ingredients, longest name first', () => {
  const cases: [string, string | null][] = [
    ['Pomme de terre agata', 'pomme de terre'],
    ['Pommes golden', 'pomme'],
    ["Jaunes d'œufs", 'oeuf'],
    ["2 cuil. d'huile d'olive", 'huile'],
    ['Lait de coco', 'noix de coco'],
    ['Crème fraîche épaisse', 'creme'],
    ['Eco+ filets de poulet jaune', 'poulet'],
    ['Agar agar', null],
    ['Cafe decafeine moulu', 'cafe'],
    ['Café soluble', 'cafe'],
  ];
  for (const [text, expected] of cases) assert.equal(ingredientOf(text), expected, text);
});

test('leaves out what is not used in a recipe', () => {
  for (const product of [
    'Suchard rocher noir', 'Muscat frontignan p cho', 'Pizza poulet',
    'Biscuit beurre', 'Lait corps amande', 'Liq vaisselle citron', 'Croquettes chat saumon',
    'Pur jus orange', 'Twix', 'Compote pomme',
  ]) {
    assert.equal(cookingIngredientOf(product), null, product);
  }
});

test('ranks recipes by what was bought', () => {
  const { ready, incomplete } = suggest(recipes, new Set(['pates', 'lardon', 'oeuf', 'parmesan']));
  assert.ok(ready.some((s) => s.recipe.title === 'Pâtes à la carbonara'));
  assert.ok(ready.every((s) => s.missing.length === 0 && s.owned > 0));
  assert.ok(incomplete.every((s) => s.missing.length > 0 && s.owned > 0));
  const counts = incomplete.map((s) => s.missing.length);
  assert.deepEqual(counts, [...counts].sort((a, b) => a - b));
  assert.deepEqual(suggest(recipes, new Set()), { ready: [], incomplete: [] });
});

test('names what is missing, staples aside', () => {
  const { incomplete } = suggest(recipes, new Set(['poulet', 'amande', 'jambon']), 400);
  const almond = incomplete.find((s) => s.recipe.title === 'Poulet aux amandes');
  assert.deepEqual(almond?.missing, ['oignon', 'sauce soja', 'miel']);
});

test('recipe data is complete', () => {
  assert.equal(new Set(recipes.map((r) => r.id)).size, recipes.length);
  for (const r of recipes) {
    assert.ok(r.title && r.ingredients.length > 0 && r.steps.length > 0, r.id);
    // METRO recipes must keep the link required for attribution.
    assert.ok(r.id.startsWith('MAISON') || r.url, r.id);
  }
});

test('filters on the number of missing ingredients', () => {
  const have = new Set(['poulet', 'creme', 'tomate', 'oeuf']);
  const { ready, incomplete } = suggest(recipes, have, Infinity);
  const all = [...ready, ...incomplete];
  assert.equal(filterByMissing(all, null).length, all.length);
  for (const count of [0, 1, 2] as const) {
    const kept = filterByMissing(all, count);
    assert.ok(kept.length > 0, `none lacks ${count}`);
    assert.ok(kept.every(({ missing }) => missing.length === count));
    assert.equal(kept.length, all.filter(({ missing }) => missing.length === count).length);
  }
});
