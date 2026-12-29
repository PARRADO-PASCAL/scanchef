import assert from 'node:assert/strict';
import { test } from 'node:test';

import { amountOf, planUse, usedFrom } from './consume.ts';
import { createItem } from './parseReceipt.ts';
import type { Recipe } from './recipes.ts';
import { stockOf, type Cooking } from './stock.ts';

const list = (date: string, ...labels: string[]) => ({
  date,
  items: labels.map((label) => ({ ...createItem(label, 0), cooking: true })),
});
const crepes: Recipe = {
  id: 'c',
  title: 'Crêpes',
  category: '',
  servings: 4,
  minutes: 30,
  chef: null,
  url: null,
  steps: [],
  ingredients: [
    { text: '250 g de farine', id: 'farine' },
    { text: '3 œufs', id: 'oeuf' },
    { text: '50 cl de lait', id: 'lait' },
  ],
};
const meal = (date: string, used: Cooking['used']): Cooking => ({ id: date, date, recipeId: 'c', times: 1, used });

test('reads the quantity of a recipe line', () => {
  assert.deepEqual(amountOf('50 cl de lait'), { amount: 500, unit: 'ml' });
  assert.deepEqual(amountOf('1,5kg - Suprême de volaille'), { amount: 1500, unit: 'g' });
  assert.deepEqual(amountOf('Filet de pintade 250g'), { amount: 250, unit: 'g' });
  assert.deepEqual(amountOf('3 œufs'), { amount: 3, unit: 'piece' });
  assert.equal(amountOf('2 gousses d\'ail'), null);
  assert.equal(amountOf('2 cuil. à café de curry'), null);
  assert.equal(amountOf('Sel, poivre'), null);
  assert.deepEqual(amountOf('1dl Vinaigre'), { amount: 100, unit: 'ml' });
  assert.equal(amountOf('1bqt Melissa'), null);
});

test('proposes twice the quantities, within what is in stock', () => {
  const stock = stockOf([list('1', 'FARINE 1KG', 'OEUFS X6', 'LAIT 50CL')]);
  const used = usedFrom(planUse(crepes, stock, 2));
  assert.deepEqual(
    used.map(({ id, amount }) => [id, amount]).sort(),
    [['farine', 500], ['lait', 500], ['oeuf', 6]]
  );
});

test('takes what was cooked out of the stock', () => {
  const stock = stockOf([list('1', 'FARINE 1KG', 'LAIT 50CL')], [
    meal('2', [
      { id: 'farine', unit: 'g', amount: 250 },
      { id: 'lait', unit: 'ml', amount: 500 },
    ]),
  ]);
  assert.deepEqual(stock.map(({ id, totals }) => [id, totals]), [['farine', [{ unit: 'g', amount: 750 }]]]);
});

test('does not take from shopping done after the recipe', () => {
  const stock = stockOf([list('3', 'FARINE 1KG')], [meal('2', [{ id: 'farine', unit: 'g', amount: 250 }])]);
  assert.deepEqual(stock[0].totals, [{ unit: 'g', amount: 1000 }]);
});

test('asks once for an ingredient held as two products', () => {
  const recipe: Recipe = { ...crepes, ingredients: [{ text: '200 g de pesto', id: 'pesto' }] };
  const stock = stockOf([list('1', 'PESTO ROSSO 140G', 'PESTO VERDE 140G')]);
  assert.deepEqual(
    planUse(recipe, stock, 1).map(({ name, amount }) => [name, amount]),
    [['Pesto rosso', 140], ['Pesto verde', 60]]
  );
});
