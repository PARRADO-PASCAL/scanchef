import { STAPLES } from './ingredients.ts';

export type Recipe = {
  id: string;
  title: string;
  category: string;
  servings: number | null;
  minutes: number | null;
  chef: string | null;
  /** Page of a METRO recipe; null for our own. */
  url: string | null;
  /** id: the ingredient it stands for, or null when unknown. */
  ingredients: { text: string; id: string | null }[];
  steps: string[];
};

export type Suggestion = { recipe: Recipe; owned: number; needed: number };

export function countIngredients(recipe: Recipe, bought: ReadonlySet<string>) {
  const needed = new Set<string>();
  for (const { text, id } of recipe.ingredients) {
    if (!id) needed.add(`? ${text}`);
    else if (!STAPLES.has(id)) needed.add(id);
  }
  const owned = [...needed].filter((id) => bought.has(id)).length;
  return { owned, needed: needed.size };
}

/**
 * Recipes that use what was bought, best first. Squaring favours recipes that use
 * several products, while still penalising long lists of missing ingredients.
 */
export function suggest(recipes: Recipe[], bought: ReadonlySet<string>, limit = 30): Suggestion[] {
  return recipes
    .map((recipe) => ({ recipe, ...countIngredients(recipe, bought) }))
    .filter(({ owned }) => owned > 0)
    .sort(
      (a, b) =>
        b.owned ** 2 / b.needed - a.owned ** 2 / a.needed ||
        (a.recipe.minutes ?? 999) - (b.recipe.minutes ?? 999)
    )
    .slice(0, limit);
}
