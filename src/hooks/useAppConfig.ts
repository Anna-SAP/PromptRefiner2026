import { useEffect, useState } from 'react';
import { DEFAULT_EFFORT } from '../../shared/defaults';
import { ENGINES, ENGINE_INFO } from '../../shared/engines';
import type { AppConfig } from '../../shared/protocol';
import { DIRECT_MODE, DIRECT_MODELS } from '../lib/mode';

/**
 * Final in the browser-only build, where every engine can be used once its key
 * is entered. In server mode, shown until the server answers.
 */
const INITIAL: AppConfig = {
  defaultEffort: DEFAULT_EFFORT,
  engines: Object.fromEntries(
    ENGINES.map((engine) => [
      engine,
      { available: true, model: DIRECT_MODE ? DIRECT_MODELS[engine] : ENGINE_INFO[engine].defaultModel },
    ]),
  ) as AppConfig['engines'],
  allowModelOverride: true,
};

export interface LoadedAppConfig extends AppConfig {
  /** False in server mode until the server has said which engines it has. */
  loaded: boolean;
}

/** In server mode, asks the server which engines and models it is configured for, so the UI never guesses. */
export function useAppConfig(): LoadedAppConfig {
  const [config, setConfig] = useState<LoadedAppConfig>({ ...INITIAL, loaded: DIRECT_MODE });

  useEffect(() => {
    if (DIRECT_MODE) return;
    const controller = new AbortController();
    fetch('/api/config', { signal: controller.signal })
      .then((response) => (response.ok ? (response.json() as Promise<AppConfig>) : INITIAL))
      .then((body) => setConfig({ ...body, loaded: true }))
      .catch(() => {
        // Aborted or offline — keep the initial values.
      });
    return () => controller.abort();
  }, []);

  return config;
}
