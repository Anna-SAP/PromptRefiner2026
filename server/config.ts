import { DEFAULT_EFFORT, DEFAULT_MAX_TOKENS } from '../shared/defaults';
import { ENGINES, ENGINE_INFO, type EngineId } from '../shared/engines';
import { type EffortLevel, isEffortLevel } from '../shared/protocol';

function positiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export interface EngineConfig {
  /** The engine's API key, or null when its environment variable is not set. Never sent to the browser or logged. */
  apiKey: string | null;
  /** The model used when a request does not name one. */
  model: string;
  /** Set only to send this engine's requests somewhere other than its public API. */
  baseUrl?: string;
}

type Env = Record<string, string | undefined>;

/**
 * Reads one engine's settings. Each engine has its own key variable, and an
 * engine without a key is simply not offered: the others are unaffected, and
 * the server starts either way.
 */
function readEngine(engine: EngineId, env: Env): EngineConfig {
  const info = ENGINE_INFO[engine];
  const apiKey =
    env[info.keyEnv]?.trim() ||
    // The other names the makers' own SDKs read.
    (engine === 'anthropic' ? env.ANTHROPIC_AUTH_TOKEN?.trim() : engine === 'gemini' ? env.GOOGLE_API_KEY?.trim() : '') ||
    null;
  const baseUrl = env[info.baseUrlEnv]?.trim();
  return {
    apiKey,
    model: env[info.modelEnv]?.trim() || info.defaultModel,
    ...(baseUrl ? { baseUrl } : {}),
  };
}

/** Everything the server takes from the environment. A function of `env`, so tests can call it. */
export function readConfig(env: Env) {
  const isProduction = env.NODE_ENV === 'production';
  // Settings use a REFINER_ prefix rather than CLAUDE_: Claude Code exports
  // variables such as CLAUDE_EFFORT into every terminal it opens, and this app
  // must not pick those up by accident.
  const envEffort = env.REFINER_EFFORT?.trim().toLowerCase();
  // "medium" suits an interactive tool: quick enough to watch, and the UI lets
  // the user ask for deeper thinking per request.
  const defaultEffort: EffortLevel = isEffortLevel(envEffort) ? envEffort : DEFAULT_EFFORT;

  return {
    isProduction,
    port: positiveInt(env.PORT, 3000),
    // Loopback by default so a dev machine does not expose a key-backed endpoint
    // to the local network; containers set HOST=0.0.0.0.
    host: env.HOST?.trim() || (isProduction ? '0.0.0.0' : '127.0.0.1'),
    engines: Object.fromEntries(ENGINES.map((engine) => [engine, readEngine(engine, env)])) as Record<EngineId, EngineConfig>,
    // On by default, so the page can try another model without a restart. A
    // server shared with people who should not pick the model sets this to "off".
    allowModelOverride: env.REFINER_ALLOW_MODEL_OVERRIDE?.trim().toLowerCase() !== 'off',
    defaultEffort,
    maxTokens: positiveInt(env.REFINER_MAX_TOKENS, DEFAULT_MAX_TOKENS),
    useFallbacks: env.REFINER_FALLBACKS?.trim().toLowerCase() !== 'off',
  } as const;
}

// Load .env when present. Real environment variables win, and a missing file is
// fine: in production the keys normally come from the host's secret store.
try {
  process.loadEnvFile();
} catch {
  // No .env file.
}

export const config = readConfig(process.env);
