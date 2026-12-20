import { ENGINE_INFO, type EngineId } from '../../shared/engines';

/**
 * The app runs in one of two modes, fixed at build time.
 *
 * server — the default. The page talks to the Express server, which holds the
 *          API keys and calls the engines.
 * direct — the browser-only build published to GitHub Pages. There is no
 *          server; the user enters their own API key for each engine they
 *          use, and the page calls that engine's API itself.
 */
export const DIRECT_MODE = import.meta.env.VITE_DIRECT_API === 'true';

const clean = (value: string | undefined) => value?.trim() || undefined;

/** Browser-only build: each engine's model until the user types another. */
export const DIRECT_MODELS: Record<EngineId, string> = {
  anthropic: clean(import.meta.env.VITE_REFINER_MODEL) ?? ENGINE_INFO.anthropic.defaultModel,
  gemini: clean(import.meta.env.VITE_REFINER_GEMINI_MODEL) ?? ENGINE_INFO.gemini.defaultModel,
  openai: clean(import.meta.env.VITE_REFINER_OPENAI_MODEL) ?? ENGINE_INFO.openai.defaultModel,
};

/**
 * Browser-only build: where each engine's API calls go instead of its public
 * API (a gateway, or a test double). vite.config.ts reads the same variables
 * for the page's Content-Security-Policy, so the page can reach exactly these.
 */
export const DIRECT_BASE_URLS: Record<EngineId, string | undefined> = {
  anthropic: clean(import.meta.env.VITE_ANTHROPIC_BASE_URL),
  gemini: clean(import.meta.env.VITE_GEMINI_BASE_URL),
  openai: clean(import.meta.env.VITE_OPENAI_BASE_URL),
};
