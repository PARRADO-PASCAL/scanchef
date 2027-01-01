import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseRecipe, plainText, searchByName, searchOnline, searchUrl } from './online.ts';

// Made-up page in MediaWiki markup: not copied from Wikibooks.
const content = `{{Recette}}
Une entrée en matière.
== Ingrédients ==
[[Fichier:Plat.jpg|thumb|Un [[poulet]]]]
=== Pour la sauce ===
* {{unité|200|g}} de [[Livre de cuisine/Crème|crème]]
* 4 '''cuisses de poulet'''<ref>une note</ref>
== Préparation ==
# Faire dorer le [[poulet]].
# Ajouter la crème.
== Voir aussi ==
* [[Autre recette]]`;
const page = { pageid: 7, title: 'Livre de cuisine/Poulet à la crème', revisions: [{ slots: { main: { content } } }] };

test('reads a recipe page', () => {
  const recipe = parseRecipe(page);
  assert.equal(recipe?.title, 'Poulet à la crème');
  assert.deepEqual(recipe?.ingredients, [
    { text: '200 g de crème', id: 'creme' },
    { text: '4 cuisses de poulet', id: 'poulet' },
  ]);
  assert.deepEqual(recipe?.steps, ['Faire dorer le poulet.', 'Ajouter la crème.']);
  assert.match(recipe?.url ?? '', /Livre_de_cuisine\/Poulet_%C3%A0_la_cr%C3%A8me$/);
});

test('ignores pages that are not full recipes', () => {
  assert.equal(parseRecipe({ pageid: 1, title: 'x', revisions: [{ slots: { main: { content: '== Histoire ==\nTexte' } } }] }), null);
  assert.equal(plainText('{{a|{{b}}}} reste'), 'reste');
});

test('sends only ingredient names, a few at a time', async () => {
  const urls: string[] = [];
  const get = (async (url: string) => {
    urls.push(url);
    return new Response(JSON.stringify({ query: { pages: [page] } }));
  }) as typeof fetch;
  const found = await searchOnline(['sel', 'poulet', 'creme', 'oeuf', 'riz'], get);
  assert.equal(urls.length, 3);
  assert.equal(found.length, 1);
  assert.equal(urls[0], searchUrl('poulet'));
});

test('explains a refusal', async () => {
  const get = (async () => new Response('', { status: 429 })) as typeof fetch;
  await assert.rejects(searchOnline(['poulet'], get), /trop de demandes/);
});

const busy = () =>
  new Response(JSON.stringify({ error: { code: 'cirrussearch-too-busy-error', info: 'Search is currently too busy.' } }));
const noWait = async () => {};

test('asks again when the search is overloaded', async () => {
  let calls = 0;
  const get = (async () =>
    ++calls === 1 ? busy() : new Response(JSON.stringify({ query: { pages: [page] } }))) as typeof fetch;
  assert.equal((await searchOnline(['poulet'], get, noWait)).length, 1);
  assert.equal(calls, 2);
});

test('gives up after six tries', async () => {
  let calls = 0;
  const get = (async () => (calls++, busy())) as typeof fetch;
  await assert.rejects(searchOnline(['poulet'], get, noWait), /surchargée/);
  assert.equal(calls, 6);
});

test('keeps what the other ingredients found', async () => {
  const get = (async (url: string) =>
    url === searchUrl('poulet') ? new Response(JSON.stringify({ query: { pages: [page] } })) : busy()) as typeof fetch;
  assert.equal((await searchOnline(['poulet', 'riz'], get, noWait)).length, 1);
});

test('keeps the word a template wraps', () => {
  assert.equal(plainText('30 g de {{i|beurre}} doux'), '30 g de beurre doux');
  assert.equal(plainText('{{frac|1|2}} litre de lait{{Référence nécessaire|date=2020}}'), '1/2 litre de lait');
});

test('searches by name, without search operators', async () => {
  const urls: string[] = [];
  const get = (async (url: string) => {
    urls.push(url);
    return new Response(JSON.stringify({ query: { pages: [page] } }));
  }) as typeof fetch;
  assert.equal((await searchByName(' gâteau -"', get)).length, 1);
  assert.equal(urls[0], searchUrl('gâteau'));
  assert.deepEqual(await searchByName('"', get), []);
  assert.equal(urls.length, 1);
});
