/**
 * Live recipe search in the French Wikibooks cookbook (CC BY-SA 4.0).
 * Only ingredient names, or the words typed in the search field, leave the phone:
 * never the receipt or its photo.
 */
import { courseOf } from './browse.ts';
import { ingredientOf, STAPLES, displayName } from './ingredients.ts';
import type { Recipe } from './recipes.ts';

const API = 'https://fr.wikibooks.org/w/api.php';
/**
 * Wikimedia answers 403 to a library's default agent (okhttp on Android), and asks for
 * a way to reach the author. https://w.wiki/4wJS
 */
const USER_AGENT = 'ScanChef/1.4 (https://github.com/PARRADO-PASCAL/scanchef)';
/** One request per ingredient, so only a few. */
const MAX_SEARCHES = 3;

type Page = {
  pageid: number;
  title: string;
  revisions?: { slots?: { main?: { content?: string } } }[];
};

export function searchUrl(ingredient: string): string {
  const params = {
    action: 'query',
    format: 'json',
    formatversion: '2',
    generator: 'search',
    gsrsearch: `intitle:"Livre de cuisine" ${displayName(ingredient)}`,
    gsrlimit: '20',
    prop: 'revisions',
    rvprop: 'content',
    rvslots: 'main',
  };
  const query = Object.entries(params)
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');
  return `${API}?${query}`;
}

/** Turns wiki markup into the text a reader would see. */
export function plainText(wiki: string): string {
  let text = wiki
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<ref[^>]*\/>|<ref[\s\S]*?<\/ref>/g, '')
    .replace(/\[\[(?:Fichier|File|Image|Catégorie|Category):(?:\[\[[^\]]*\]\]|[^\]])*\]\]/gi, '')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/\[https?:\S+ ([^\]]*)\]/g, '$1')
    // {{frac|1|2}} reads as 1/2.
    .replace(/\{\{\s*(?:frac|fraction)\s*\|\s*([^{}|]*)\|\s*([^{}|]*)\}\}/gi, '$1/$2')
    // {{unité|200|g}} and the like read as their values.
    .replace(/\{\{\s*(?:unité|unit|nombre|formatnum)\s*[|:]([^{}]*)\}\}/gi, (_, values: string) =>
      values.split('|').join(' ')
    );
  // Other templates, innermost first. A word wrapped in one, such as an ingredient, is its
  // last unnamed value: dropping the whole template would lose it.
  while (/\{\{[^{}]*\}\}/.test(text)) {
    text = text.replace(/\{\{([^{}]*)\}\}/g, (_, body: string) => {
      const values = body.split('|').slice(1).filter((value) => value.trim() && !value.includes('='));
      return values.at(-1)?.trim() ?? '';
    });
  }
  return text
    .replace(/<[^>]+>/g, '')
    .replace(/'{2,}/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Null when the page does not hold both a list of ingredients and a preparation. */
export function parseRecipe({ pageid, title, revisions }: Page): Recipe | null {
  const wiki = revisions?.[0]?.slots?.main?.content;
  if (!wiki) return null;
  const ingredients: string[] = [];
  const steps: string[] = [];
  let part: 'ingredients' | 'steps' | null = null;
  let partLevel = 0;

  for (const raw of wiki.split('\n')) {
    const heading = /^(={2,6})\s*(.*?)\s*\1\s*$/.exec(raw.trim());
    if (heading) {
      const level = heading[1].length;
      const name = plainText(heading[2]).toLowerCase();
      if (/ingr[ée]dient/.test(name)) [part, partLevel] = ['ingredients', level];
      else if (/pr[ée]paration|r[ée]alisation|recette|cuisson/.test(name)) [part, partLevel] = ['steps', level];
      // A deeper heading belongs to the current part, such as "Pour la sauce".
      else if (level <= partLevel) part = null;
      continue;
    }
    const item = /^\s*[*#:;]+/.exec(raw);
    const line = plainText(item ? raw.slice(item[0].length) : raw);
    if (!line) continue;
    if (part === 'ingredients' && item) ingredients.push(line);
    else if (part === 'steps' && !line.startsWith('{|') && !line.startsWith('|')) steps.push(line);
  }
  if (!ingredients.length || !steps.length) return null;

  const name = title.replace(/^.*\//, '');
  const lines = ingredients.map((text) => ({ text, id: ingredientOf(text) }));
  const url = `https://fr.wikibooks.org/wiki/${encodeURI(title.replace(/ /g, '_'))}`;
  return {
    id: `WIKI-${pageid}`,
    title: name,
    category: courseOf({ id: `WIKI-${pageid}`, title: name, category: '', ingredients: lines, url }),
    servings: null,
    minutes: null,
    chef: null,
    url,
    ingredients: lines,
    steps,
  };
}

/** Pauses before asking again when the search engine is overloaded. */
const RETRY_DELAYS = [1000, 2000, 3000, 5000, 8000];

type Answer = { error?: { code?: string; info: string }; query?: { pages?: Page[] } };

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Pages found for one ingredient. An overload comes back as an error in a 200 answer. */
async function searchPages(ingredient: string, get: typeof fetch, wait: typeof pause): Promise<Page[]> {
  for (let attempt = 0; ; attempt++) {
    const response = await get(searchUrl(ingredient), {
      headers: { 'User-Agent': USER_AGENT, 'Api-User-Agent': USER_AGENT },
    });
    if (response.status === 429) throw new Error('Wikibooks reçoit trop de demandes, réessaie dans une minute');
    if (!response.ok) throw new Error(`Wikibooks a répondu ${response.status}`);
    const data = (await response.json()) as Answer;
    if (!data.error) return data.query?.pages ?? [];
    if (data.error.code !== 'cirrussearch-too-busy-error') throw new Error(data.error.info);
    if (attempt === RETRY_DELAYS.length) {
      throw new Error('La recherche Wikibooks est surchargée, réessaie dans une minute');
    }
    await wait(RETRY_DELAYS[attempt]);
  }
}

export async function searchOnline(
  have: Iterable<string>,
  get: typeof fetch = fetch,
  wait: typeof pause = pause
): Promise<Recipe[]> {
  const wanted = [...have].filter((id) => !STAPLES.has(id) && !id.startsWith('?'));
  const found = new Map<string, Recipe>();
  let failure: unknown;
  for (const ingredient of wanted.slice(0, MAX_SEARCHES)) {
    try {
      for (const page of await searchPages(ingredient, get, wait)) {
        const recipe = parseRecipe(page);
        if (recipe) found.set(recipe.id, recipe);
      }
    } catch (error) {
      // What the other ingredients found is still worth showing.
      failure = error;
    }
  }
  if (failure && !found.size) throw failure;
  return [...found.values()];
}

/** Recipes matching the words typed, such as "gâteau". */
export async function searchByName(
  query: string,
  get: typeof fetch = fetch,
  wait: typeof pause = pause
): Promise<Recipe[]> {
  // Punctuation would be read as search operators.
  const words = query.replace(/[^\p{L}\p{N}' -]+/gu, ' ').replace(/(^|\s)-+/g, ' ').trim();
  if (!words) return [];
  return (await searchPages(words, get, wait)).flatMap((page) => parseRecipe(page) ?? []);
}
