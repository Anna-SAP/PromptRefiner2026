import Anthropic from '@anthropic-ai/sdk';
import { DEFAULT_EFFORT, DEFAULT_MAX_TOKENS } from '../../shared/defaults';
import { DEFAULT_ENGINE, type EngineId } from '../../shared/engines';
import { mapEngineError, missingKeyMessage } from '../../shared/errors';
import type { RefineRequest, StreamEvent } from '../../shared/protocol';
import { type EngineRunOptions, runRefinement } from '../../shared/refine';
import { runGeminiRefinement } from '../../shared/refineGemini';
import { runOpenAIRefinement } from '../../shared/refineOpenAI';
import { validateRefineRequest } from '../../shared/validate';
import { loadApiKey } from './apiKey';
import { DIRECT_BASE_URLS, DIRECT_MODELS } from './mode';
import { RefineError } from './refineError';

/**
 * Runs the request on the one engine it names, with that engine's key. A key
 * is only ever handed to its own engine's API, and a failure is never retried
 * on another engine.
 */
function runOnEngine(
  engine: EngineId,
  apiKey: string,
  request: RefineRequest,
  options: EngineRunOptions,
  emit: (event: StreamEvent) => void,
): Promise<void> {
  const baseUrl = DIRECT_BASE_URLS[engine];
  const connection = { apiKey, ...(baseUrl ? { baseUrl } : {}) };
  switch (engine) {
    case 'anthropic': {
      const client = new Anthropic({
        apiKey,
        baseURL: baseUrl,
        // Safe here because the key belongs to the person using the page and never
        // leaves their browser except to reach the API. This flag exists to stop
        // developers shipping *their own* key to visitors, which this build never does.
        dangerouslyAllowBrowser: true,
      });
      return runRefinement(client, request, { ...options, useFallbacks: true }, emit);
    }
    case 'gemini':
      return runGeminiRefinement(connection, request, options, emit);
    case 'openai':
      return runOpenAIRefinement(connection, request, options, emit);
  }
}

/**
 * Browser-only transport: calls the chosen engine's API straight from the page
 * with the key the user entered for it. Same contract as the server transport
 * in refineClient.ts — resolves after `done`, rejects with a RefineError.
 */
export async function streamRefineDirect(
  request: RefineRequest,
  onEvent: (event: StreamEvent) => void,
  signal: AbortSignal,
): Promise<void> {
  const validation = validateRefineRequest(request);
  if (!validation.ok) throw new RefineError('invalid_request', validation.message);
  const engine = validation.value.engine ?? DEFAULT_ENGINE;
  const stored = loadApiKey(engine);
  if (!stored) throw new RefineError('auth', missingKeyMessage(engine, 'browser'));
  const model = validation.value.model ?? DIRECT_MODELS[engine];

  let finished = false;
  try {
    await runOnEngine(
      engine,
      stored.key,
      validation.value,
      {
        model,
        maxTokens: DEFAULT_MAX_TOKENS,
        effort: validation.value.effort ?? DEFAULT_EFFORT,
        signal,
      },
      (event) => {
        if (event.type === 'error') throw new RefineError(event.code, event.message);
        if (event.type === 'done') finished = true;
        onEvent(event);
      },
    );
  } catch (error) {
    if (error instanceof RefineError || signal.aborted) throw error;
    // The error's own message, not the object: an SDK error carries the request it failed on.
    console.error(error instanceof Error ? `${error.name}: ${error.message}` : error);
    const mapped = mapEngineError(engine, error, model, 'browser');
    throw new RefineError(mapped.code, mapped.message);
  }

  if (!finished) throw new RefineError('incomplete', 'The response ended before it was complete. Try again.');
}
