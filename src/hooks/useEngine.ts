import { useCallback, useState } from 'react';
import { DEFAULT_ENGINE, ENGINES, type EngineId, isEngineId, isModelId } from '../../shared/engines';
import type { AppConfig } from '../../shared/protocol';

const ENGINE_STORAGE_KEY = 'prompt_refiner_engine';
const MODELS_STORAGE_KEY = 'prompt_refiner_engine_models';

type ModelChoices = Partial<Record<EngineId, string>>;

function readStoredEngine(): EngineId | null {
  try {
    const stored = localStorage.getItem(ENGINE_STORAGE_KEY);
    return isEngineId(stored) ? stored : null;
  } catch {
    return null;
  }
}

function readStoredModels(): ModelChoices {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(MODELS_STORAGE_KEY) ?? '{}');
    if (typeof stored !== 'object' || stored === null) return {};
    const choices: ModelChoices = {};
    for (const engine of ENGINES) {
      const model = (stored as Record<string, unknown>)[engine];
      if (isModelId(model)) choices[engine] = model;
    }
    return choices;
  } catch {
    return {};
  }
}

function store(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The choice just won't persist.
  }
}

/**
 * Which engine does the refining, and which of its models.
 *
 * Both choices are the user's and are kept in this browser, so a reload shows
 * the same engine and the same model ID. A model ID is remembered per engine:
 * switching engines brings back that engine's own model, never the previous
 * engine's.
 *
 * Nothing here changes the engine on its own once the user has picked one.
 * Before they have, the app starts on Anthropic, or, on a server where
 * Anthropic has no key, on the first engine that has one.
 */
export function useEngine(config: AppConfig) {
  const [choice, setChoice] = useState<EngineId | null>(readStoredEngine);
  const [models, setModels] = useState<ModelChoices>(readStoredModels);

  const engine =
    choice ??
    (config.engines[DEFAULT_ENGINE].available
      ? DEFAULT_ENGINE
      : (ENGINES.find((candidate) => config.engines[candidate].available) ?? DEFAULT_ENGINE));

  /** The model ID the user typed for an engine, if they may and did. */
  const customModel = (target: EngineId) => (config.allowModelOverride ? models[target] : undefined);

  const setEngine = useCallback((value: EngineId) => {
    setChoice(value);
    store(ENGINE_STORAGE_KEY, value);
  }, []);

  /** Sets an engine's model ID. An empty string, or the default itself, goes back to the default. */
  const setModel = useCallback(
    (target: EngineId, value: string) => {
      const model = value.trim();
      setModels((current) => {
        const next = { ...current };
        if (model && model !== config.engines[target].model && isModelId(model)) next[target] = model;
        else delete next[target];
        store(MODELS_STORAGE_KEY, JSON.stringify(next));
        return next;
      });
    },
    [config.engines],
  );

  return {
    engine,
    setEngine,
    /** The model ID a request to the selected engine uses: what the header shows. */
    model: customModel(engine) ?? config.engines[engine].model,
    /** The selected engine's model ID when it is the user's own; undefined when it is the default. */
    customModel: customModel(engine),
    defaultModel: config.engines[engine].model,
    setModel,
    /** Server build: whether the server has a key for the selected engine. */
    available: config.engines[engine].available,
    /** Whether any engine other than the selected one can be used. */
    hasAlternative: ENGINES.some((candidate) => candidate !== engine && config.engines[candidate].available),
  };
}
