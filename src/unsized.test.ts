import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createItem } from './parseReceipt.ts';
import { stockOf, type Cooking } from './stock.ts';
import { restate, unsizedProducts, withSize } from './unsized.ts';

const list = (...labels: string[]) => ({
  date: '1',
  items: labels.map((label) => ({ ...createItem(label, 0), cooking: true })),
});

test('lists the products without content', () => {
  assert.deepEqual(
    unsizedProducts([list('EMMENTAL RAPE', 'FARINE 1KG'), list('EMMENTAL RAPE')]).map(({ id }) => id),
    ['emmental']
  );
});

test('once the content is given, the stock is counted in grams', () => {
  const lists = [list('EMMENTAL RAPE')];
  const [product] = unsizedProducts(lists);
  const items = withSize(lists[0].items, product, { amount: 200, unit: 'g' });
  assert.deepEqual(stockOf([{ ...lists[0], items }])[0].totals, [{ amount: 200, unit: 'g' }]);
});

test('keeps out of the stock what was already cooked', () => {
  const lists = [list('EMMENTAL RAPE', 'EMMENTAL RAPE')];
  const [product] = unsizedProducts(lists);
  const size = { amount: 200, unit: 'g' } as const;
  const cooked: Cooking[] = [
    { id: 'm', date: '2', recipeId: 'r', times: 1, used: [{ id: 'emmental', unit: 'article', amount: 1 }] },
  ];
  const sized = lists.map((l) => ({ ...l, items: withSize(l.items, product, size) }));
  const [line] = stockOf(sized, restate(cooked, lists, product, size));
  assert.deepEqual([line.totals, line.unknown], [[{ amount: 200, unit: 'g' }], 0]);
});
