import { useCallback, useState } from 'react';
import { ENGINES, type EngineId } from '../../shared/engines';
import { type StoredApiKey, clearApiKey, loadApiKey, saveApiKey } from '../lib/apiKey';

type StoredKeys = Record<EngineId, StoredApiKey | null>;

const loadAll = () => Object.fromEntries(ENGINES.map((engine) => [engine, loadApiKey(engine)])) as StoredKeys;

/** The user's own API keys in the browser-only build, one per engine. See lib/apiKey.ts for where they are kept. */
export function useApiKey() {
  const [stored, setStored] = useState<StoredKeys>(loadAll);

  const save = useCallback((engine: EngineId, key: string, remember: boolean) => {
    saveApiKey(engine, key, remember);
    setStored((current) => ({ ...current, [engine]: { key, remembered: remember } }));
  }, []);

  const clear = useCallback((engine: EngineId) => {
    clearApiKey(engine);
    setStored((current) => ({ ...current, [engine]: null }));
  }, []);

  const hasKey = useCallback((engine: EngineId) => stored[engine] !== null, [stored]);
  const remembered = useCallback((engine: EngineId) => stored[engine]?.remembered ?? false, [stored]);

  return { hasKey, remembered, save, clear };
}
