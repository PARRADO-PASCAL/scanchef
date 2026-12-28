/**
 * Keeps the saved data in a Google Sheets workbook of the user's own Google account.
 *
 * One tab per dataset, one row per element, with the element itself as JSON in the last
 * column so the sheet stays readable and the app can rebuild everything from it. A `meta`
 * tab holds the last change date of each dataset. For each dataset the most recent side
 * wins, the phone or the sheet.
 *
 * This file knows nothing about Expo: the network and the phone's storage are passed in.
 */

export type Dataset = {
  /** The key the data has in the phone's storage. */
  key: string;
  /** The tab of the sheet. */
  tab: string;
  /** Column titles; the JSON column comes last. */
  columns: string[];
  /** What a person reads in the sheet for one element. */
  summary: (element: any) => (string | number)[];
};

const day = (date: unknown) => String(date ?? '').slice(0, 10);

export const DATASETS: Dataset[] = [
  {
    key: 'purchases',
    tab: 'tickets',
    columns: ['id', 'date', 'total', 'produits'],
    summary: (p) => [p.id, day(p.date), p.total ?? '', p.items?.length ?? 0],
  },
  {
    key: 'favourites',
    tab: 'favoris',
    columns: ['recette'],
    summary: (id) => [String(id)],
  },
  {
    key: 'online-favourites',
    tab: 'recettes_web',
    columns: ['id', 'titre'],
    summary: (r) => [r.id, r.title ?? r.name ?? ''],
  },
  {
    key: 'cooked',
    tab: 'cuisine',
    columns: ['id', 'date', 'recette', 'fois'],
    summary: (c) => [c.id, day(c.date), c.recipeId, c.times],
  },
  {
    key: 'pantry',
    tab: 'placards',
    columns: ['ingredient', 'quantite'],
    summary: (line) => [
      line.name,
      [
        ...line.totals.map((t: { amount: number; unit: string }) => `${t.amount} ${t.unit}`),
        ...(line.unknown > 0 ? [`${line.unknown} article(s) sans poids`] : []),
      ].join(' + '),
    ],
  },
  {
    key: 'at-home',
    tab: 'a_la_maison',
    columns: ['ingredient'],
    summary: (need) => [String(need)],
  },
];

export const META_TAB = 'meta';
export const SHEET_TITLE = 'ScanChef';

/** A sheet cell holds at most 50 000 characters. */
const CELL_LIMIT = 49000;

export type Meta = Record<string, number>;

/** The rows to write for a dataset: the header, then one row per element. */
export function toRows(dataset: Dataset, elements: unknown[]): (string | number)[][] {
  return [
    [...dataset.columns, 'json'],
    ...elements.map((element) => {
      const json = JSON.stringify(element);
      if (json.length > CELL_LIMIT) throw new Error(`Un élément de « ${dataset.tab} » est trop gros pour une cellule.`);
      return [...dataset.summary(element), json];
    }),
  ];
}

/** The elements held by the rows read from a tab (header excluded or not). */
export function fromRows(rows: string[][] | undefined): unknown[] {
  const elements: unknown[] = [];
  for (const row of (rows ?? []).slice(1)) {
    const json = row[row.length - 1];
    if (!json) continue;
    elements.push(JSON.parse(json));
  }
  return elements;
}

export function metaRows(meta: Meta): (string | number)[][] {
  return [['donnees', 'modifie_le'], ...Object.entries(meta).map(([key, at]) => [key, at])];
}

export function parseMeta(rows: string[][] | undefined): Meta {
  const meta: Meta = {};
  for (const [key, at] of (rows ?? []).slice(1)) {
    const value = Number(at);
    if (key && Number.isFinite(value)) meta[key] = value;
  }
  return meta;
}

/** What to do with each dataset, given the change dates on the phone and in the sheet. */
export function plan(local: Meta, remote: Meta): { push: string[]; pull: string[] } {
  const push: string[] = [];
  const pull: string[] = [];
  for (const { key } of DATASETS) {
    const here = local[key] ?? 0;
    const there = remote[key] ?? 0;
    if (here > there) push.push(key);
    else if (there > here) pull.push(key);
  }
  return { push, pull };
}

export type Phone = {
  get(key: string): string | null;
  set(key: string, value: string): void;
};

export type Fetcher = (url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }) => Promise<{
  ok: boolean;
  status: number;
  text(): Promise<string>;
}>;

const SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets';
const DRIVE = 'https://www.googleapis.com/drive/v3/files';

export const META_KEY = 'sync-meta';
export const SHEET_ID_KEY = 'sync-sheet-id';

export function loadMeta(phone: Phone): Meta {
  try {
    return JSON.parse(phone.get(META_KEY) ?? '{}') as Meta;
  } catch {
    return {};
  }
}

