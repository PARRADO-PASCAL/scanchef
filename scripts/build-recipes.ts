/**
 * Builds data/recipes.json from the METRO dataset and our own recipes.
 * node scripts/build-recipes.ts metro-chef-recipes.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { ingredientOf } from '../src/ingredients.ts';

type Line = { text: string; id: string | null };
const line = (text: string): Line => ({ text, id: ingredientOf(text) });
const clean = (text: string) => text.replace(/\s+/g, ' ').trim();

const metro = JSON.parse(readFileSync(process.argv[2], 'utf8')) as any[];
const fromMetro = metro
  // Cocktails are drinks: nothing to do with cooking the shopping.
  .filter((r) => r.category.slug !== 'cocktail')
  .map((r) => ({
    id: r.recipe_id,
    title: clean(r.title),
    category: r.category.fr,
    servings: r.servings ?? null,
    minutes: r.duration?.minutes ?? null,
    chef: r.chef || null,
    url: r.url,
    ingredients: r.ingredients.map((i: any) => ({
      text: clean(i.raw || `${i.quantity ?? ''} ${i.ingredient}`),
      id: ingredientOf(i.ingredient),
    })),
    steps: r.steps.map((s: any) => clean(s.text)).filter(Boolean),
  }));

const own = readFileSync(new URL('../data/recettes-maison.txt', import.meta.url), 'utf8')
  .trim()
  .split(/\n\s*\n/)
  .map((block, index) => {
    const [head, ingredients, steps] = block.split('\n');
    const [title, category, servings, minutes] = head.split('|').map((s) => s.trim());
    return {
      id: `MAISON-${index + 1}`,
      title,
      category,
      servings: Number(servings),
      minutes: Number(minutes),
      chef: null,
      url: null,
      ingredients: ingredients.split(';').map((i) => line(i.trim())),
      steps: steps.split(' / ').map((s) => s.trim()),
    };
  });

const missing = own.flatMap((r) => r.ingredients.filter((i) => !i.id).map((i) => `${r.title}: ${i.text}`));
if (missing.length) throw new Error(`Unknown ingredients in our recipes:\n${missing.join('\n')}`);

const recipes = [...own, ...fromMetro];
writeFileSync(new URL('../data/recipes.json', import.meta.url), `[\n${recipes.map((r) => JSON.stringify(r)).join(',\n')}\n]\n`);
console.log(`${own.length} own recipes, ${fromMetro.length} from METRO`);
