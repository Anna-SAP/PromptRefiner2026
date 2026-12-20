/// <reference types="vite/client" />

/**
 * ISO 8601 UTC timestamp of the build, substituted by Vite (vite.config.ts).
 * Null on the dev server; undefined where Vite is not involved, such as tests.
 */
declare const __BUILD_TIME__: string | null | undefined;

interface ImportMetaEnv {
  /**
   * "true" builds the browser-only app (used for GitHub Pages): there is no
   * server, the user supplies their own API key for each engine they use, and
   * the page calls that engine's API directly.
   */
  readonly VITE_DIRECT_API?: string;
  /** Browser-only build: send an engine's API calls here instead of its public API (a gateway, or a test double). */
  readonly VITE_ANTHROPIC_BASE_URL?: string;
  readonly VITE_GEMINI_BASE_URL?: string;
  readonly VITE_OPENAI_BASE_URL?: string;
  /** Browser-only build: an engine's model instead of its default. */
  readonly VITE_REFINER_MODEL?: string;
  readonly VITE_REFINER_GEMINI_MODEL?: string;
  readonly VITE_REFINER_OPENAI_MODEL?: string;
}
