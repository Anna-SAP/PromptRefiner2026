import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { EngineApiError, EngineConnectionError, type FetchLike, parseErrorBody, scrubKeys } from './engineHttp';
import { mapEngineError } from './errors';
import { buildSystemPrompt } from './prompt';
import type { RefineRequest, StreamEvent } from './protocol';
import type { EngineRunOptions } from './refine';
import { buildGeminiBody, runGeminiRefinement } from './refineGemini';
import { buildOpenAIBody, runOpenAIRefinement } from './refineOpenAI';

const KEY = 'test-key-0123456789';
const REQUEST: RefineRequest = {
  inputText: 'Write a haiku',
  images: [{ mediaType: 'image/png', data: 'iVBORw0KGgo=' }],
  references: [],
  targetModel: 'gpt-6.3-astra',
};
const OPTIONS: EngineRunOptions = { model: 'some-model', maxTokens: 64_000, effort: 'medium' };

interface Call {
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
}

/** A stand-in for `fetch` that answers each call with the next response and records what was sent. */
function fakeFetch(...responses: (Response | Error)[]) {
  const calls: Call[] = [];
  const fetch: FetchLike = async (url, init) => {
    calls.push({
      url,
      headers: init.headers as Record<string, string>,
      body: JSON.parse(init.body as string) as Record<string, unknown>,
    });
    const next = responses.shift();
    if (!next) throw new Error('No response left for this call.');
    if (next instanceof Error) throw next;
    return next;
  };
  return { fetch, calls };
}

/** A 200 response whose body is the given events as server-sent events, split into small chunks. */
function sse(events: unknown[], lineEnd = '\n'): Response {
  const text = events.map((event) => `data: ${typeof event === 'string' ? event : JSON.stringify(event)}${lineEnd}${lineEnd}`).join('');
  const bytes = new TextEncoder().encode(text);
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      // 7 bytes at a time: every event, and every "\r\n", gets cut somewhere.
      for (let at = 0; at < bytes.length; at += 7) controller.enqueue(bytes.slice(at, at + 7));
      controller.close();
    },
  });
  return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } });
}

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

async function collect(run: (emit: (event: StreamEvent) => void) => Promise<void>): Promise<StreamEvent[]> {
  const events: StreamEvent[] = [];
  await run((event) => events.push(event));
  return events;
}

const textOf = (events: StreamEvent[], type: 'text' | 'thinking') =>
  events.map((event) => (event.type === type ? event.text : '')).join('');

