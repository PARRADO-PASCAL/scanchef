/** Recipes found online, kept on the phone for a while so that the name search finds them again. */
import type { Recipe } from './recipes.ts';

export type Recent = { at: number; recipe: Recipe };

const KEPT_FOR = 7 * 24 * 60 * 60 * 1000;
/** A full page weighs a few kilobytes: this stays small on the phone. */
const KEPT_AT_MOST = 200;

/** What is still worth keeping. */
export const stillRecent = (list: Recent[], now: number) => list.filter(({ at }) => now - at < KEPT_FOR);

/** Adds what a search found, the newest first. A recipe found again starts its week over. */
export function addRecent(list: Recent[], found: Recipe[], now: number): Recent[] {
  const ids = new Set(found.map(({ id }) => id));
  const others = stillRecent(list, now).filter(({ recipe }) => !ids.has(recipe.id));
  return [...found.map((recipe) => ({ at: now, recipe })), ...others].slice(0, KEPT_AT_MOST);
}
