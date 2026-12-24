import { displayName, STAPLES } from './ingredients.ts';

export type RecipeLine = {
  text: string;
  /** The ingredient it stands for, or null when unknown. */
  id: string | null;
};

export type Recipe = {
  id: string;
  title: string;
  category: string;
  servings: number | null;
  minutes: number | null;
  chef: string | null;
  /** Page of a METRO recipe; null for our own. */
  url: string | null;
  ingredients: RecipeLine[];
  steps: string[];
};

export type Suggestion = {
  recipe: Recipe;
  owned: number;
  /** Names of what is left to buy, staples aside. Empty: ready to cook. */
  missing: string[];
};

/** What must be owned to cover a line; null for a staple, assumed to be at home. */
export function requirement({ text, id }: RecipeLine): string | null {
  if (!id) return `? ${text}`;
  return STAPLES.has(id) ? null : id;
}

export function compare(recipe: Recipe, have: ReadonlySet<string>): Suggestion {
  const needs = new Map<string, string>();
  for (const line of recipe.ingredients) {
    const need = requirement(line);
    if (need) needs.set(need, line.id ? displayName(line.id) : line.text);
  }
  const missing = [...needs].filter(([need]) => !have.has(need)).map(([, name]) => name);
  return { recipe, owned: needs.size - missing.length, missing };
}

/** How many ingredients a shown recipe lacks: none, one or two. null shows them all. */
export type MissingFilter = 0 | 1 | 2 | null;

export function filterByMissing(list: Suggestion[], filter: MissingFilter) {
  return filter === null ? list : list.filter(({ missing }) => missing.length === filter);
}

/**
 * Recipes that use what is available: those that can be cooked now, then those
 * that lack something, starting with the fewest missing ingredients.
 */
export function suggest(recipes: Recipe[], have: ReadonlySet<string>, limit = 40) {
  const found = recipes
    .map((recipe) => compare(recipe, have))
    .filter(({ owned }) => owned > 0)
    .sort(
      (a, b) =>
        a.missing.length - b.missing.length ||
        b.owned - a.owned ||
        (a.recipe.minutes ?? 999) - (b.recipe.minutes ?? 999)
    );
  return {
    ready: found.filter(({ missing }) => missing.length === 0),
    incomplete: found.filter(({ missing }) => missing.length > 0).slice(0, limit),
  };
}