describe('Gemini engine', () => {
  const completed = (status: string) => ({
    event_type: 'interaction.completed',
    interaction: {
      model: 'gemini-helium',
      status,
      usage: { total_input_tokens: 1000, total_cached_tokens: 400, total_output_tokens: 50, total_thought_tokens: 20 },
    },
  });

  it('builds the request Gemini documents, with effort as thinking_level', () => {
    const body = buildGeminiBody(REQUEST, { model: 'gemini-helium', maxTokens: 64_000, effort: 'high' });
    assert.equal(body.model, 'gemini-helium');
    assert.equal(body.system_instruction, buildSystemPrompt('gpt-6.3-astra'));
    assert.equal(body.stream, true);
    assert.equal(body.store, false);
    assert.deepEqual(body.generation_config, { thinking_level: 'high', thinking_summaries: 'auto', max_output_tokens: 64_000 });
    assert.deepEqual(body.input.at(-1), { type: 'text', text: body.input.at(-1)?.text });
    assert.ok(body.input.some((part) => part.type === 'image' && part.data === 'iVBORw0KGgo=' && part.mime_type === 'image/png'));
  });

  it('lowers the output limit to what the Gemini API allows', () => {
    const body = buildGeminiBody(REQUEST, { model: 'gemini-helium', maxTokens: 200_000, effort: 'low' });
    assert.equal(body.generation_config.max_output_tokens, 65_536);
    assert.equal(body.generation_config.thinking_level, 'low');
  });

  it('sends the key in a header to the Gemini API only, and streams text, thinking and usage', async () => {
    const { fetch, calls } = fakeFetch(
      sse(
        [
          { event_type: 'interaction.created', interaction: { model: 'gemini-helium', status: 'in_progress' } },
          { event_type: 'step.delta', delta: { type: 'thought_summary', content: { type: 'text', text: 'Considering.' } } },
          { event_type: 'step.delta', delta: { type: 'text', text: '<analysis>ok</analysis>' } },
          { event_type: 'step.delta', delta: { type: 'text', text: '<refined_prompt>Haiku.</refined_prompt>' } },
          completed('completed'),
        ],
        '\r\n',
      ),
    );
    let opened = 0;
    const events = await collect((emit) =>
      runGeminiRefinement({ apiKey: KEY, fetch }, REQUEST, { ...OPTIONS, onOpen: () => opened++ }, emit),
    );

    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.url, 'https://generativelanguage.googleapis.com/v1beta/interactions?alt=sse');
    assert.equal(calls[0]?.headers['x-goog-api-key'], KEY);
    assert.equal(calls[0]?.url.includes(KEY), false);
    assert.equal(JSON.stringify(calls[0]?.body).includes(KEY), false);
    assert.equal(opened, 1);
    assert.equal(textOf(events, 'thinking'), 'Considering.');
    assert.equal(textOf(events, 'text'), '<analysis>ok</analysis><refined_prompt>Haiku.</refined_prompt>');
    assert.deepEqual(events.at(-1), {
      type: 'done',
      model: 'gemini-helium',
      truncated: false,
      usage: { inputTokens: 600, outputTokens: 70, cacheReadTokens: 400, cacheWriteTokens: 0 },
    });
  });

  it('reports an answer cut off at the output limit as truncated', async () => {
    const { fetch } = fakeFetch(sse([{ event_type: 'step.delta', delta: { type: 'text', text: 'partial' } }, completed('incomplete')]));
    const events = await collect((emit) => runGeminiRefinement({ apiKey: KEY, fetch }, REQUEST, OPTIONS, emit));
    const done = events.at(-1);
    assert.equal(done?.type === 'done' && done.truncated, true);
  });

  it('works without a thinking stream', async () => {
    const { fetch } = fakeFetch(sse([{ event_type: 'step.delta', delta: { type: 'text', text: 'answer' } }, completed('completed')]));
    const events = await collect((emit) => runGeminiRefinement({ apiKey: KEY, fetch }, REQUEST, OPTIONS, emit));
    assert.equal(textOf(events, 'thinking'), '');
    assert.equal(textOf(events, 'text'), 'answer');
  });

  it('uses the base URL it is given', async () => {
    const { fetch, calls } = fakeFetch(sse([completed('completed')]));
    await collect((emit) => runGeminiRefinement({ apiKey: KEY, baseUrl: 'https://gateway.example/v1beta/', fetch }, REQUEST, OPTIONS, emit));
    assert.equal(calls[0]?.url, 'https://gateway.example/v1beta/interactions?alt=sse');
  });

  it('turns an invalid key into an auth error, in both shapes the API uses', async () => {
    const asItAnswers = [{ error: { code: 400, status: 'INVALID_ARGUMENT', message: 'API key not valid. Please pass a valid API key.', details: [{ reason: 'API_KEY_INVALID' }] } }];
    const asDocumented = { error: { code: 'authentication', message: 'Invalid API key.' } };
    for (const [status, body] of [[400, asItAnswers], [401, asDocumented]] as const) {
      const { fetch, calls } = fakeFetch(json(status, body));
      const error = await runGeminiRefinement({ apiKey: KEY, fetch }, REQUEST, OPTIONS, () => {}).catch((thrown: unknown) => thrown);
      assert.ok(error instanceof EngineApiError);
      assert.equal(calls.length, 1, 'a failed request is not sent again');
      const mapped = mapEngineError('gemini', error, 'gemini-helium', 'browser');
      assert.equal(mapped.code, 'auth');
      assert.match(mapped.message, /Gemini rejected this API key/);
    }
  });

  it('turns a blocked request into a refusal, from an HTTP error or from the stream', async () => {
    const overHttp = fakeFetch(json(400, { error: { code: 'safety', message: 'Blocked.' } }));
    const inStream = fakeFetch(sse([{ event_type: 'error', error: { code: 'prohibited_content', message: 'Blocked.' } }]));
    for (const { fetch } of [overHttp, inStream]) {
      const error = await runGeminiRefinement({ apiKey: KEY, fetch }, REQUEST, OPTIONS, () => {}).catch((thrown: unknown) => thrown);
      assert.equal(mapEngineError('gemini', error, 'gemini-helium', 'server').code, 'refusal');
    }
  });

  it('reports a failed interaction instead of finishing', async () => {
    const { fetch } = fakeFetch(sse([completed('failed')]));
    const events: StreamEvent[] = [];
    const error = await runGeminiRefinement({ apiKey: KEY, fetch }, REQUEST, OPTIONS, (event) => events.push(event)).catch((thrown: unknown) => thrown);
    assert.ok(error instanceof EngineApiError);
    assert.equal(events.some((event) => event.type === 'done'), false);
    assert.equal(mapEngineError('gemini', error, 'gemini-helium', 'server').code, 'server');
  });

  it('ends without "done" when the stream stops early', async () => {
    const { fetch } = fakeFetch(sse([{ event_type: 'step.delta', delta: { type: 'text', text: 'partial' } }]));
    const events = await collect((emit) => runGeminiRefinement({ apiKey: KEY, fetch }, REQUEST, OPTIONS, emit));
    assert.deepEqual(events, [{ type: 'text', text: 'partial' }]);
  });
});

