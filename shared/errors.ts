import Anthropic from '@anthropic-ai/sdk';
import { EngineApiError, EngineConnectionError, isAbortError } from './engineHttp';
import { ENGINE_INFO, type EngineId } from './engines';
import type { RefineErrorCode } from './protocol';
import { GEMINI_BLOCKED_CODES } from './refineGemini';

export interface MappedError {
  status: number;
  code: RefineErrorCode;
  message: string;
}

/**
 * Who will read the message. On the server the fix is in `.env`; in the
 * browser-only build the fix is in the page's API Key dialog.
 */
export type Audience = 'server' | 'browser';

const AUTH_MESSAGE: Record<Audience, string> = {
  server: 'The server could not authenticate with Anthropic. Set ANTHROPIC_API_KEY in .env and restart the server.',
  browser: 'Anthropic rejected this API key. Open “API Key” at the top of the page and check it.',
};

const NO_CREDENTIALS_MESSAGE: Record<Audience, string> = {
  server:
    'No Anthropic credentials are configured on the server. Copy .env.example to .env, set ANTHROPIC_API_KEY, and restart.',
  browser: 'Add your Anthropic API key to start. Open “API Key” at the top of the page.',
};

const NETWORK_MESSAGE: Record<Audience, string> = {
  server: 'Could not reach the Anthropic API. Check the server’s network connection and try again.',
  browser:
    'Could not reach the Anthropic API. Check your connection; an ad blocker or a company proxy may be blocking api.anthropic.com.',
};

/**
 * Translates a failure of the Anthropic engine (an SDK error) into something a
 * person can act on. Ordered from most to least specific, because every
 * status class extends APIError.
 */
export function mapAnthropicError(error: unknown, model: string, audience: Audience): MappedError {
  if (error instanceof Anthropic.AuthenticationError) {
    return { status: 401, code: 'auth', message: AUTH_MESSAGE[audience] };
  }
  if (error instanceof Anthropic.PermissionDeniedError) {
    return {
      status: 403,
      code: 'permission',
      message: `This API key is not allowed to use ${model}. Check the workspace's model access.`,
    };
  }
  if (error instanceof Anthropic.NotFoundError) {
    return {
      status: 404,
      code: 'model_not_found',
      message:
        audience === 'server'
          ? `Model "${model}" was not found. Check REFINER_MODEL in .env.`
          : `Model "${model}" is not available to this API key.`,
    };
  }
  if (error instanceof Anthropic.RateLimitError) {
    return {
      status: 429,
      code: 'rate_limited',
      message: 'Anthropic rate limit reached. Wait a moment and try again.',
    };
  }
  if (error instanceof Anthropic.BadRequestError) {
    // Anthropic reports an empty prepaid balance as a 400.
    if (/credit balance/i.test(error.message)) {
      return { status: 402, code: 'quota', message: quotaMessage('anthropic', audience) };
    }
    // Other 400s describe a problem with this specific request (an unreadable
    // image, a data-retention requirement), so the upstream wording is the useful part.
    return { status: 400, code: 'invalid_request', message: error.message };
  }
  if (error instanceof Anthropic.APIConnectionError) {
    return { status: 502, code: 'network', message: NETWORK_MESSAGE[audience] };
  }
  if (error instanceof Anthropic.APIError) {
    const overloaded = error.status === 529 || error.status === 503;
    return {
      status: 502,
      code: overloaded ? 'overloaded' : 'server',
      message: overloaded
        ? 'Claude is temporarily overloaded. Try again in a few seconds.'
        : 'The Anthropic API returned an unexpected error. Try again shortly.',
    };
  }
  if (error instanceof Anthropic.AnthropicError) {
    // Raised before any request is sent, e.g. when no credentials are configured.
    return { status: 500, code: 'auth', message: NO_CREDENTIALS_MESSAGE[audience] };
  }
  return {
    status: 500,
    code: 'server',
    message: audience === 'server' ? 'Unexpected server error. Check the server log.' : 'Something went wrong. Please try again.',
  };
}

export function isUserAbort(error: unknown): boolean {
  return error instanceof Anthropic.APIUserAbortError || isAbortError(error);
}

function quotaMessage(engine: EngineId, audience: Audience): string {
  const { label, keyEnv } = ENGINE_INFO[engine];
  return audience === 'server'
    ? `The ${label} account behind the server's ${keyEnv} has no credit or quota left. Add credit to that account.`
    : `The ${label} account behind this API key has no credit or quota left. Add credit to that account.`;
}

/**
 * Codes with which Gemini or OpenAI say the account, not the request, is the
 * problem: prepaid credit used up, or a spend or usage limit reached. They
 * arrive with HTTP 402 or 429, where a plain rate limit also lives, so the
 * code is what tells "wait a moment" from "add credit".
 */
const QUOTA_CODES = new Set([
  'payment_required',
  'quota_exceeded',
  'insufficient_quota',
  'credit_balance_exhausted',
  'organization_spend_limit_exceeded',
  'project_spend_limit_exceeded',
  'api_key_spend_limit_exceeded',
  'organization_usage_limit_exceeded',
]);

