/** What cooking a recipe takes out of the stock. */
import type { Size } from './parseReceipt.ts';
import type { Recipe } from './recipes.ts';
import type { StockLine, StockUnit, Used } from './stock.ts';

const MEASURE = /(\d+(?:[.,]\d+)?)\s*(kg|g|ml|cl|dl|l)(?![\p{L}\d])/iu;
const COUNT = /^(\d+(?:[.,]\d+)?|½)\s*(.*)$/u;
/** A number of these does not say how many packages or pieces were used. */
const VAGUE =
  /^(?:(?:petite?s?|grosse?s?|belle?s?)\s+)?(?:cuil|cuill|cas\b|càs|cac\b|càc|c\s*\.?\s*[àa]\s*\.?\s*[sc]|pinc|pointe|gousse|tranche|feuille|botte|bouquet|bqt|brin|branche|filet|zeste|trait|goutte|verre|tasse|louche|poign|rondelle|lamelle|têtes?\b|à\s)/iu;
const SCALE = { kg: ['g', 1000], g: ['g', 1], l: ['ml', 1000], cl: ['ml', 10], dl: ['ml', 100], ml: ['ml', 1] } as const;

const round = (value: number) => Math.round(value * 1000) / 1000;

/** The quantity a recipe line asks for, or null when it cannot be told. */
export function amountOf(text: string): Size | null {
  const measure = MEASURE.exec(text);
  if (measure) {
    const [unit, factor] = SCALE[measure[2].toLowerCase() as keyof typeof SCALE];
    return { amount: round(Number(measure[1].replace(',', '.')) * factor), unit };
  }
  const count = COUNT.exec(text.trim());
  if (!count) return null;
  const rest = count[2].replace(/^[-–]\s*/, '');
  if (VAGUE.test(rest) || rest.startsWith('/')) return null;
  const amount = count[1] === '½' ? 0.5 : Number(count[1].replace(',', '.'));
  return amount > 0 ? { amount, unit: 'piece' } : null;
}

export type UseRow = {
  id: string;
  product: string;
  name: string;
  unit: StockUnit;
  /** What the stock holds in this unit. */
  available: number;
  /** Proposed removal; null when the recipe does not give it in this unit. */
  amount: number | null;
  /** The recipe lines for this ingredient. */
  lines: string[];
};

/** One row per product and unit in stock that the recipe uses, made `times` times. */
export function planUse(recipe: Recipe, stock: StockLine[], times: number): UseRow[] {
  // What is still to be taken, shared between the products of one ingredient.
  const left = new Map<string, number>();
  return stock.flatMap(({ id, product, name, totals, unknown }) => {
    const lines = recipe.ingredients.filter((line) => line.id === id).map((line) => line.text);
    if (lines.length === 0) return [];
    const needs = lines.map(amountOf);
    const buckets: { unit: StockUnit; amount: number }[] = [...totals];
    if (unknown > 0) buckets.push({ unit: 'article', amount: unknown });
    return buckets.map(({ unit, amount: available }) => {
      const sum = needs.reduce((total, need) => total + (need?.unit === unit ? need.amount : 0), 0);
      let amount: number | null = null;
      if (sum > 0) {
        const key = `${id} ${unit}`;
        const wanted = left.get(key) ?? round(sum * times);
        amount = Math.min(wanted, available);
        left.set(key, round(wanted - amount));
      }
      return { id, product, name, unit, available, amount, lines };
    });
  });
}

export function usedFrom(rows: { id: string; product: string; unit: StockUnit; amount: number | null }[]): Used[] {
  return rows.flatMap(({ id, product, unit, amount }) =>
    amount && amount > 0 ? [{ id, product, unit, amount }] : []
  );
}