export class SheetsError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function createSheets(
  token: () => Promise<string>,
  fetcher: Fetcher,
  phone: Phone,
  title = SHEET_TITLE
) {
  // A trial build has its own workbook. Its own key too: an earlier trial build remembered the main one.
  const idKey = title === SHEET_TITLE ? SHEET_ID_KEY : `${SHEET_ID_KEY}:${title}`;

  async function call<T>(url: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
    const response = await fetcher(url, {
      method: init.method ?? 'GET',
      headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
    const text = await response.text();
    if (!response.ok) {
      let reason = text.slice(0, 200);
      try {
        reason = (JSON.parse(text) as { error?: { message?: string } }).error?.message ?? reason;
      } catch {}
      throw new SheetsError(response.status, `Google ${response.status} : ${reason}`);
    }
    return (text ? JSON.parse(text) : {}) as T;
  }

  const tabs = [...DATASETS.map(({ tab }) => tab), META_TAB];
  const range = (tab: string) => `'${tab}'!A:Z`;

  /** The workbook of this account: the one remembered, else the one found in Drive, else a new one. */
  async function workbook(): Promise<string> {
    const known = phone.get(idKey);
    if (known) return known;
    const q = encodeURIComponent(
      `name='${title}' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`
    );
    const found = await call<{ files?: { id: string }[] }>(`${DRIVE}?q=${q}&fields=files(id)&orderBy=createdTime`);
    const id =
      found.files?.[0]?.id ??
      (
        await call<{ spreadsheetId: string }>(SHEETS, {
          method: 'POST',
          body: { properties: { title }, sheets: tabs.map((tab) => ({ properties: { title: tab } })) },
        })
      ).spreadsheetId;
    phone.set(idKey, id);
    return id;
  }

  /** Adds the tabs a person may have deleted. */
  async function ensureTabs(id: string) {
    const info = await call<{ sheets?: { properties: { title: string } }[] }>(
      `${SHEETS}/${id}?fields=sheets.properties.title`
    );
    const have = new Set((info.sheets ?? []).map((sheet) => sheet.properties.title));
    const missing = tabs.filter((tab) => !have.has(tab));
    if (missing.length === 0) return;
    await call(`${SHEETS}/${id}:batchUpdate`, {
      method: 'POST',
      body: { requests: missing.map((title) => ({ addSheet: { properties: { title } } })) },
    });
  }

  async function read(id: string, wanted: string[]): Promise<Record<string, string[][]>> {
    const ranges = wanted.map((tab) => `ranges=${encodeURIComponent(range(tab))}`).join('&');
    const result = await call<{ valueRanges?: { values?: string[][] }[] }>(
      `${SHEETS}/${id}/values:batchGet?${ranges}&valueRenderOption=UNFORMATTED_VALUE`
    );
    return Object.fromEntries(wanted.map((tab, i) => [tab, result.valueRanges?.[i]?.values ?? []]));
  }

  async function write(id: string, tabsToWrite: Record<string, (string | number)[][]>) {
    const names = Object.keys(tabsToWrite);
    await call(`${SHEETS}/${id}/values:batchClear`, { method: 'POST', body: { ranges: names.map(range) } });
    await call(`${SHEETS}/${id}/values:batchUpdate`, {
      method: 'POST',
      body: {
        valueInputOption: 'RAW',
        data: names.map((name) => ({ range: `'${name}'!A1`, values: tabsToWrite[name] })),
      },
    });
  }

  /**
   * Brings the phone and the sheet to the same state.
   * Returns the keys that were replaced on the phone, so the screen can reload them.
   */
  async function sync(retry = true): Promise<{ pulled: string[]; pushed: string[] }> {
    const id = await workbook();
    try {
      await ensureTabs(id);
    } catch (error) {
      // The remembered workbook was deleted or is no longer reachable: look for another one.
      if (retry && error instanceof SheetsError && (error.status === 404 || error.status === 403)) {
        phone.set(idKey, '');
        return sync(false);
      }
      throw error;
    }

    const local = loadMeta(phone);
    const remoteTabs = await read(id, [META_TAB]);
    const remote = parseMeta(remoteTabs[META_TAB]);
    const { push, pull } = plan(local, remote);

    const pulled: string[] = [];
    if (pull.length > 0) {
      const wanted = DATASETS.filter(({ key }) => pull.includes(key));
      const data = await read(id, wanted.map(({ tab }) => tab));
      // Parse everything before touching the phone: a broken sheet must not leave half of it.
      const parsed = wanted.map((dataset) => [dataset.key, fromRows(data[dataset.tab])] as const);
      for (const [key, elements] of parsed) {
        phone.set(key, JSON.stringify(elements));
        pulled.push(key);
      }
    }

    const pushed: string[] = [];
    if (push.length > 0) {
      const out: Record<string, (string | number)[][]> = {};
      const nextRemote = { ...remote };
      for (const dataset of DATASETS.filter(({ key }) => push.includes(key))) {
        const elements = JSON.parse(phone.get(dataset.key) ?? '[]') as unknown[];
        out[dataset.tab] = toRows(dataset, elements);
        nextRemote[dataset.key] = local[dataset.key];
        pushed.push(dataset.key);
      }
      // The meta tab goes in the same request as the data, so they never disagree for long.
      out[META_TAB] = metaRows(nextRemote);
      await write(id, out);
    }

    // Read again: the user may have changed something while the sheet was being read or written.
    if (pulled.length > 0) {
      const now = loadMeta(phone);
      for (const key of pulled) if ((now[key] ?? 0) === (local[key] ?? 0)) now[key] = remote[key];
      phone.set(META_KEY, JSON.stringify(now));
    }
    return { pulled, pushed };
  }

  return { sync };
}