describe('OpenAI engine', () => {
  const completed = {
    type: 'response.completed',
    response: {
      model: 'gpt-6.3-astra-2026-11-04',
      usage: { input_tokens: 1000, input_tokens_details: { cached_tokens: 300, cache_write_tokens: 100 }, output_tokens: 80 },
    },
  };

  it('builds the request OpenAI documents, with effort as reasoning.effort', () => {
    const body = buildOpenAIBody(REQUEST, { model: 'gpt-6.3-astra', maxTokens: 64_000, effort: 'low' });
    assert.equal(body.model, 'gpt-6.3-astra');
    assert.equal(body.instructions, buildSystemPrompt('gpt-6.3-astra'));
    assert.deepEqual(body.reasoning, { effort: 'low', summary: 'auto' });
    assert.equal(body.max_output_tokens, 64_000);
    assert.equal(body.stream, true);
    assert.equal(body.store, false);
    const content = body.input[0]?.content ?? [];
    assert.equal(body.input[0]?.role, 'user');
    assert.ok(content.some((part) => 'image_url' in part && part.image_url === 'data:image/png;base64,iVBORw0KGgo='));
    assert.equal(content.at(-1)?.type, 'input_text');
  });

  it('can leave the reasoning summary out', () => {
    assert.deepEqual(buildOpenAIBody(REQUEST, { ...OPTIONS, effort: 'high' }, false).reasoning, { effort: 'high' });
  });

  it('sends the key as a bearer token to the OpenAI API only, and streams text, thinking and usage', async () => {
    const { fetch, calls } = fakeFetch(
      sse([
        { type: 'response.created', response: {} },
        { type: 'response.reasoning_summary_part.added', summary_index: 0 },
        { type: 'response.reasoning_summary_text.delta', delta: 'First.' },
        { type: 'response.reasoning_summary_part.added', summary_index: 1 },
        { type: 'response.reasoning_summary_text.delta', delta: 'Second.' },
        { type: 'response.output_text.delta', delta: '<analysis>ok</analysis>' },
        { type: 'response.output_text.delta', delta: '<refined_prompt>Haiku.</refined_prompt>' },
        completed,
        '[DONE]',
      ]),
    );
    const events = await collect((emit) => runOpenAIRefinement({ apiKey: KEY, fetch }, REQUEST, OPTIONS, emit));

    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.url, 'https://api.openai.com/v1/responses');
    assert.equal(calls[0]?.headers.Authorization, `Bearer ${KEY}`);
    assert.equal(JSON.stringify(calls[0]?.body).includes(KEY), false);
    assert.equal(textOf(events, 'thinking'), 'First.\n\nSecond.');
    assert.equal(textOf(events, 'text'), '<analysis>ok</analysis><refined_prompt>Haiku.</refined_prompt>');
    assert.deepEqual(events.at(-1), {
      type: 'done',
      model: 'gpt-6.3-astra-2026-11-04',
      truncated: false,
      usage: { inputTokens: 600, outputTokens: 80, cacheReadTokens: 300, cacheWriteTokens: 100 },
    });
  });

  it('asks again without the summary when the organization may not receive one, on the same API', async () => {
    const rejected = json(400, {
      error: { code: 'unsupported_value', param: 'reasoning.summary', message: 'Your organization must be verified to generate reasoning summaries.' },
    });
    const { fetch, calls } = fakeFetch(rejected, sse([{ type: 'response.output_text.delta', delta: 'answer' }, completed]));
    const events = await collect((emit) => runOpenAIRefinement({ apiKey: KEY, fetch }, REQUEST, OPTIONS, emit));

    assert.equal(calls.length, 2);
    assert.equal(calls[1]?.url, calls[0]?.url);
    assert.equal(calls[1]?.headers.Authorization, calls[0]?.headers.Authorization);
    assert.deepEqual(calls[1]?.body.reasoning, { effort: 'medium' });
    assert.equal(calls[1]?.body.model, calls[0]?.body.model);
    assert.equal(textOf(events, 'thinking'), '');
    assert.equal(textOf(events, 'text'), 'answer');
  });

  it('does not ask again after any other error', async () => {
    const cases: [number, unknown, string][] = [
      [401, { error: { code: 'invalid_api_key', message: 'Incorrect API key provided: sk-ab************wxyz.' } }, 'auth'],
      [429, { error: { code: 'insufficient_quota', type: 'insufficient_quota', message: 'You exceeded your current quota.' } }, 'quota'],
      [429, { error: { code: 'rate_limit_exceeded', message: 'Rate limit reached.' } }, 'rate_limited'],
      [404, { error: { code: 'model_not_found', message: 'The model does not exist.' } }, 'model_not_found'],
      [400, { error: { code: 'invalid_value', param: 'reasoning.effort', message: 'Unsupported value.' } }, 'invalid_request'],
      [503, { error: { code: 'server_is_overloaded', message: 'Overloaded.' } }, 'overloaded'],
    ];
    for (const [status, body, expected] of cases) {
      const { fetch, calls } = fakeFetch(json(status, body));
      const error = await runOpenAIRefinement({ apiKey: KEY, fetch }, REQUEST, OPTIONS, () => {}).catch((thrown: unknown) => thrown);
      assert.ok(error instanceof EngineApiError, expected);
      assert.equal(calls.length, 1, expected);
      assert.equal(mapEngineError('openai', error, 'gpt-6.3-astra', 'browser').code, expected);
    }
  });

  it('reports a refusal as a refusal and gives no result', async () => {
    const { fetch } = fakeFetch(sse([{ type: 'response.refusal.delta', delta: 'I cannot' }, completed]));
    const events = await collect((emit) => runOpenAIRefinement({ apiKey: KEY, fetch }, REQUEST, OPTIONS, emit));
    assert.equal(events.length, 1);
    assert.equal(events[0]?.type === 'error' && events[0].code, 'refusal');
  });

  it('reports an answer cut off at the output limit as truncated', async () => {
    const { fetch } = fakeFetch(
      sse([
        { type: 'response.output_text.delta', delta: 'partial' },
        { type: 'response.incomplete', response: { model: 'gpt-6.3-astra', incomplete_details: { reason: 'max_output_tokens' }, usage: {} } },
      ]),
    );
    const events = await collect((emit) => runOpenAIRefinement({ apiKey: KEY, fetch }, REQUEST, OPTIONS, emit));
    const done = events.at(-1);
    assert.equal(done?.type === 'done' && done.truncated, true);
  });

  it('reports a failure inside the stream', async () => {
    const { fetch } = fakeFetch(sse([{ type: 'response.failed', response: { error: { code: 'server_error', message: 'It broke.' } } }]));
    const error = await runOpenAIRefinement({ apiKey: KEY, fetch }, REQUEST, OPTIONS, () => {}).catch((thrown: unknown) => thrown);
    const mapped = mapEngineError('openai', error, 'gpt-6.3-astra', 'server');
    assert.equal(mapped.code, 'server');
    assert.match(mapped.message, /OpenAI stopped with an error: It broke\./);
  });

  it('reports an unreachable API as a network error, naming OpenAI only', async () => {
    const { fetch, calls } = fakeFetch(new TypeError('fetch failed'));
    const error = await runOpenAIRefinement({ apiKey: KEY, fetch }, REQUEST, OPTIONS, () => {}).catch((thrown: unknown) => thrown);
    assert.ok(error instanceof EngineConnectionError);
    assert.equal(calls.length, 1);
    const mapped = mapEngineError('openai', error, 'gpt-6.3-astra', 'browser');
    assert.equal(mapped.code, 'network');
    assert.match(mapped.message, /api\.openai\.com/);
    assert.doesNotMatch(mapped.message, /Anthropic|Gemini/);
  });

  it('lets a cancelled request end as a cancellation', async () => {
    const controller = new AbortController();
    controller.abort();
    const abort = new DOMException('The operation was aborted.', 'AbortError');
    const { fetch } = fakeFetch(abort);
    const error = await runOpenAIRefinement({ apiKey: KEY, fetch }, REQUEST, { ...OPTIONS, signal: controller.signal }, () => {}).catch(
      (thrown: unknown) => thrown,
    );
    assert.equal(error, abort);
  });
});

