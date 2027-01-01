/** Finding recipes by name and sorting them into categories. */
import type { Recipe, Suggestion } from './recipes.ts';

const simplify = (text: string) =>
  text
    .replace(/œ/gi, 'oe')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/**
 * True when every word typed starts a word of the title or the category:
 * "gateau" finds "Gâteaux au yaourt", and accents never matter.
 */
export function matchesName({ title, category }: Recipe, query: string): boolean {
  const text = ` ${simplify(`${title} ${category}`)}`;
  const words = simplify(query)
    .split(' ')
    .filter(Boolean)
    // Singular or plural, whichever was typed.
    .map((word) => (word.length > 3 ? word.replace(/[sx]$/, '') : word));
  return words.length > 0 && words.every((word) => text.includes(` ${word}`));
}

const MEAT = ['poulet', 'dinde', 'canard', 'boeuf', 'porc', 'veau', 'agneau', 'jambon', 'lardon', 'saucisse', 'chorizo', 'lapin'];
const FISH = ['saumon', 'cabillaud', 'thon', 'sardine', 'maquereau', 'anchois', 'crevette', 'moule', 'saint-jacques', 'calamar', 'crabe'];
const VEGETABLES = [
  'tomate', 'pomme de terre', 'carotte', 'oignon', 'echalote', 'ail', 'poireau', 'courgette', 'aubergine', 'poivron',
  'salade', 'epinard', 'champignon', 'chou', 'brocoli', 'haricot vert', 'lentille',
];

const DESSERT_NAMES =
  /\b(gateaux?|cake|muffins?|cookies?|biscuits?|tartelettes?|clafoutis|crumble|brownies?|crepes?|gaufres?|beignets?|flans?|compotes?|sorbets?|glaces?|tiramisu|meringues?|macarons?|confitures?|far breton|riz au lait|mousse au chocolat|creme brulee|creme caramel)\b/;

/** For recipes found online, which come without a category. Titles are read first, then ingredients. */
export function guessCategory(title: string, ingredients: (string | null)[]): string {
  const name = simplify(title);
  const has = (list: string[]) => ingredients.some((id) => id !== null && list.includes(id));
  if (/\bpizzas?\b/.test(name)) return 'Pizzas';
  if (/\bburgers?\b/.test(name)) return 'Burgers';
  if (/\b(soupes?|veloutes?|potages?)\b/.test(name)) return 'Soupes';
  if (/\bsalades?\b/.test(name)) return 'Salades';
  if (/^sauce\b/.test(name)) return 'Sauces';
  if (has(MEAT)) return 'Viandes';
  if (has(FISH)) return 'Poissons et fruits de mer';
  if (has(VEGETABLES)) return 'Plats du jour';
  if (DESSERT_NAMES.test(name) || has(['sucre', 'chocolat'])) return 'Desserts';
  if (has(['pates', 'riz'])) return 'Plats du jour';
  return 'Autres recettes';
}

/** The categories present in the lists, the most filled first. */
export function categoriesOf(lists: Suggestion[][]): { name: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const { recipe } of lists.flat()) counts.set(recipe.category, (counts.get(recipe.category) ?? 0) + 1);
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'fr'));
}

export function inCategory(list: Suggestion[], category: string | null): Suggestion[] {
  return category === null ? list : list.filter(({ recipe }) => recipe.category === category);
}
