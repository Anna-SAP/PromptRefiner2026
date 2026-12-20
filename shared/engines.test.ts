import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_MODEL } from './defaults';
import { DEFAULT_ENGINE, ENGINES, ENGINE_INFO, isEngineId, isModelId, keyLooksLike } from './engines';
import { TARGET_MODELS } from './protocol';

describe('engines', () => {
  it('offers Anthropic, Gemini and OpenAI, with Anthropic as the default', () => {
    assert.deepEqual([...ENGINES], ['anthropic', 'gemini', 'openai']);
    assert.equal(DEFAULT_ENGINE, 'anthropic');
  });

  it('keeps the default model of each engine', () => {
    assert.equal(ENGINE_INFO.anthropic.defaultModel, 'claude-fable-5-2');
    assert.equal(DEFAULT_MODEL, 'claude-fable-5-2');
    assert.equal(ENGINE_INFO.gemini.defaultModel, 'gemini-helium');
    assert.equal(ENGINE_INFO.openai.defaultModel, 'gpt-6.3-astra');
  });

  it('gives every engine its own key variable, model variable and API host', () => {
    for (const field of ['keyEnv', 'modelEnv', 'baseUrlEnv', 'keysUrl'] as const) {
      assert.equal(new Set(ENGINES.map((engine) => ENGINE_INFO[engine][field])).size, ENGINES.length, field);
    }
    assert.equal(new Set(ENGINES.map((engine) => new URL(ENGINE_INFO[engine].baseUrl).host)).size, ENGINES.length);
    for (const engine of ENGINES) {
      assert.equal(ENGINE_INFO[engine].id, engine);
      assert.equal(new URL(ENGINE_INFO[engine].baseUrl).protocol, 'https:');
    }
  });

  it('does not suggest that a ChatGPT subscription pays for the OpenAI API', () => {
    assert.match(ENGINE_INFO.openai.billing, /does not include API usage/);
    assert.match(ENGINE_INFO.openai.billing, /Plus/);
  });

  it('keeps engine IDs apart from target models', () => {
    // A target model is not accepted where an engine is expected, and the other way round.
    for (const target of TARGET_MODELS) assert.equal(isEngineId(target), false, target);
    for (const engine of ENGINES) assert.equal((TARGET_MODELS as readonly string[]).includes(engine), false, engine);
  });

  it('accepts model IDs as providers write them and rejects anything else', () => {
    for (const id of ['claude-fable-5-2', 'gemini-helium', 'gpt-6.3-astra', 'models/gemini-4-carbon', 'ft:gpt-6.3:acme:v1', 'a']) {
      assert.equal(isModelId(id), true, id);
    }
    for (const id of ['', ' gpt-6.3-astra', 'gpt 6.3', 'model\nid', '-leading', 'x'.repeat(129), 42, null, undefined]) {
      assert.equal(isModelId(id), false, String(id));
    }
  });

  it('recognises which engine a pasted key belongs to by its prefix', () => {
    assert.equal(keyLooksLike('sk-ant-api03-abc'), 'anthropic');
    assert.equal(keyLooksLike('sk-proj-abc'), 'openai');
    assert.equal(keyLooksLike('AIzaSyAbc'), 'gemini');
    assert.equal(keyLooksLike('something-else'), null);
  });
});
