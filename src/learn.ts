/** Applies what the user taught the app to the lines the parser could not read as products. */
import { createItem, type ParsedReceipt, type ReceiptItem, type Size } from './parseReceipt.ts';

/** What the user taught us about a receipt label. */
export type Correction = { name: string; cooking?: boolean; size?: Size | null };
export type Lookup = (label: string) => Correction | null;

const MONEY = /-?\d{1,4}\s?[.,]\s?\d{2}(?!\d|\s?(?:KG|G|CL|ML|L)\b)-?/gi;

/** A product built from a whole receipt row: the prices and VAT codes are not part of its label. */
export function itemFromRow(row: string): ReceiptItem {
  const prices = [...row.matchAll(MONEY)];
  const label = prices.length > 0 ? row.slice(0, prices[0].index).trim() : row.trim();
  const price = prices.length > 0 ? Number(prices[prices.length - 1][0].replace(/[\s-]/g, '').replace(',', '.')) : 0;
  return createItem(label || row.trim(), price);
}

/** Moves back into the products the ignored lines that the user has already added once. */
export function rescueLearned(parsed: ParsedReceipt, lookup: Lookup): ParsedReceipt {
  const items = [...parsed.items];
  const ignored: string[] = [];
  for (const row of parsed.ignored) {
    // A negative amount is a discount, never a product.
    const item = /-\s?\d+[.,]\d{2}|\d[.,]\d{2}-/.test(row) ? null : itemFromRow(row);
    if (item && lookup(item.label)?.cooking) items.push(item);
    else ignored.push(row);
  }
  return { ...parsed, items, ignored };
}

export function withCorrection(item: ReceiptItem, correction: Correction | null): ReceiptItem {
  if (!correction) return item;
  const { name, cooking = item.cooking, size } = correction;
  return { ...item, name, cooking, size: item.weighed ? item.size : (size ?? item.size) };
}
