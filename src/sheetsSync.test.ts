import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createSheets,
  DATASETS,
  fromRows,
  META_KEY,
  META_TAB,
  parseMeta,
  plan,
  SHEET_ID_KEY,
  toRows,
  type Fetcher,
  type Phone,
} from './sheetsSync.ts';

const memory = (): Phone & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, get: (key) => data.get(key) ?? null, set: (key, value) => void data.set(key, value) };
};

/** A tiny Google: one workbook, its tabs, and the three calls the sync makes. */
function fakeGoogle() {
  const tabs = new Map<string, (string | number)[][]>();
  const calls: string[] = [];
  let created = 0;
  const fetcher: Fetcher = async (url, init) => {
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(init.body) : undefined;
    calls.push(`${method} ${url.replace(/\?.*/, '')}`);
    const reply = (value: unknown) => ({ ok: true, status: 200, text: async () => JSON.stringify(value) });
    if (url.startsWith('https://www.googleapis.com/drive')) return reply({ files: created ? [{ id: 'book' }] : [] });
    if (method === 'POST' && url.endsWith('/spreadsheets')) {
      created++;
      for (const sheet of body.sheets) tabs.set(sheet.properties.title, []);
      return reply({ spreadsheetId: 'book' });
    }
    if (url.includes('?fields=sheets.properties.title')) {
      return reply({ sheets: [...tabs.keys()].map((title) => ({ properties: { title } })) });
    }
    if (url.includes('values:batchGet')) {
      const names = [...url.matchAll(/ranges=([^&]+)/g)].map((m) => decodeURIComponent(m[1]).split("'")[1]);
      return reply({ valueRanges: names.map((name) => ({ values: tabs.get(name) ?? [] })) });
    }
    if (url.endsWith('values:batchClear')) {
      for (const range of body.ranges) tabs.set(range.split("'")[1], []);
      return reply({});
    }
    if (url.endsWith('values:batchUpdate')) {
      for (const { range, values } of body.data) tabs.set(range.split("'")[1], values);
      return reply({});
    }
    if (url.endsWith('book:batchUpdate')) {
      for (const { addSheet } of body.requests) tabs.set(addSheet.properties.title, []);
      return reply({});
    }
    return { ok: false, status: 404, text: async () => '{"error":{"message":"not found"}}' };
  };
  return { fetcher, tabs, calls };
}

const purchase = { id: '1', date: '2026-05-01T10:00:00Z', total: 12.5, items: [{ label: 'LAIT' }], ignored: [], discounts: [] };

test('rows keep every element readable and rebuildable', () => {
  const tickets = DATASETS.find((d) => d.key === 'purchases')!;
  const rows = toRows(tickets, [purchase]);
  assert.deepEqual(rows[0], ['id', 'date', 'total', 'produits', 'json']);
  assert.deepEqual(rows[1].slice(0, 4), ['1', '2026-05-01', 12.5, 1]);
  assert.deepEqual(fromRows(rows as string[][]), [purchase]);
  assert.deepEqual(fromRows(undefined), []);
});

test('a cell that is too big is refused instead of cut', () => {
  const tickets = DATASETS.find((d) => d.key === 'purchases')!;
  assert.throws(() => toRows(tickets, [{ ...purchase, items: ['x'.repeat(50000)] }]), /trop gros/);
});

test('the most recent side wins, dataset by dataset', () => {
  assert.deepEqual(plan({ purchases: 5, cooked: 1 }, { purchases: 2, cooked: 9, favourites: 3 }), {
    push: ['purchases'],
    pull: ['favourites', 'cooked'].sort((a, b) => DATASETS.findIndex((d) => d.key === a) - DATASETS.findIndex((d) => d.key === b)),
  });
  assert.deepEqual(plan({}, {}), { push: [], pull: [] });
});

test('first sync creates the workbook and sends what is on the phone', async () => {
  const google = fakeGoogle();
  const phone = memory();
  phone.set('purchases', JSON.stringify([purchase]));
  phone.set('favourites', JSON.stringify(['r1', 'r2']));
  phone.set(META_KEY, JSON.stringify({ purchases: 100, favourites: 200 }));
  const result = await createSheets(async () => 'token', google.fetcher, phone).sync();
  assert.deepEqual(result.pushed.sort(), ['favourites', 'purchases']);
  assert.equal(phone.get(SHEET_ID_KEY), 'book');
  assert.deepEqual(fromRows(google.tabs.get('tickets') as string[][]), [purchase]);
  assert.deepEqual(fromRows(google.tabs.get('favoris') as string[][]), ['r1', 'r2']);
  assert.deepEqual(parseMeta(google.tabs.get(META_TAB) as string[][]), { purchases: 100, favourites: 200 });
});

