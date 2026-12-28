import Storage from 'expo-sqlite/kv-store';

import { accessToken, isSignedIn } from './googleAuth';
import { createSheets, DATASETS, loadMeta, META_KEY, SHEET_TITLE, type Phone } from './sheetsSync';

const phone: Phone = {
  get: (key) => Storage.getItemSync(key),
  set: (key, value) => Storage.setItemSync(key, value),
};

/** Set by the workflow for a pull request build, so that trying it never touches the main workbook. */
export const SHEET_NAME = process.env.EXPO_PUBLIC_SHEET_TITLE || SHEET_TITLE;

const sheets = createSheets(accessToken, (url, init) => fetch(url, init), phone, SHEET_NAME);
const SYNCED = new Set(DATASETS.map(({ key }) => key));

export type SyncState = { status: 'off' | 'idle' | 'syncing' | 'error'; error?: string; at?: number };

let state: SyncState = { status: 'off' };
let timer: ReturnType<typeof setTimeout> | null = null;
let running: Promise<void> | null = null;
let again = false;
const stateListeners = new Set<(state: SyncState) => void>();
const dataListeners = new Set<(keys: string[]) => void>();

function setState(next: SyncState) {
  state = next;
  stateListeners.forEach((listener) => listener(next));
}

export const syncState = () => state;

export function onSyncState(listener: (state: SyncState) => void) {
  stateListeners.add(listener);
  return () => void stateListeners.delete(listener);
}

/** Called with the keys of the data that came from the sheet, so the screen can reload them. */
export function onSyncedData(listener: (keys: string[]) => void) {
  dataListeners.add(listener);
  return () => void dataListeners.delete(listener);
}

/** To call whenever a synced dataset has just been written to the phone. */
export function markChanged(key: string) {
  if (!SYNCED.has(key)) return;
  const meta = loadMeta(phone);
  meta[key] = Date.now();
  phone.set(META_KEY, JSON.stringify(meta));
  if (!isSignedIn()) return;
  // Several changes in a row (one tap often saves two datasets) go out together.
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void syncNow(), 1500);
}

/** Syncs now. A call made during a sync schedules one more right after it. */
export function syncNow(): Promise<void> {
  if (!isSignedIn()) {
    setState({ status: 'off' });
    return Promise.resolve();
  }
  if (running) {
    again = true;
    return running;
  }
  setState({ status: 'syncing', at: state.at });
  running = (async () => {
    try {
      const { pulled } = await sheets.sync();
      setState({ status: 'idle', at: Date.now() });
      if (pulled.length > 0) dataListeners.forEach((listener) => listener(pulled));
    } catch (error) {
      setState({ status: 'error', error: error instanceof Error ? error.message : String(error), at: state.at });
    } finally {
      running = null;
      if (again) {
        again = false;
        void syncNow();
      }
    }
  })();
  return running;
}
