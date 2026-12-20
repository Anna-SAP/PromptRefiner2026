import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { clearApiKey, loadApiKey, saveApiKey } from './apiKey';

/** The storage key the app used when Anthropic was the only engine. */
const LEGACY_KEY = 'prompt_refiner_api_key';

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => void values.delete(key),
    setItem: (key, value) => void values.set(key, value),
  };
}

function install(kind: 'localStorage' | 'sessionStorage', value: Storage | undefined) {
  Object.defineProperty(globalThis, kind, { value, configurable: true, writable: true });
}

describe('API keys in the browser-only build', () => {
  beforeEach(() => {
    install('localStorage', memoryStorage());
    install('sessionStorage', memoryStorage());
  });

  it('has no key for any engine at first', () => {
    assert.equal(loadApiKey('anthropic'), null);
    assert.equal(loadApiKey('gemini'), null);
    assert.equal(loadApiKey('openai'), null);
  });

  it('takes a key saved by the single-engine version as the Anthropic key', () => {
    localStorage.setItem(LEGACY_KEY, 'old-remembered-key');
    assert.deepEqual(loadApiKey('anthropic'), { key: 'old-remembered-key', remembered: true });
    assert.equal(loadApiKey('gemini'), null);
    assert.equal(loadApiKey('openai'), null);
    // Reading it changed nothing: it is still where the old version left it.
    assert.equal(localStorage.getItem(LEGACY_KEY), 'old-remembered-key');
  });

  it('takes a session-only key saved by the single-engine version as the Anthropic key', () => {
    sessionStorage.setItem(LEGACY_KEY, 'old-session-key');
    assert.deepEqual(loadApiKey('anthropic'), { key: 'old-session-key', remembered: false });
  });

  it('keeps each engine\'s key in its own place', () => {
    saveApiKey('anthropic', 'a-key', true);
    saveApiKey('gemini', 'g-key', true);
    saveApiKey('openai', 'o-key', false);

    assert.deepEqual(loadApiKey('anthropic'), { key: 'a-key', remembered: true });
    assert.deepEqual(loadApiKey('gemini'), { key: 'g-key', remembered: true });
    assert.deepEqual(loadApiKey('openai'), { key: 'o-key', remembered: false });
    assert.equal(localStorage.length, 2);
    assert.equal(sessionStorage.length, 1);
  });

  it('clears one engine\'s key and leaves the others', () => {
    saveApiKey('anthropic', 'a-key', true);
    saveApiKey('gemini', 'g-key', true);
    saveApiKey('openai', 'o-key', false);

    clearApiKey('gemini');

    assert.equal(loadApiKey('gemini'), null);
    assert.deepEqual(loadApiKey('anthropic'), { key: 'a-key', remembered: true });
    assert.deepEqual(loadApiKey('openai'), { key: 'o-key', remembered: false });
  });

  it('replaces a key without leaving the old one behind', () => {
    saveApiKey('openai', 'first', true);
    saveApiKey('openai', 'second', false);
    assert.deepEqual(loadApiKey('openai'), { key: 'second', remembered: false });
    assert.equal(localStorage.length, 0);
  });

  it('keeps a key for the page\'s lifetime when the browser blocks storage', () => {
    install('localStorage', undefined);
    install('sessionStorage', undefined);
    saveApiKey('gemini', 'g-key', true);
    assert.deepEqual(loadApiKey('gemini'), { key: 'g-key', remembered: false });
    assert.equal(loadApiKey('anthropic'), null);
    clearApiKey('gemini');
    assert.equal(loadApiKey('gemini'), null);
  });
});
