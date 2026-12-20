import Anthropic from '@anthropic-ai/sdk';
import type { Request, Response } from 'express';
import { DEFAULT_ENGINE, ENGINE_INFO, type EngineId } from '../shared/engines';
import { isUserAbort, mapEngineError, missingKeyMessage } from '../shared/errors';
import type { ApiErrorBody, RefineErrorCode, RefineRequest, StreamEvent } from '../shared/protocol';
import { type EngineRunOptions, runRefinement } from '../shared/refine';
import { runGeminiRefinement } from '../shared/refineGemini';
import { runOpenAIRefinement } from '../shared/refineOpenAI';
import { validateRefineRequest } from '../shared/validate';
import { config } from './config';

const HEARTBEAT_MS = 15_000;

// Created on first use so the server still boots, and can explain the problem
// in the UI, when no credentials are configured yet. The SDK reads the key and
// any base URL from the environment itself.
let client: Anthropic | undefined;
function getClient(): Anthropic {
  client ??= new Anthropic();
  return client;
}

function errorBody(code: RefineErrorCode, message: string): ApiErrorBody {
  return { error: { code, message } };
}

/**
 * Runs the request on the one engine it names. There is no second attempt on
 * another engine here or anywhere else: that would spend the other account's
 * money without the user having asked for it.
 */
function runOnEngine(
  engine: EngineId,
  apiKey: string,
  request: RefineRequest,
  options: EngineRunOptions,
  emit: (event: StreamEvent) => void,
): Promise<void> {
  const { baseUrl } = config.engines[engine];
  const connection = { apiKey, ...(baseUrl ? { baseUrl } : {}) };
  switch (engine) {
    case 'anthropic':
      return runRefinement(getClient(), request, { ...options, useFallbacks: config.useFallbacks }, emit);
    case 'gemini':
      return runGeminiRefinement(connection, request, options, emit);
    case 'openai':
      return runOpenAIRefinement(connection, request, options, emit);
  }
}

/** What goes to the log when a request fails: enough to diagnose it, and never a key. */
function logFailure(engine: EngineId, error: unknown): void {
  let text = error instanceof Error ? (error.stack ?? `${error.name}: ${error.message}`) : String(error);
  for (const { apiKey } of Object.values(config.engines)) {
    if (apiKey) text = text.replaceAll(apiKey, '[redacted]');
  }
  console.error(`[refine] ${ENGINE_INFO[engine].label} request failed: ${text}`);
}

/**
 * POST /api/refine — streams the chosen engine's refinement of a draft prompt as SSE.
 *
 * Failures that happen before the first byte (bad input, bad key, rate limit)
 * are returned as a normal JSON error with a matching HTTP status. Once the
 * stream is open, a failure is delivered as an `error` event instead.
 */
export async function handleRefine(req: Request, res: Response): Promise<void> {
  const validation = validateRefineRequest(req.body);
  if (!validation.ok) {
    res.status(400).json(errorBody('invalid_request', validation.message));
    return;
  }
  const request = validation.value;
  const engine = request.engine ?? DEFAULT_ENGINE;
  const { apiKey, model: configuredModel } = config.engines[engine];
  if (apiKey === null) {
    res.status(503).json(errorBody('auth', missingKeyMessage(engine, 'server')));
    return;
  }
  const model = (config.allowModelOverride && request.model) || configuredModel;

  let heartbeat: NodeJS.Timeout | undefined;
  const openEventStream = () => {
    if (res.headersSent) return;
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      // Stops nginx-style proxies from buffering the stream.
      'X-Accel-Buffering': 'no',
    });
    // A model can think for a while before its first visible token; comment
    // lines keep idle-timeout proxies from closing the connection meanwhile.
    heartbeat = setInterval(() => res.write(': keep-alive\n\n'), HEARTBEAT_MS);
  };
  const send = (event: StreamEvent) => {
    openEventStream();
    res.write(`data: ${JSON.stringify(event)}\n\n`);
  };

  // If the browser goes away (Stop button, closed tab), stop paying for tokens.
  const upstream = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) upstream.abort();
  });

  try {
    await runOnEngine(
      engine,
      apiKey,
      request,
      {
        model,
        maxTokens: config.maxTokens,
        effort: request.effort ?? config.defaultEffort,
        signal: upstream.signal,
        onOpen: openEventStream,
      },
      send,
    );
  } catch (error) {
    if (isUserAbort(error) || upstream.signal.aborted || res.destroyed) return;
    logFailure(engine, error);
    const mapped = mapEngineError(engine, error, model, 'server');
    if (res.headersSent) {
      send({ type: 'error', code: mapped.code, message: mapped.message });
    } else {
      res.status(mapped.status).json(errorBody(mapped.code, mapped.message));
    }
  } finally {
    clearInterval(heartbeat);
    if (!res.writableEnded) res.end();
  }
}
