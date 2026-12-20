import { ENGINE_INFO } from './engines';
import { DEFAULT_TARGET } from './defaults';
import { type EngineConnection, EngineApiError, parseEvent, postForStream, readEventStream, trimBaseUrl } from './engineHttp';
import { buildSystemPrompt, buildUserParts } from './prompt';
import type { RefineRequest, StreamEvent } from './protocol';
import type { EngineRunOptions } from './refine';

const ENGINE = ENGINE_INFO.gemini;

/**
 * Codes with which the Gemini API says it blocked a request or its answer
 * (API errors › Generation blocked codes, and Safety settings › When content
 * is blocked). They arrive as an HTTP 400 or as an `error` event in the stream.
 */
export const GEMINI_BLOCKED_CODES: readonly string[] = [
  'safety',
  'recitation',
  'language',
  'prohibited_content',
  'spii',
  'blocklist',
  'jailbreak',
  'content_blocked',
];

/**
 * The request body for Gemini's Interactions API (POST /interactions).
 *
 * - `system_instruction` carries the whole meta-prompt as one string. Gemini 4
 *   caches a repeated prefix by itself, so there are no cache markers to set.
 * - `thinking_level` takes the app's effort as it is: low, medium and high are
 *   levels every current Gemini 4 model and Gemini Helium accept.
 * - `thinking_summaries: "auto"` asks for the readable reasoning the UI shows
 *   while the answer forms. A model that sends none simply shows no reasoning.
 * - `store: false` keeps the draft out of Google's stored interactions; the
 *   app never needs to fetch an interaction again.
 */
export function buildGeminiBody(request: RefineRequest, options: Pick<EngineRunOptions, 'model' | 'maxTokens' | 'effort'>) {
  return {
    model: options.model,
    system_instruction: buildSystemPrompt(request.targetModel ?? DEFAULT_TARGET),
    input: buildUserParts(request).map((part) =>
      part.kind === 'text'
        ? { type: 'text', text: part.text }
        : { type: 'image', data: part.data, mime_type: part.mediaType },
    ),
    stream: true,
    store: false,
    generation_config: {
      thinking_level: options.effort,
      thinking_summaries: 'auto',
      max_output_tokens: Math.min(options.maxTokens, ENGINE.maxOutputTokens ?? options.maxTokens),
    },
  };
}

const count = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? value : 0);

/**
 * The Gemini engine: sends one refinement to Google's Gemini API and reports
 * progress through `emit`, with the same events the Anthropic engine uses.
 *
 * API errors are thrown as EngineApiError for the caller to translate; a
 * blocked request is one of those, with a code from GEMINI_BLOCKED_CODES.
 * Returns without a `done` event if the stream ends early, which callers
 * report as an incomplete response.
 */
export async function runGeminiRefinement(
  connection: EngineConnection,
  request: RefineRequest,
  options: EngineRunOptions,
  emit: (event: StreamEvent) => void,
): Promise<void> {
  const response = await postForStream(
    'gemini',
    connection,
    // The key travels in a header, never in the URL, so it cannot end up in a log of requested addresses.
    `${trimBaseUrl(connection.baseUrl ?? ENGINE.baseUrl)}/interactions?alt=sse`,
    { 'x-goog-api-key': connection.apiKey },
    buildGeminiBody(request, options),
    options.signal,
  );
  options.onOpen?.();

  let model = options.model;
  for await (const data of readEventStream('gemini', response, options.signal)) {
    const event = parseEvent(data);
    if (!event) continue;

    if (event.event_type === 'step.delta') {
      const delta = event.delta as { type?: unknown; text?: unknown; content?: { type?: unknown; text?: unknown } } | undefined;
      if (delta?.type === 'text' && typeof delta.text === 'string') {
        emit({ type: 'text', text: delta.text });
      } else if (delta?.type === 'thought_summary' && delta.content?.type === 'text' && typeof delta.content.text === 'string') {
        emit({ type: 'thinking', text: delta.content.text });
      }
      continue;
    }

    if (event.event_type === 'error') {
      const error = (event.error ?? {}) as { code?: unknown; message?: unknown };
      throw new EngineApiError('gemini', 0, {
        ...(typeof error.code === 'string' ? { code: error.code } : {}),
        ...(typeof error.message === 'string' ? { message: error.message } : {}),
      });
    }

    const interaction = event.interaction as { model?: unknown; status?: unknown; usage?: Record<string, unknown> } | undefined;
    if (event.event_type === 'interaction.created') {
      if (typeof interaction?.model === 'string') model = interaction.model;
      continue;
    }
    if (event.event_type !== 'interaction.completed') continue;

    if (typeof interaction?.model === 'string') model = interaction.model;
    const status = interaction?.status;
    // "incomplete" is how the API reports an answer cut off at the output limit.
    if (status !== 'completed' && status !== 'incomplete') {
      throw new EngineApiError('gemini', 0, {
        code: typeof status === 'string' ? status : 'failed',
        message: `Gemini ended the request with status "${String(status)}".`,
      });
    }
    const usage = interaction?.usage ?? {};
    const cached = count(usage.total_cached_tokens);
    emit({
      type: 'done',
      model,
      truncated: status === 'incomplete',
      usage: {
        inputTokens: Math.max(0, count(usage.total_input_tokens) - cached),
        // Gemini counts thinking apart from the visible answer; the app's figure includes it.
        outputTokens: count(usage.total_output_tokens) + count(usage.total_thought_tokens),
        cacheReadTokens: cached,
        // Caching is implicit: nothing is written at a separate rate.
        cacheWriteTokens: 0,
      },
    });
    return;
  }
}