const RATE_LIMIT_CODES = new Set(['rate_limit_exceeded', 'too_many_requests', 'resource_exhausted', 'slow_down']);
const OVERLOADED_CODES = new Set(['service_unavailable', 'unavailable', 'server_is_overloaded', 'overloaded']);
const AUTH_CODES = new Set(['authentication', 'unauthenticated', 'invalid_api_key', 'api_key_invalid']);

/** Translates a failure of the Gemini or OpenAI engine. Same idea as mapAnthropicError, for the errors engineHttp.ts throws. */
function mapHttpEngineError(engine: EngineId, error: unknown, model: string, audience: Audience): MappedError {
  const { label, keyEnv, modelEnv, baseUrl } = ENGINE_INFO[engine];

  if (error instanceof EngineConnectionError) {
    return {
      status: 502,
      code: 'network',
      message:
        audience === 'server'
          ? `Could not reach the ${label} API. Check the server’s network connection and try again.`
          : `Could not reach the ${label} API. Check your connection; an ad blocker or a company proxy may be blocking ${new URL(baseUrl).host}.`,
    };
  }
  if (!(error instanceof EngineApiError)) {
    return {
      status: 500,
      code: 'server',
      message: audience === 'server' ? 'Unexpected server error. Check the server log.' : 'Something went wrong. Please try again.',
    };
  }

  const { status, code } = error;
  // Gemini answers an invalid key with a 400 whose reason is API_KEY_INVALID.
  if (status === 401 || AUTH_CODES.has(code) || /api key not valid/i.test(error.message)) {
    return {
      status: 401,
      code: 'auth',
      message:
        audience === 'server'
          ? `The server could not authenticate with ${label}. Set ${keyEnv} in .env and restart the server.`
          : `${label} rejected this API key. Open “API Key” at the top of the page and check it.`,
    };
  }
  // Gemini's older error shape reports both a rate limit and a used-up quota as
  // RESOURCE_EXHAUSTED; only the wording tells them apart.
  const saysQuota = status === 429 && /exceeded your current quota|billing|credit/i.test(error.message);
  if (status === 402 || QUOTA_CODES.has(code) || saysQuota) {
    return { status: 402, code: 'quota', message: quotaMessage(engine, audience) };
  }
  if (status === 429 || RATE_LIMIT_CODES.has(code)) {
    return { status: 429, code: 'rate_limited', message: `${label} rate limit reached. Wait a moment and try again.` };
  }
  if (engine === 'gemini' && GEMINI_BLOCKED_CODES.includes(code)) {
    return {
      status: 400,
      code: 'refusal',
      message:
        'Gemini declined to refine this request. Rephrase the draft, or remove content that could be read as harmful, and try again.',
    };
  }
  if (status === 403 || code === 'permission_denied') {
    return {
      status: 403,
      code: 'permission',
      message: `This ${label} API key is not allowed to use ${model}, or its project or region is restricted. ${label} said: ${error.message}`,
    };
  }
  if (status === 404 || code === 'model_not_found' || code === 'not_found') {
    return {
      status: 404,
      code: 'model_not_found',
      message:
        audience === 'server'
          ? `${label} has no model "${model}" for this key. Check ${modelEnv} in .env, or the model ID set in the page.`
          : `${label} has no model "${model}" for this API key. Check the model ID at the top of the page.`,
    };
  }
  if (status === 400 || status === 413 || status === 422) {
    // A problem with this specific request (an unreadable image, a setting the
    // chosen model does not accept), so the upstream wording is the useful part.
    return { status: 400, code: 'invalid_request', message: `${label} did not accept the request: ${error.message}` };
  }
  if (status === 503 || status === 529 || OVERLOADED_CODES.has(code)) {
    return { status: 502, code: 'overloaded', message: `${label} is temporarily overloaded. Try again in a few seconds.` };
  }
  if (status === 0) {
    // The stream had opened, then the API reported a failure of its own.
    return { status: 502, code: 'server', message: `${label} stopped with an error: ${error.message}` };
  }
  return { status: 502, code: 'server', message: `The ${label} API returned an unexpected error. Try again shortly.` };
}

/**
 * Translates a failure of any engine into something a person can act on. It
 * names the engine that failed and says nothing about the others: which engine
 * to use next is the user's decision, and the UI offers it.
 */
export function mapEngineError(engine: EngineId, error: unknown, model: string, audience: Audience): MappedError {
  return engine === 'anthropic' ? mapAnthropicError(error, model, audience) : mapHttpEngineError(engine, error, model, audience);
}

/** The message for an engine that has no key, before any request is made. */
export function missingKeyMessage(engine: EngineId, audience: Audience): string {
  const { label, keyEnv } = ENGINE_INFO[engine];
  return audience === 'server'
    ? `${label} is not set up on this server: ${keyEnv} is missing. Add it to .env and restart, or pick another engine at the top of the page.`
    : `Add your ${label} API key to start. Open “API Key” at the top of the page.`;
}
