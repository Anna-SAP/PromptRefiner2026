import type Anthropic from '@anthropic-ai/sdk';
import type { EffortLevel, RefineRequest, StreamEvent } from './protocol';
import { DEFAULT_TARGET } from './defaults';
import { buildSystemBlocks, buildUserContent } from './prompt';

const FALLBACK_BETA = 'server-side-fallback-2026-07-01';

/** What every engine needs to know to run one refinement. */
export interface EngineRunOptions {
  /** The engine's own model ID. */
  model: string;
  /** Ceiling on output tokens, thinking included. */
  maxTokens: number;
  effort: EffortLevel;
  signal?: AbortSignal;
  /** Called once, as soon as the API accepts the request and starts streaming. */
  onOpen?: () => void;
}

export interface RefineOptions extends EngineRunOptions {
  /** Let the API re-run a request that a safety classifier declined, on another Claude model. */
  useFallbacks: boolean;
}

/**
 * The Anthropic engine: sends one refinement request to Claude and reports
 * progress through `emit`.
 *
 * This is the single place that talks to the Messages API. The Express server,
 * the browser-only build and the eval all call it, so they always send the
 * same request and interpret the answer the same way. SDK errors are thrown
 * for the caller to translate; a refusal is reported as an `error` event.
 *
 * The Gemini and OpenAI engines are refineGemini.ts and refineOpenAI.ts. They
 * send the same meta-prompt and the same user turn, and report through the
 * same events.
 */
export async function runRefinement(
  client: Anthropic,
  request: RefineRequest,
  options: RefineOptions,
  emit: (event: StreamEvent) => void,
): Promise<void> {
  const stream = client.beta.messages.stream(
    {
      model: options.model,
      max_tokens: options.maxTokens,
      // Thinking is always on for Claude Fable 5.2; "summarized" asks for a
      // readable summary so the UI has something to show while it works.
      thinking: { type: 'adaptive', display: 'summarized' },
      output_config: { effort: options.effort },
      // The system prompt depends only on the target model, so it is cacheable.
      system: buildSystemBlocks(request.targetModel ?? DEFAULT_TARGET),
      messages: [{ role: 'user', content: buildUserContent(request) }],
      ...(options.useFallbacks ? { betas: [FALLBACK_BETA], fallbacks: 'default' as const } : {}),
    },
    { signal: options.signal },
  );

  let opened = false;
  for await (const event of stream) {
    if (!opened) {
      opened = true;
      options.onOpen?.();
    }
    if (event.type !== 'content_block_delta') continue;
    if (event.delta.type === 'text_delta') {
      emit({ type: 'text', text: event.delta.text });
    } else if (event.delta.type === 'thinking_delta') {
      emit({ type: 'thinking', text: event.delta.thinking });
    }
  }

  const message = await stream.finalMessage();
  if (message.stop_reason === 'refusal') {
    // Any text streamed before a refusal is partial and must not be used.
    emit({
      type: 'error',
      code: 'refusal',
      message:
        'Claude declined to refine this request. Rephrase the draft, or remove content that could be read as harmful, and try again.',
    });
    return;
  }
  emit({
    type: 'done',
    model: message.model,
    truncated: message.stop_reason === 'max_tokens',
    usage: {
      inputTokens: message.usage.input_tokens,
      outputTokens: message.usage.output_tokens,
      // The system prompt is the cacheable part. Reporting these lets the UI
      // show whether the cache is being hit, the number to watch for cost.
      cacheReadTokens: message.usage.cache_read_input_tokens ?? 0,
      cacheWriteTokens: message.usage.cache_creation_input_tokens ?? 0,
    },
  });
}
