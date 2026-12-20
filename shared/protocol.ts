/**
 * The wire contract between the browser and the Express server. Both sides
 * import from here, so a change to the protocol is a compile error on whichever
 * side was not updated.
 */

import type { EngineId } from './engines';

export const EFFORT_LEVELS = ['low', 'medium', 'high'] as const;
export type EffortLevel = (typeof EFFORT_LEVELS)[number];

export function isEffortLevel(value: unknown): value is EffortLevel {
  return typeof value === 'string' && (EFFORT_LEVELS as readonly string[]).includes(value);
}

/**
 * The model the refined prompt is written for: the one the user will paste it
 * into. This is separate from the engine and model that do the refining
 * (`engine` and `model` on the request, engines.ts): any engine can refine for
 * any target. `gemini-4` stands for all four Gemini 4 models (Carbon, Neon,
 * Argon, Hydrogen), which share Google's prompting guidance. `gpt-6.3-astra`
 * is OpenAI's model of that API name. `generic` means no particular model, so
 * only Anthropic's cross-model rules apply.
 */
export const TARGET_MODELS = [
  'claude-fable-5-2',
  'claude-opus-5-5',
  'claude-sonnet-5-5',
  'claude-haiku-5-5',
  'gemini-4',
  'gpt-6.3-astra',
  'generic',
] as const;
export type TargetModel = (typeof TARGET_MODELS)[number];

export function isTargetModel(value: unknown): value is TargetModel {
  return typeof value === 'string' && (TARGET_MODELS as readonly string[]).includes(value);
}

/** Image formats the app accepts. All three engines read these four. */
export const SUPPORTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'] as const;
export type ImageMediaType = (typeof SUPPORTED_IMAGE_TYPES)[number];

export function isImageMediaType(value: unknown): value is ImageMediaType {
  return typeof value === 'string' && (SUPPORTED_IMAGE_TYPES as readonly string[]).includes(value);
}

export const LIMITS = {
  /** Longest draft the server accepts, in characters. */
  maxInputChars: 100_000,
  maxImages: 10,
  /** Per-image ceiling. The Claude API enforces it; the other engines allow at least as much. */
  maxImageBytes: 5 * 1024 * 1024,
  /** Keeps a full request comfortably under the API's 32 MB body limit. */
  maxTotalImageBytes: 20 * 1024 * 1024,
  /** The browser downscales anything larger than this on its longest edge. */
  maxImageEdge: 2000,
  /** Most earlier sessions one refinement can build on. */
  maxReferences: 5,
  /** Ceiling on the text of all referenced sessions together, in characters. */
  maxReferenceChars: 100_000,
} as const;

export interface RefineImage {
  mediaType: ImageMediaType;
  /** Raw base64, without the `data:...;base64,` prefix. */
  data: string;
}

/**
 * An earlier refinement the user chose to build on: what they asked for then
 * and what came out. The reasoning summary and the rationale are left out;
 * they explain the earlier edit and add nothing a new edit needs.
 */
export interface RefineReference {
  /** The draft of that session. Empty when it was images only. */
  originalPrompt: string;
  /** The analysis shown with that result. Empty when there was none. */
  analysis: string;
  /** The refined prompt that session produced. */
  refinedPrompt: string;
}

export interface RefineRequest {
  inputText: string;
  images: RefineImage[];
  /** Earlier sessions to build on, oldest first. Absent or empty means a fresh refinement. */
  references?: RefineReference[];
  effort?: EffortLevel;
  /** Absent means DEFAULT_TARGET. */
  targetModel?: TargetModel;
  /**
   * Which company's API does the refining. Absent means DEFAULT_ENGINE. Only
   * this engine is called: a failure is reported, never retried elsewhere.
   */
  engine?: EngineId;
  /**
   * The engine's model ID, when the user typed one. Absent means the engine's
   * configured default. This is not `targetModel`.
   */
  model?: string;
}

export type RefineErrorCode =
  | 'invalid_request'
  | 'auth'
  /** The account behind the key has no credit or quota left. */
  | 'quota'
  | 'permission'
  | 'model_not_found'
  | 'rate_limited'
  | 'overloaded'
  | 'refusal'
  | 'network'
  | 'incomplete'
  | 'server';

/** Token counts for one refinement, as the engine's API reports them. */
export interface Usage {
  /** Input tokens that were neither read from nor written to the prompt cache: billed at the full input rate. */
  inputTokens: number;
  /** Output tokens, thinking included. */
  outputTokens: number;
  /** Input tokens read from the prompt cache: billed at a fraction of the input rate. */
  cacheReadTokens: number;
  /** Input tokens written to the prompt cache on this request. */
  cacheWriteTokens: number;
}

/** Events the server streams back over SSE, one JSON object per `data:` line. */
export type StreamEvent =
  /** A piece of the model's summarized reasoning, shown while the answer forms. Not every engine or model sends any. */
  | { type: 'thinking'; text: string }
  /** A piece of the answer itself. */
  | { type: 'text'; text: string }
  | {
      type: 'done';
      /** The model that actually produced the answer (differs after a fallback). */
      model: string;
      /** True when the answer hit the output-token ceiling and was cut short. */
      truncated: boolean;
      usage: Usage;
    }
  | { type: 'error'; code: RefineErrorCode; message: string };

export interface ApiErrorBody {
  error: { code: RefineErrorCode; message: string };
}

/** What the UI needs to know about one engine. */
export interface EngineStatus {
  /** Server build: the server has a key for this engine. Browser-only build: always true, the key is entered in the page. */
  available: boolean;
  /** The model ID used when the user has not typed another. */
  model: string;
}

/** Returned by GET /api/config so the UI can label itself truthfully. */
export interface AppConfig {
  defaultEffort: EffortLevel;
  engines: Record<EngineId, EngineStatus>;
  /** Whether a request may name its own model ID. A server can turn this off; then only `engines[…].model` is used. */
  allowModelOverride: boolean;
}
