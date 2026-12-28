import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createItem } from './parseReceipt.ts';
import { correctionOf, stockOf } from './stock.ts';

const item = (label: string, quantity = 1) => ({ ...createItem(label, 0), quantity, cooking: true });

test('adds up the saved lists', () => {
  const stock = stockOf([{ items: [item('TOMATE 500G', 2)] }, { items: [item('TOMATE 1KG'), item('TOMATE')] }]);
  assert.equal(stock.length, 1);
  assert.deepEqual(stock[0].totals, [{ unit: 'g', amount: 2000 }]);
  assert.equal(stock[0].unknown, 1);
});

test('has nothing without a saved list', () => {
  assert.deepEqual(stockOf([]), []);
});

test('a hand correction sets what is left, down or up', () => {
  const lists = [{ date: '2026-01-01', items: [item('TOMATE 500G', 2)] }];
  const [line] = stockOf(lists);
  const less = correctionOf(line, { g: 300 }, new Date('2026-01-02'))!;
  assert.deepEqual(stockOf(lists, [less])[0].totals, [{ unit: 'g', amount: 300 }]);
  const more = correctionOf(line, { g: 1500 }, new Date('2026-01-02'))!;
  assert.deepEqual(stockOf(lists, [more])[0].totals, [{ unit: 'g', amount: 1500 }]);
});

test('setting everything to zero removes the line', () => {
  const lists = [{ date: '2026-01-01', items: [item('TOMATE 500G'), item('TOMATE')] }];
  const gone = correctionOf(stockOf(lists)[0], { g: 0, article: 0 }, new Date('2026-01-02'))!;
  assert.deepEqual(stockOf(lists, [gone]), []);
});

test('typing the same quantity corrects nothing', () => {
  const [line] = stockOf([{ items: [item('TOMATE 500G')] }]);
  assert.equal(correctionOf(line, { g: 500 }), null);
});

test('two products of one ingredient stay apart', () => {
  const lists = [{ date: '2026-01-01', items: [item('PESTO ROSSO 140G'), item('PESTO VERDE 140G')] }];
  assert.deepEqual(
    stockOf(lists).map(({ id, name, totals }) => [id, name, totals[0].amount]),
    [['pesto', 'Pesto rosso', 140], ['pesto', 'Pesto verde', 140]]
  );
});

test('what an earlier version recorded without a product is taken from one after the other', () => {
  const lists = [{ date: '2026-01-01', items: [item('PESTO ROSSO 140G'), item('PESTO VERDE 140G')] }];
  const cooked = [
    { id: 'm', date: '2026-01-02', recipeId: 'r', times: 1, used: [{ id: 'pesto', unit: 'g' as const, amount: 200 }] },
  ];
  assert.deepEqual(stockOf(lists, cooked).map(({ name, totals }) => [name, totals[0].amount]), [['Pesto verde', 80]]);
});
