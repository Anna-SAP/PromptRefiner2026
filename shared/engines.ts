/**
 * The engines that can do the refining: which company's API a request goes to,
 * and which of its models answers.
 *
 * An engine is not a target model. The target model (protocol.ts, rules.ts) is
 * the model the refined prompt is written for and decides which rules the
 * meta-prompt carries. The engine is only who does the rewriting. Any engine
 * can refine for any target.
 *
 * This file is plain data with no SDK imports, so the UI can read it without
 * pulling an API client into the page.
 */

export const ENGINES = ['anthropic', 'gemini', 'openai'] as const;
export type EngineId = (typeof ENGINES)[number];

export function isEngineId(value: unknown): value is EngineId {
  return typeof value === 'string' && (ENGINES as readonly string[]).includes(value);
}

/** The engine a request uses when it does not name one, and the one the UI starts on. */
export const DEFAULT_ENGINE: EngineId = 'anthropic';

export interface EngineInfo {
  id: EngineId;
  /** Name in the engine selector and in messages about the API or the account. */
  label: string;
  /** What the model is called while it works: "Claude is thinking…". */
  assistant: string;
  /**
   * The model used until the user or the server names another.
   *
   * - claude-fable-5-2: this app's default since it moved to Claude.
   * - gemini-helium: Google's "Latest Gemini models" page names it the default
   *   general-purpose model and the one to start with; it is stable, on the
   *   free and paid API tiers, and accepts the thinking levels low, medium and
   *   high (https://ai.google.dev/gemini-api/docs/latest-model, read 2026-12-20).
   * - gpt-6.3-astra: OpenAI's flagship model.
   */
  defaultModel: string;
  /** Server build: the environment variable that holds the key. */
  keyEnv: string;
  /** Server build: the environment variable that overrides the default model. */
  modelEnv: string;
  /** Server build: the environment variable that overrides `baseUrl`. */
  baseUrlEnv: string;
  /** Where the API lives. Requests for this engine go here and nowhere else. */
  baseUrl: string;
  /** Where a person creates an API key. */
  keysUrl: string;
  /** The maker's list of model IDs, for someone choosing another model. */
  modelsUrl: string;
  /** What an API key for this engine looks like, for the key field's placeholder. Empty when the maker documents no shape. */
  keyPlaceholder: string;
  /** Who pays, in a sentence for the key dialog. */
  billing: string;
  /** The API's ceiling on output tokens for the default model; a larger configured limit is lowered to it. */
  maxOutputTokens?: number;
}

export const ENGINE_INFO: Record<EngineId, EngineInfo> = {
  anthropic: {
    id: 'anthropic',
    label: 'Anthropic',
    assistant: 'Claude',
    defaultModel: 'claude-fable-5-2',
    keyEnv: 'ANTHROPIC_API_KEY',
    // Kept from before there were other engines, so existing .env files still work.
    modelEnv: 'REFINER_MODEL',
    baseUrlEnv: 'ANTHROPIC_BASE_URL',
    baseUrl: 'https://api.anthropic.com',
    keysUrl: 'https://console.anthropic.com/settings/keys',
    modelsUrl: 'https://platform.claude.com/docs/en/models/overview',
    keyPlaceholder: 'sk-ant-…',
    billing: 'Usage is billed to your Anthropic account.',
  },
  gemini: {
    id: 'gemini',
    label: 'Gemini',
    assistant: 'Gemini',
    defaultModel: 'gemini-helium',
    keyEnv: 'GEMINI_API_KEY',
    modelEnv: 'REFINER_GEMINI_MODEL',
    baseUrlEnv: 'GEMINI_BASE_URL',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    keysUrl: 'https://aistudio.google.com/apikey',
    modelsUrl: 'https://ai.google.dev/gemini-api/docs/models',
    keyPlaceholder: '',
    billing: 'Usage counts against your own Google AI Studio project: its free-tier quota, or its billing account.',
    maxOutputTokens: 65_536,
  },
  openai: {
    id: 'openai',
    label: 'OpenAI',
    assistant: 'GPT',
    defaultModel: 'gpt-6.3-astra',
    keyEnv: 'OPENAI_API_KEY',
    modelEnv: 'REFINER_OPENAI_MODEL',
    baseUrlEnv: 'OPENAI_BASE_URL',
    baseUrl: 'https://api.openai.com/v1',
    keysUrl: 'https://platform.openai.com/settings/organization/api-keys',
    modelsUrl: 'https://developers.openai.com/api/docs/models',
    keyPlaceholder: 'sk-…',
    // OpenAI bills the API apart from ChatGPT, so a ChatGPT plan is no way to pay for this.
    billing:
      'Usage is billed to your OpenAI API account, which needs its own credits. A ChatGPT subscription such as Plus does not include API usage.',
    maxOutputTokens: 128_000,
  },
};

const MODEL_ID = /^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,127}$/;

/**
 * Whether a string can be sent as a model ID. The three APIs each have their
 * own catalogue, and it changes, so this checks only the shape: no spaces, no
 * control characters, nothing that could be mistaken for part of a request.
 * Whether the model exists is for the API to say.
 */
export function isModelId(value: unknown): value is string {
  return typeof value === 'string' && MODEL_ID.test(value);
}

/**
 * Which engine a pasted key appears to belong to, judging by its prefix, or
 * null when the prefix says nothing. Used only to warn about a key pasted
 * into the wrong engine's dialog; an unusual key is still accepted.
 */
export function keyLooksLike(key: string): EngineId | null {
  if (key.startsWith('sk-ant-')) return 'anthropic';
  if (key.startsWith('sk-')) return 'openai';
  if (key.startsWith('AIza')) return 'gemini';
  return null;
}
