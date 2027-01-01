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

/** The courses offered as tabs. Sauces are not a course: they only show among all recipes. */
export const COURSES = ['Entrées', 'Plats', 'Desserts', 'Boissons'];

const metro = (numbers: string) => numbers.split(' ').map((number) => `METRO-REC-${number}`);

/** The app's starters and the desserts filed elsewhere, sorted by hand from their titles. */
export const STARTERS = new Set([
  'MAISON-21', 'MAISON-22', 'MAISON-24',
  ...metro('0086 0216 0218 0230 0231 0233 0260 0275 0279 0282 0283 0287 0289 0301 0336 0338 0340 0344 0359 0362 0364 0365 0366 0368 0370 0371 0372 0373 0374 0375 0376 0377 0378 0379 0380 0381 0382 0383 0384 0385 0386 0387 0388 0389 0390 0391 0392 0393 0396 0397 0407 0410 0411 0068 0078 0079 0080 0081 0082 0088 0090 0091 0101 0102 0107 0112 0113 0115 0119 0129 0140 0164'),
]);
export const SWEETS = new Set(metro('0209 0222 0234 0250 0261 0264 0293 0321 0395'));

const SAVOURY = [
  // Meat and fish
  'poulet', 'dinde', 'canard', 'boeuf', 'porc', 'veau', 'agneau', 'jambon', 'lardon', 'saucisse', 'chorizo', 'lapin',
  'saumon', 'cabillaud', 'thon', 'sardine', 'maquereau', 'anchois', 'crevette', 'moule', 'saint-jacques', 'calamar', 'crabe',
  // Vegetables
  'tomate', 'pomme de terre', 'carotte', 'oignon', 'echalote', 'ail', 'poireau', 'courgette', 'aubergine', 'poivron',
  'salade', 'epinard', 'champignon', 'chou', 'brocoli', 'haricot vert', 'lentille',
];

const STARTER_NAMES = /\b(soupes?|veloutes?|potages?|gaspacho|salades?|carpaccio|tartare|terrine|verrines?|houmous|bruschetta)\b/;
const DESSERT_NAMES =
  /\b(gateaux?|cake|muffins?|cookies?|biscuits?|tartelettes?|clafoutis|crumble|brownies?|crepes?|gaufres?|beignets?|flans?|compotes?|sorbets?|glaces?|tiramisu|meringues?|macarons?|confitures?|far breton|riz au lait|mousse au chocolat|creme brulee|creme caramel)\b/;

// Titles that name a drink whatever goes in it: a tomato juice is still a drink.
const DRINK_NAMES =
  /\bsmoothies?\b|\bmilk ?shakes?\b|^(jus(?! de (viande|veau|volaille|poisson|cuisson))|boissons?|lassi|limonade|citronnade|orangeade|sirop|sangria|punch|grog|vin chaud|chocolat chaud|the|tisane|infusion|cafe (frappe|glace)|liqueur|ratafia|mocktail|mojito|pina colada|margarita|daiquiri|caipirinha|spritz|kir|bloody mary|horchata|ayran|bissap|hypocras)\b/;

/**
 * The course of a recipe. The app's own recipes keep what their first category and the lists
 * above say; those found online are read from their title, then their ingredients.
 */
export function courseOf({ id, title, category, ingredients }: Omit<Recipe, 'url' | 'steps' | 'chef' | 'servings' | 'minutes'>): string {
  if (!id.startsWith('WIKI-')) {
    if (category === 'Desserts' || SWEETS.has(id)) return 'Desserts';
    if (STARTERS.has(id)) return 'Entrées';
    return category === 'Sauces' ? 'Sauces' : 'Plats';
  }
  const name = simplify(title);
  const savoury = ingredients.some((line) => line.id !== null && SAVOURY.includes(line.id));
  if (/^(sauce|vinaigrette|mayonnaise|marinade)\b/.test(name)) return 'Sauces';
  // "Cocktail de crevettes" is a starter.
  if (DRINK_NAMES.test(name) || (/^cocktail\b/.test(name) && !savoury)) return 'Boissons';
  if (STARTER_NAMES.test(name) || /^cocktail\b/.test(name)) return 'Entrées';
  if (savoury) return 'Plats';
  const sweet = ingredients.some((line) => line.id === 'sucre' || line.id === 'chocolat');
  return DESSERT_NAMES.test(name) || sweet ? 'Desserts' : 'Plats';
}

export const withCourse = (recipe: Recipe): Recipe => ({ ...recipe, category: courseOf(recipe) });

/** The courses present in the lists, in the order of a meal. */
export function categoriesOf(lists: Suggestion[][]): { name: string; count: number }[] {
  const all = lists.flat();
  return COURSES.map((name) => ({ name, count: all.filter(({ recipe }) => recipe.category === name).length })).filter(
    ({ count }) => count > 0
  );
}

export function inCategory(list: Suggestion[], category: string | null): Suggestion[] {
  return category === null ? list : list.filter(({ recipe }) => recipe.category === category);
}
