import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mergeLines, type Lines } from './merge.ts';
import type { ReceiptItem } from './parseReceipt.ts';

const item = (label: string, price: number): ReceiptItem => ({
  label,
  name: label.toLowerCase(),
  quantity: 1,
  size: null,
  weighed: false,
  cooking: true,
  price,
});
const lines = (items: ReceiptItem[], extra: Partial<Lines> = {}): Lines => ({
  items,
  ignored: [],
  discounts: 0,
  total: null,
  rows: [],
  ...extra,
});

test('the first photo starts the list', () => {
  const first = lines([item('LAIT', 1.1)]);
  assert.deepEqual(mergeLines(null, first), { lines: first, duplicates: 0 });
});

test('adds the lines of a second photo', () => {
  const { lines: merged, duplicates } = mergeLines(
    lines([item('LAIT', 1.1)], { rows: ['a'] }),
    lines([item('BEURRE', 2.5)], { rows: ['b'], total: 3.6 })
  );
  assert.deepEqual(merged.items.map((i) => i.label), ['LAIT', 'BEURRE']);
  assert.equal(duplicates, 0);
  assert.equal(merged.total, 3.6);
  assert.deepEqual(merged.rows, ['a', 'b']);
});

test('a line seen on both photos is counted once', () => {
  const { lines: merged, duplicates } = mergeLines(
    lines([item('LAIT', 1.1), item('BEURRE', 2.5)]),
    lines([item('BEURRE', 2.5), item('OEUFS', 3)])
  );
  assert.deepEqual(merged.items.map((i) => i.label), ['LAIT', 'BEURRE', 'OEUFS']);
  assert.equal(duplicates, 1);
});

test('the same label at another price is another purchase', () => {
  const { lines: merged } = mergeLines(lines([item('LAIT', 1.1)]), lines([item('LAIT', 1.3)]));
  assert.equal(merged.items.length, 2);
});

test('a product on two lines of the new photo is not lost', () => {
  const { lines: merged, duplicates } = mergeLines(
    lines([item('LAIT', 1.1)]),
    lines([item('LAIT', 1.1), item('LAIT', 1.1)])
  );
  assert.equal(merged.items.length, 2);
  assert.equal(duplicates, 1);
});

test('keeps the earlier total and the quantities already corrected', () => {
  const edited = { ...item('LAIT', 1.1), quantity: 3 };
  const { lines: merged } = mergeLines(
    lines([edited], { total: 9, ignored: ['x'] }),
    lines([item('LAIT', 1.1)], { ignored: ['x', 'y'] })
  );
  assert.equal(merged.items[0].quantity, 3);
  assert.equal(merged.total, 9);
  assert.deepEqual(merged.ignored, ['x', 'y']);
});
