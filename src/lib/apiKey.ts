import type { EngineId } from '../../shared/engines';

/**
 * Where the browser-only build keeps the user's API keys: one per engine.
 *
 * A key lives in this browser and nowhere else: sessionStorage by default
 * (gone when the tab closes), or localStorage when the user ticks "Remember on
 * this device". It is never written into the page's source, the build output,
 * history, or any request other than the ones the page makes to that engine's
 * own API.
 *
 * Each engine has its own slot, saved and cleared by itself. The Anthropic
 * slot is the storage key the app used when Anthropic was the only engine, so
 * a key saved by that version is the Anthropic key now, with nothing to move.
 */
const STORAGE_KEYS: Record<EngineId, string> = {
  anthropic: 'prompt_refiner_api_key',
  gemini: 'prompt_refiner_api_key_gemini',
  openai: 'prompt_refiner_api_key_openai',
};

export interface StoredApiKey {
  key: string;
  /** True when the key is in localStorage and will survive closing the browser. */
  remembered: boolean;
}

// Used when the browser blocks storage (some private modes): a key then lasts
// until the page is reloaded.
const memoryFallback: Partial<Record<EngineId, string>> = {};

/** Looked up on each use: a browser may refuse even to hand the object over. */
function storage(kind: 'localStorage' | 'sessionStorage'): Storage | null {
  try {
    return globalThis[kind] ?? null;
  } catch {
    return null;
  }
}

function read(kind: 'localStorage' | 'sessionStorage', engine: EngineId): string | null {
  try {
    return storage(kind)?.getItem(STORAGE_KEYS[engine]) ?? null;
  } catch {
    return null;
  }
}

function remove(kind: 'localStorage' | 'sessionStorage', engine: EngineId): void {
  try {
    storage(kind)?.removeItem(STORAGE_KEYS[engine]);
  } catch {
    // Storage unavailable — nothing to remove.
  }
}

export function loadApiKey(engine: EngineId): StoredApiKey | null {
  const remembered = read('localStorage', engine);
  if (remembered) return { key: remembered, remembered: true };
  const session = read('sessionStorage', engine) ?? memoryFallback[engine];
  return session ? { key: session, remembered: false } : null;
}

export function saveApiKey(engine: EngineId, key: string, remember: boolean): void {
  clearApiKey(engine);
  try {
    const target = storage(remember ? 'localStorage' : 'sessionStorage');
    if (!target) throw new Error('Storage is unavailable.');
    target.setItem(STORAGE_KEYS[engine], key);
  } catch {
    memoryFallback[engine] = key;
  }
}

/** Forgets one engine's key. The other engines' keys stay. */
export function clearApiKey(engine: EngineId): void {
  delete memoryFallback[engine];
  remove('localStorage', engine);
  remove('sessionStorage', engine);
}
