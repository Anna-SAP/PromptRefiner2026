import { ENGINE_INFO } from './engines';
import { DEFAULT_TARGET } from './defaults';
import { type EngineConnection, EngineApiError, parseEvent, postForStream, readEventStream, trimBaseUrl } from './engineHttp';
import { buildSystemPrompt, buildUserParts } from './prompt';
import type { RefineRequest, StreamEvent } from './protocol';
import type { EngineRunOptions } from './refine';

const ENGINE = ENGINE_INFO.openai;

/**
 * The request body for OpenAI's Responses API (POST /responses).
 *
 * - `instructions` carries the whole meta-prompt as one string. OpenAI caches
 *   a repeated prefix by itself, so there are no cache markers to set.
 * - `reasoning.effort` takes the app's effort as it is: low, medium and high
 *   are values GPT-6.3 Astra accepts.
 * - `reasoning.summary: "auto"` asks for the readable reasoning the UI shows
 *   while the answer forms. OpenAI gives summaries only to verified
 *   organizations, so `withSummary: false` builds the same request without it.
 * - `store: false` keeps the draft out of OpenAI's stored responses; the app
 *   never needs to fetch a response again.
 */
export function buildOpenAIBody(
  request: RefineRequest,
  options: Pick<EngineRunOptions, 'model' | 'maxTokens' | 'effort'>,
  withSummary = true,
) {
  return {
    model: options.model,
    instructions: buildSystemPrompt(request.targetModel ?? DEFAULT_TARGET),
    input: [
      {
        role: 'user',
        content: buildUserParts(request).map((part) =>
          part.kind === 'text'
            ? { type: 'input_text', text: part.text }
            : { type: 'input_image', image_url: `data:${part.mediaType};base64,${part.data}` },
        ),
      },
    ],
    reasoning: { effort: options.effort, ...(withSummary ? { summary: 'auto' } : {}) },
    max_output_tokens: Math.min(options.maxTokens, ENGINE.maxOutputTokens ?? options.maxTokens),
    stream: true,
    store: false,
  };
}

/** True when the API turned the request down only because it asked for a reasoning summary. */
function rejectedSummary(error: unknown): boolean {
  return (
    error instanceof EngineApiError &&
    error.status === 400 &&
    (error.param.includes('summary') || /reasoning summar/i.test(error.message))
  );
}

const count = (value: unknown): number => (typeof value === 'number' && Number.isFinite(value) ? value : 0);

interface OpenAIResponse {
  model?: unknown;
  error?: { code?: unknown; message?: unknown } | null;
  incomplete_details?: { reason?: unknown } | null;
  usage?: {
    input_tokens?: unknown;
    output_tokens?: unknown;
    input_tokens_details?: { cached_tokens?: unknown; cache_write_tokens?: unknown } | null;
  } | null;
}

const REFUSAL_MESSAGE =
  'OpenAI declined to refine this request. Rephrase the draft, or remove content that could be read as harmful, and try again.';

/**
 * The OpenAI engine: sends one refinement to OpenAI's Responses API and
 * reports progress through `emit`, with the same events the Anthropic engine
 * uses.
 *
 * API errors are thrown as EngineApiError for the caller to translate; a
 * refusal is reported as an `error` event. Returns without a `done` event if
 * the stream ends early, which callers report as an incomplete response.
 *
 * If OpenAI rejects the request because the organization may not receive
 * reasoning summaries, the same request is sent once more without the summary:
 * to the same API, with the same key and model. A rejected request generated
 * nothing, so nothing is paid twice; the result then simply has no reasoning
 * to show.
 */
export async function runOpenAIRefinement(
  connection: EngineConnection,
  request: RefineRequest,
  options: EngineRunOptions,
  emit: (event: StreamEvent) => void,
): Promise<void> {
  const url = `${trimBaseUrl(connection.baseUrl ?? ENGINE.baseUrl)}/responses`;
  const headers = { Authorization: `Bearer ${connection.apiKey}` };
  const post = (withSummary: boolean) =>
    postForStream('openai', connection, url, headers, buildOpenAIBody(request, options, withSummary), options.signal);

  let response: Response;
  try {
    response = await post(true);
  } catch (error) {
    if (!rejectedSummary(error)) throw error;
    response = await post(false);
  }
  options.onOpen?.();

  let refused = false;
  for await (const data of readEventStream('openai', response, options.signal)) {
    const event = parseEvent(data);
    if (!event) continue;

    switch (event.type) {
      case 'response.output_text.delta':
        if (typeof event.delta === 'string') emit({ type: 'text', text: event.delta });
        break;
      case 'response.reasoning_summary_text.delta':
        if (typeof event.delta === 'string') emit({ type: 'thinking', text: event.delta });
        break;
      case 'response.reasoning_summary_part.added':
        // A summary comes in parts; keep them apart as paragraphs.
        if (count(event.summary_index) > 0) emit({ type: 'thinking', text: '\n\n' });
        break;
      case 'response.refusal.delta':
        refused = true;
        break;
      case 'error':
        throw new EngineApiError('openai', 0, {
          ...(typeof event.code === 'string' ? { code: event.code } : {}),
          ...(typeof event.message === 'string' ? { message: event.message } : {}),
          ...(typeof event.param === 'string' ? { param: event.param } : {}),
        });
      case 'response.failed': {
        const error = (event.response as OpenAIResponse | undefined)?.error;
        throw new EngineApiError('openai', 0, {
          ...(typeof error?.code === 'string' ? { code: error.code } : {}),
          ...(typeof error?.message === 'string' ? { message: error.message } : {}),
        });
      }
      case 'response.completed':
      case 'response.incomplete': {
        const final = (event.response ?? {}) as OpenAIResponse;
        const reason = event.type === 'response.incomplete' ? final.incomplete_details?.reason : undefined;
        if (refused || reason === 'content_filter') {
          // Any text streamed before a refusal is partial and must not be used.
          emit({ type: 'error', code: 'refusal', message: REFUSAL_MESSAGE });
          return;
        }
        if (event.type === 'response.incomplete' && reason !== 'max_output_tokens') {
          throw new EngineApiError('openai', 0, {
            code: typeof reason === 'string' ? reason : 'incomplete',
            message: `OpenAI ended the response early${typeof reason === 'string' ? ` (${reason})` : ''}.`,
          });
        }
        const cached = count(final.usage?.input_tokens_details?.cached_tokens);
        const written = count(final.usage?.input_tokens_details?.cache_write_tokens);
        emit({
          type: 'done',
          model: typeof final.model === 'string' ? final.model : options.model,
          truncated: event.type === 'response.incomplete',
          usage: {
            // `input_tokens` is the whole input; the cached and cache-written parts are billed at their own rates.
            inputTokens: Math.max(0, count(final.usage?.input_tokens) - cached - written),
            // Reasoning tokens are already part of `output_tokens`.
            outputTokens: count(final.usage?.output_tokens),
            cacheReadTokens: cached,
            cacheWriteTokens: written,
          },
        });
        return;
      }
    }
  }
}
