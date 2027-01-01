import assert from 'node:assert/strict';
import { test } from 'node:test';
import { categoriesOf, guessCategory, inCategory, matchesName } from './browse.ts';
import { compare, type Recipe } from './recipes.ts';

const recipe = (title: string, category = 'Desserts'): Recipe => ({
  id: title,
  title,
  category,
  servings: null,
  minutes: null,
  chef: null,
  url: null,
  ingredients: [],
  steps: [],
});

test('finds a recipe by name, whatever the accents and plurals', () => {
  assert.ok(matchesName(recipe('Gâteau au yaourt'), 'gateau'));
  assert.ok(matchesName(recipe('Gâteau au yaourt'), 'Gâteaux yaourt'));
  assert.ok(matchesName(recipe('Œufs cocotte', 'Snacking'), 'oeuf'));
  assert.ok(matchesName(recipe('Tarte fine'), 'dessert'));
  assert.ok(!matchesName(recipe('Tourteau', 'Poissons et fruits de mer'), 'teau'));
  assert.ok(!matchesName(recipe('Gâteau au yaourt'), '  '));
});

test('gives a category to recipes found online', () => {
  assert.equal(guessCategory('Gâteau au yaourt', ['yaourt', 'oeuf', 'sucre']), 'Desserts');
  assert.equal(guessCategory('Gâteau de foies', ['poulet']), 'Viandes');
  assert.equal(guessCategory('Gâteau de courgettes', ['courgette', 'oeuf']), 'Plats du jour');
  assert.equal(guessCategory('Velouté de potiron', ['potiron']), 'Soupes');
  assert.equal(guessCategory('Omelette', ['oeuf']), 'Autres recettes');
});

test('lists and filters categories', () => {
  const list = [recipe('a'), recipe('b', 'Sauces'), recipe('c')].map((r) => compare(r, new Set()));
  assert.deepEqual(categoriesOf([list]), [
    { name: 'Desserts', count: 2 },
    { name: 'Sauces', count: 1 },
  ]);
  assert.equal(inCategory(list, 'Sauces').length, 1);
  assert.equal(inCategory(list, null).length, 3);
});