describe('engine errors', () => {
  it('never keeps a key an API quotes back', () => {
    assert.equal(scrubKeys('Incorrect API key provided: sk-ab************wxyz. Find yours at the dashboard.'), 'Incorrect API key provided: [key removed] Find yours at the dashboard.');
    assert.equal(scrubKeys('Key sk-proj-abcdefgh12345678 is bad'), 'Key [key removed] is bad');
    assert.equal(scrubKeys('Key AIzaSyA1234567890 is bad'), 'Key [key removed] is bad');
    const error = new EngineApiError('openai', 401, { code: 'invalid_api_key', message: 'Incorrect API key provided: sk-proj-abcdefgh12345678.' });
    assert.equal(error.message.includes('abcdefgh'), false);
  });

  it('reads both error shapes', () => {
    assert.deepEqual(parseErrorBody('{"error":{"code":"invalid_api_key","message":"Bad key","param":null,"type":"invalid_request_error"}}'), {
      code: 'invalid_api_key',
      message: 'Bad key',
    });
    assert.deepEqual(parseErrorBody('[{"error":{"code":403,"status":"PERMISSION_DENIED","message":"No."}}]'), {
      code: 'PERMISSION_DENIED',
      message: 'No.',
    });
    assert.deepEqual(parseErrorBody('<html>Bad gateway</html>'), {});
  });

  it('tells an empty balance from a rate limit, for every engine', () => {
    const quota = mapEngineError('gemini', new EngineApiError('gemini', 402, { code: 'payment_required' }), 'gemini-helium', 'browser');
    assert.equal(quota.code, 'quota');
    assert.match(quota.message, /Gemini account behind this API key has no credit or quota left/);

    const olderShape = new EngineApiError('gemini', 429, { code: 'RESOURCE_EXHAUSTED', message: 'You exceeded your current quota, please check your plan and billing details.' });
    assert.equal(mapEngineError('gemini', olderShape, 'gemini-helium', 'server').code, 'quota');

    const rate = new EngineApiError('gemini', 429, { code: 'RESOURCE_EXHAUSTED', message: 'Too many requests per minute.' });
    assert.equal(mapEngineError('gemini', rate, 'gemini-helium', 'server').code, 'rate_limited');

    const server = mapEngineError('openai', new EngineApiError('openai', 429, { code: 'insufficient_quota' }), 'gpt-6.3-astra', 'server');
    assert.match(server.message, /OPENAI_API_KEY/);
  });

  it('names the engine and the model in a missing-model message', () => {
    const mapped = mapEngineError('gemini', new EngineApiError('gemini', 404, { code: 'model_not_found' }), 'gemini-typo', 'browser');
    assert.equal(mapped.code, 'model_not_found');
    assert.match(mapped.message, /Gemini has no model "gemini-typo"/);
  });

  it('passes on what the API said about a request it did not accept', () => {
    const error = new EngineApiError('openai', 400, { code: 'invalid_value', message: 'This model does not support image inputs.' });
    const mapped = mapEngineError('openai', error, 'some-text-model', 'browser');
    assert.equal(mapped.code, 'invalid_request');
    assert.match(mapped.message, /OpenAI did not accept the request: This model does not support image inputs\./);
  });
});