test('a second phone gets what the first one saved', async () => {
  const google = fakeGoogle();
  const first = memory();
  first.set('cooked', JSON.stringify([{ id: 'c', date: '2026-05-02', recipeId: 'r', times: 2, used: [] }]));
  first.set(META_KEY, JSON.stringify({ cooked: 50 }));
  await createSheets(async () => 'token', google.fetcher, first).sync();

  const second = memory();
  const result = await createSheets(async () => 'token', google.fetcher, second).sync();
  assert.deepEqual(result, { pulled: ['cooked'], pushed: [] });
  assert.deepEqual(JSON.parse(second.get('cooked')!), JSON.parse(first.get('cooked')!));
  assert.deepEqual(loadMetaOf(second), { cooked: 50 });

  // Nothing changed since: nothing is sent or read again.
  google.calls.length = 0;
  assert.deepEqual(await createSheets(async () => 'token', google.fetcher, second).sync(), { pulled: [], pushed: [] });
  assert.ok(!google.calls.some((call) => call.includes('batchUpdate') || call.includes('batchClear')));
});

test('a deletion on the phone reaches the sheet', async () => {
  const google = fakeGoogle();
  const phone = memory();
  phone.set('purchases', JSON.stringify([purchase]));
  phone.set(META_KEY, JSON.stringify({ purchases: 1 }));
  const sheets = createSheets(async () => 'token', google.fetcher, phone);
  await sheets.sync();
  phone.set('purchases', '[]');
  phone.set(META_KEY, JSON.stringify({ purchases: 2 }));
  await sheets.sync();
  assert.deepEqual(fromRows(google.tabs.get('tickets') as string[][]), []);
});

test('a tab deleted by hand is put back', async () => {
  const google = fakeGoogle();
  const phone = memory();
  phone.set('cooked', '[]');
  phone.set(META_KEY, JSON.stringify({ cooked: 1 }));
  const sheets = createSheets(async () => 'token', google.fetcher, phone);
  await sheets.sync();
  google.tabs.delete('cuisine');
  phone.set(META_KEY, JSON.stringify({ cooked: 2 }));
  await sheets.sync();
  assert.ok(google.tabs.has('cuisine'));
});

test('a broken sheet leaves the phone untouched', async () => {
  const google = fakeGoogle();
  const phone = memory();
  phone.set('purchases', JSON.stringify([purchase]));
  phone.set(META_KEY, JSON.stringify({ purchases: 1 }));
  await createSheets(async () => 'token', google.fetcher, phone).sync();

  google.tabs.set('tickets', [['id', 'json'], ['1', '{broken']]);
  google.tabs.set(META_TAB, [['donnees', 'modifie_le'], ['purchases', 9]]);
  await assert.rejects(createSheets(async () => 'token', google.fetcher, phone).sync());
  assert.deepEqual(JSON.parse(phone.get('purchases')!), [purchase]);
});

test('a Google error says what Google said', async () => {
  const phone = memory();
  const fetcher: Fetcher = async () => ({
    ok: false,
    status: 403,
    text: async () => '{"error":{"message":"Sheets API has not been used in project"}}',
  });
  await assert.rejects(createSheets(async () => 'token', fetcher, phone).sync(), /403.*Sheets API has not been used/);
});

test('a trial build ignores the main workbook it remembered and uses its own', async () => {
  const google = fakeGoogle();
  const phone = memory();
  phone.set(SHEET_ID_KEY, 'main-book');
  phone.set('purchases', JSON.stringify([purchase]));
  phone.set(META_KEY, JSON.stringify({ purchases: 1 }));
  const urls: string[] = [];
  const fetcher: Fetcher = (url, init) => (urls.push(decodeURIComponent(url)), google.fetcher(url, init));
  await createSheets(async () => 'token', fetcher, phone, 'ScanChef-PR').sync();
  assert.ok(urls.some((url) => url.includes("name='ScanChef-PR'")));
  assert.ok(!google.calls.some((call) => call.includes('main-book')));
  assert.equal(phone.get(`${SHEET_ID_KEY}:ScanChef-PR`), 'book');
  assert.equal(phone.get(SHEET_ID_KEY), 'main-book');
});

function loadMetaOf(phone: Phone) {
  return JSON.parse(phone.get(META_KEY) ?? '{}');
}
