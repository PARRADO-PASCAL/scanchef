/** Products whose content is unknown: a recipe cannot take grams out of them until it is given. */
import { ingredientOf } from './ingredients.ts';
import type { ReceiptItem, Size } from './parseReceipt.ts';
import { productKey, type Cooking, type Used } from './stock.ts';

export type Unsized = { id: string; label: string; name: string };

type List = { items: ReceiptItem[] };

const isUnsized = (item: ReceiptItem, id: string, label: string) =>
  item.cooking && !item.size && item.label === label && ingredientOf(item.name) === id;

/** The products of the lists that have no content, once each. */
export function unsizedProducts(lists: List[]): Unsized[] {
  const found = new Map<string, Unsized>();
  for (const { items } of lists) {
    for (const { cooking, size, name, label } of items) {
      const id = cooking && !size ? ingredientOf(name) : null;
      if (id) found.set(`${id} ${label}`, { id, label, name });
    }
  }
  return [...found.values()];
}

/** Gives the content of one article of a product. */
export function withSize(items: ReceiptItem[], { id, label }: Unsized, size: Size): ReceiptItem[] {
  return items.map((item) => (isUnsized(item, id, label) ? { ...item, size } : item));
}

/**
 * What was already cooked took whole articles from the product: restate it in the new unit,
 * or it would be given back to the stock.
 */
export function restate(cooked: Cooking[], lists: List[], product: Unsized, size: Size): Cooking[] {
  let articles = lists
    .flatMap(({ items }) => items)
    .filter((item) => isUnsized(item, product.id, product.label))
    .reduce((total, item) => total + item.quantity, 0);
  return cooked.map((meal) => ({
    ...meal,
    used: meal.used.flatMap((used): Used[] => {
      const other = used.product !== undefined && used.product !== productKey(product.name);
      if (used.id !== product.id || used.unit !== 'article' || other) return [used];
      const moved = Math.min(used.amount, articles);
      if (moved <= 0) return [used];
      articles -= moved;
      const converted: Used = { id: used.id, product: used.product, unit: size.unit, amount: moved * size.amount };
      return used.amount > moved ? [{ ...used, amount: used.amount - moved }, converted] : [converted];
    }),
  }));
}
