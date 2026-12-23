import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toReceiptRows, type OcrLine } from './receiptRows.ts';

function line(text: string, left: number, top: number, width: number, degrees = 0): OcrLine {
  const a = (degrees * Math.PI) / 180;
  const height = 30;
  const corners = [
    [left, top],
    [left + width, top],
    [left + width, top + height],
    [left, top + height],
  ].map(([x, y]) => ({
    x: x * Math.cos(a) - y * Math.sin(a),
    y: x * Math.sin(a) + y * Math.cos(a),
  }));
  return { text, cornerPoints: corners };
}

// Column by column, the way OCR returns a receipt.
const receipt = (degrees: number) => [
  line('TOM GRAP 500G', 50, 100, 300, degrees),
  line('LAIT DEMI ECR 1L', 50, 140, 340, degrees),
  line('TOTAL', 50, 180, 120, degrees),
  line('2,49', 900, 102, 80, degrees),
  line('1,15', 900, 139, 80, degrees),
  line('3,64', 900, 181, 80, degrees),
];
const expected = ['TOM GRAP 500G   2,49', 'LAIT DEMI ECR 1L   1,15', 'TOTAL   3,64'];

for (const degrees of [0, 5, -5, 12]) {
  test(`pairs products with prices at ${degrees} degrees`, () => {
    assert.deepEqual(toReceiptRows(receipt(degrees)), expected);
  });
}

test('falls back to the frame when there are no corner points', () => {
  const rows = toReceiptRows([
    { text: '0,99', frame: { left: 500, top: 11, width: 60, height: 20 } },
    { text: 'BANANES', frame: { left: 10, top: 10, width: 120, height: 20 } },
  ]);
  assert.deepEqual(rows, ['BANANES   0,99']);
});

test('ignores blank text and handles an empty photo', () => {
  assert.deepEqual(toReceiptRows([]), []);
  assert.deepEqual(toReceiptRows([line('  ', 0, 0, 10)]), []);
});
