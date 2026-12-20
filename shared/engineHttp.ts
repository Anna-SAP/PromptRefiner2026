import type { EngineId } from './engines';

/**
 * What the Gemini and OpenAI engines share: a streaming POST over `fetch` and
 * the errors it can end in. Both APIs are called over plain HTTP instead of
 * through their SDKs, so the same few lines run on the server and in the
 * browser-only build, and the page downloads no second and third API client.
 */

/** An engine's API answered with an error: an HTTP error status, or an error event inside the stream. */
export class EngineApiError extends Error {
  readonly engine: EngineId;
  /** The HTTP status, or 0 when the error arrived inside a stream that had opened with 200. */
  readonly status: number;
  /** The API's machine-readable code, lower-cased: "invalid_api_key", "resource_exhausted", "safety". Empty when it gave none. */
  readonly code: string;
  /** The request parameter the API blames, when it names one. */
  readonly param: string;

  constructor(engine: EngineId, status: number, details: { code?: string; message?: string; param?: string }) {
    super(scrubKeys(details.message ?? '') || `The ${engine} API returned an error${status ? ` (HTTP ${status})` : ''}.`);
    this.name = 'EngineApiError';
    this.engine = engine;
    this.status = status;
    this.code = (details.code ?? '').toLowerCase();
    this.param = details.param ?? '';
  }
}

/**
 * Takes anything key-shaped out of an API's error text before it is kept. An
 * API that rejects a key likes to quote it back, in full or with the middle
 * starred out ("Incorrect API key provided: sk-ab****wxyz"), and error text
 * ends up in logs and on screen.
 */
export function scrubKeys(text: string): string {
  return text.replace(/\S*\*{4,}\S*|\b(?:sk-|AIza)[A-Za-z0-9_-]{8,}/g, '[key removed]');
}

/** The request never reached the engine's API, or the connection dropped. */
export class EngineConnectionError extends Error {
  readonly engine: EngineId;

  constructor(engine: EngineId, cause: unknown) {
    super(`Could not reach the ${engine} API.`, { cause });
    this.name = 'EngineConnectionError';
    this.engine = engine;
  }
}

/** True for the error `fetch` and stream readers throw when their AbortSignal fires. */
export function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

/** Where and how to reach one engine. The key is used for this engine's API and nothing else. */
export interface EngineConnection {
  apiKey: string;
  /** Overrides the engine's base URL: a gateway, or a test double. */
  baseUrl?: string;
  /** Stand-in for `fetch`, for tests. */
  fetch?: FetchLike;
}

/**
 * Reads an error body in either shape the two APIs use:
 *
 *   OpenAI, and Gemini as documented:  { "error": { "code": "invalid_api_key", "message": "…", "param": null, "type": "…" } }
 *   Gemini as it answers today:        { "error": { "code": 400, "status": "INVALID_ARGUMENT", "message": "…",
 *                                                    "details": [{ "reason": "API_KEY_INVALID" }] } }
 *
 * Gemini wraps the object in an array when a streamed request fails. The most
 * specific name wins as the code: a detail's reason, then a string code, then
 * the status name, then the error type.
 */
export function parseErrorBody(text: string): { code?: string; message?: string; param?: string } {
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return {};
  }
  const first = Array.isArray(body) ? body[0] : body;
  const error = (first as { error?: unknown } | null)?.error;
  if (typeof error !== 'object' || error === null) return {};
  const { code, status, type, message, param, details } = error as Record<string, unknown>;
  const reason = Array.isArray(details)
    ? details.map((detail) => (detail as { reason?: unknown } | null)?.reason).find((value) => typeof value === 'string')
    : undefined;
  const named = [reason, code, status, type].find((value): value is string => typeof value === 'string' && value !== '');
  return {
    ...(named ? { code: named } : {}),
    ...(typeof message === 'string' ? { message } : {}),
    ...(typeof param === 'string' ? { param } : {}),
  };
}

/**
 * POSTs a JSON body and returns the response once the API has accepted the
 * request. Throws EngineApiError for an error status, EngineConnectionError
 * when the API could not be reached, and the abort error as it is.
 */
export async function postForStream(
  engine: EngineId,
  connection: EngineConnection,
  url: string,
  headers: Record<string, string>,
  body: unknown,
  signal?: AbortSignal,
): Promise<Response> {
  const send = connection.fetch ?? ((input, init) => fetch(input, init));
  let response: Response;
  try {
    response = await send(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream', ...headers },
      body: JSON.stringify(body),
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (isAbortError(error) || signal?.aborted) throw error;
    throw new EngineConnectionError(engine, error);
  }
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new EngineApiError(engine, response.status, parseErrorBody(text));
  }
  return response;
}

/**
 * Yields the `data:` payload of each server-sent event in a response body.
 * Comment lines and events without data are skipped. A connection that drops
 * mid-stream throws EngineConnectionError.
 */
export async function* readEventStream(engine: EngineId, response: Response, signal?: AbortSignal): AsyncGenerator<string> {
  if (!response.body) return;
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    while (true) {
      let chunk: ReadableStreamReadResult<Uint8Array>;
      try {
        chunk = await reader.read();
      } catch (error) {
        if (isAbortError(error) || signal?.aborted) throw error;
        throw new EngineConnectionError(engine, error);
      }
      // Normalized on the whole buffer: a "\r\n" can arrive split across two chunks.
      buffer = (buffer + decoder.decode(chunk.value, { stream: !chunk.done })).replaceAll('\r\n', '\n');
      if (chunk.done) buffer += '\n\n';

      let boundary: number;
      while ((boundary = buffer.indexOf('\n\n')) !== -1) {
        const block = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        const data = block
          .split('\n')
          .filter((line) => line.startsWith('data:'))
          .map((line) => line.slice(5).trimStart())
          .join('\n');
        if (data) yield data;
      }
      if (chunk.done) return;
    }
  } finally {
    reader.cancel().catch(() => {});
  }
}

/** Parses one event payload; null for anything that is not a JSON object (such as the closing "[DONE]"). */
export function parseEvent(data: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(data);
    return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** A base URL without trailing slashes, so a path can be appended. */
export function trimBaseUrl(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, '');
}
