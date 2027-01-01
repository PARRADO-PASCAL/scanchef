import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { categoriesOf, courseOf, inCategory, matchesName, STARTERS, SWEETS } from './browse.ts';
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

const found = (title: string, ids: string[]) =>
  courseOf({ id: 'WIKI-1', title, category: '', ingredients: ids.map((id) => ({ text: id, id })) });

test('gives a course to recipes found online', () => {
  assert.equal(found('Gâteau au yaourt', ['yaourt', 'oeuf', 'sucre']), 'Desserts');
  assert.equal(found('Gâteau de foies', ['poulet']), 'Plats');
  assert.equal(found('Velouté de potiron', ['potiron']), 'Entrées');
  assert.equal(found('Sauce au chocolat', ['chocolat']), 'Sauces');
  assert.equal(found('Omelette', ['oeuf']), 'Plats');
  assert.equal(found('Smoothie à la banane', ['banane', 'lait', 'sucre']), 'Boissons');
  assert.equal(found('Jus de tomate', ['tomate']), 'Boissons');
  assert.equal(found('Thé à la menthe', ['sucre']), 'Boissons');
  assert.equal(found('Piña colada', ['ananas']), 'Boissons');
  assert.equal(found('Banana split', []), 'Desserts');
  assert.equal(found('Salade de fruits', ['sucre']), 'Desserts');
  assert.equal(found('Cake aux olives', []), 'Plats');
  assert.equal(found('Béchamel', ['lait']), 'Sauces');
  const filed = (folder: string, title: string) =>
    courseOf({ id: 'WIKI-1', title, category: '', ingredients: [], url: `https://fr.wikibooks.org/wiki/Livre_de_cuisine/${folder}/x` });
  assert.equal(filed('Boissons/Cocktails', 'Americano'), 'Boissons');
  assert.equal(filed('Desserts', '%C3%89clair'), 'Desserts');
  assert.equal(found('Cocktail de crevettes', ['crevette']), 'Entrées');
  assert.equal(found('Gâteau au jus d’orange', ['sucre']), 'Desserts');
});

test('sorts the recipes of the app into courses', () => {
  const recipes = JSON.parse(readFileSync(new URL('../data/recipes.json', import.meta.url), 'utf8')) as Recipe[];
  const ids = new Set(recipes.map(({ id }) => id));
  assert.deepEqual([...STARTERS, ...SWEETS].filter((id) => !ids.has(id)), []);
  const course = (title: string) => courseOf(recipes.find((r) => r.title === title)!);
  assert.equal(course('Planche Italie'), 'Entrées');
  assert.equal(course('Steak au poivre'), 'Plats');
  assert.equal(course('Flan Bonet'), 'Desserts');
});

test('lists courses in the order of a meal, without the sauces', () => {
  const list = [recipe('a'), recipe('b', 'Sauces'), recipe('c', 'Entrées')].map((r) => compare(r, new Set()));
  assert.deepEqual(categoriesOf([list]), [
    { name: 'Entrées', count: 1 },
    { name: 'Desserts', count: 1 },
  ]);
  assert.equal(inCategory(list, 'Desserts').length, 1);
  assert.equal(inCategory(list, null).length, 3);
});
