import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createItem } from './parseReceipt.ts';
import { stockOf } from './stock.ts';

const item = (label: string, quantity = 1) => ({ ...createItem(label, 0), quantity, cooking: true });

test('adds up the saved lists and the current one', () => {
  const stock = stockOf(
    [{ id: '1', items: [item('TOMATE 500G', 2)] }],
    { items: [item('TOMATE 1KG'), item('TOMATE')] }
  );
  assert.equal(stock.length, 1);
  assert.deepEqual(stock[0].totals, [{ unit: 'g', amount: 2000 }]);
  assert.equal(stock[0].unknown, 1);
});

test('counts a saved list that is open only once', () => {
  const items = [item('TOMATE 500G')];
  const stock = stockOf([{ id: '1', items }], { savedId: '1', items });
  assert.deepEqual(stock[0].totals, [{ unit: 'g', amount: 500 }]);
});
