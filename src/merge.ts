import type { ParsedReceipt, ReceiptItem } from './parseReceipt.ts';

export type Lines = ParsedReceipt & { rows: string[] };

const sameLine = (a: ReceiptItem, b: ReceiptItem) => a.label === b.label && a.price === b.price;

/**
 * Adds what a new photo says to the list already read.
 * Two photos of one long receipt often overlap, so a line already in the list (same label,
 * same price) is taken as the same line and counted once. A product really bought twice still
 * shows twice on one photo, and the quantity can be edited if this guesses wrong.
 */
export function mergeLines(base: Lines | null, added: Lines): { lines: Lines; duplicates: number } {
  if (!base) return { lines: added, duplicates: 0 };

  // Each existing line can absorb one new line only.
  const free = base.items.map(() => true);
  const items = [...base.items];
  let duplicates = 0;
  for (const item of added.items) {
    const twin = base.items.findIndex((old, i) => free[i] && sameLine(old, item));
    if (twin >= 0) {
      free[twin] = false;
      duplicates += 1;
    } else {
      items.push(item);
    }
  }

  const known = new Set(base.ignored);
  return {
    duplicates,
    lines: {
      items,
      ignored: [...base.ignored, ...added.ignored.filter((row) => !known.has(row))],
      discounts: base.discounts + added.discounts,
      // The total is printed at the bottom: it comes with the last photo that shows it.
      total: added.total ?? base.total,
      rows: [...base.rows, ...added.rows],
    },
  };
}
