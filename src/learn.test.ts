import assert from 'node:assert/strict';
import { test } from 'node:test';
import { itemFromRow, rescueLearned, withCorrection, type Correction } from './learn.ts';
import { createItem, parseReceipt } from './parseReceipt.ts';

const memory = (entries: Record<string, Correction>) => (label: string) => entries[label] ?? null;

test('the label of a row leaves out prices and VAT codes', () => {
  const item = itemFromRow('0eufs plein air   2,78   1   2,78 A T');
  assert.equal(item.label, '0EUFS PLEIN AIR');
  assert.equal(item.price, 2.78);
});

test('a line the user added once is found on the next receipt', () => {
  // The price was misread, so the parser ignores the line.
  const parsed = parseReceipt(['0EUFS PLEIN AIR   2,7B']);
  assert.equal(parsed.items.length, 0);
  const label = itemFromRow(parsed.ignored[0]).label;
  const lookup = memory({ [label]: { name: 'Œufs', cooking: true } });
  const rescued = rescueLearned(parsed, lookup);
  assert.equal(rescued.ignored.length, 0);
  assert.equal(withCorrection(rescued.items[0], lookup(label)).name, 'Œufs');
});

test('leaves unknown lines and discounts alone', () => {
  const parsed = parseReceipt(['Réduction Lidl Plus   -1,99', 'MERCI DE VOTRE VISITE']);
  const rescued = rescueLearned(parsed, memory({ 'REDUCTION LIDL PLUS': { name: 'x', cooking: true } }));
  assert.deepEqual(rescued, parsed);
});

test('a learned name applies to a product read normally', () => {
  const item = createItem('FL - 0 GASPI', 2);
  const learned = withCorrection(item, { name: 'Tomates', cooking: true });
  assert.equal(learned.name, 'Tomates');
  assert.equal(learned.cooking, true);
});

test('every ingredient of the Lidl receipt is found', () => {
  const rows = [
    'Pain aux noix   1,99   1   1,99 A T',
    'Eau de coco   1,99   4   7,96 A T',
    'Oeufs sol x12   2,78   1   2,78 A T',
    'Yaourts brassés   0,99   2   1,98 A T',
    'Noix de Macadamia   3,23   4   12,92 A T',
    'Morbier au lait cru   3,59   1   3,59 A T',
    'Courgette vrac   1,55 A T',
    '0,778 kg x 1,99   EUR/kg',
    'Banane Bio fairtrade   1,86 A T',
    '0,888 kg x 2,09   EUR/kg',
    'Pomme de terre 1,5kg   3,99   1   3,99 A T',
  ];
  const { items } = parseReceipt(rows);
  assert.equal(items.length, 9);
  assert.ok(items.every((item) => item.cooking));
});
