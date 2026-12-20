import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readConfig } from './config';

describe('readConfig', () => {
  it('reads each engine\'s own key', () => {
    const { engines } = readConfig({ ANTHROPIC_API_KEY: 'a-key', GEMINI_API_KEY: ' g-key ', OPENAI_API_KEY: 'o-key' });
    assert.equal(engines.anthropic.apiKey, 'a-key');
    assert.equal(engines.gemini.apiKey, 'g-key');
    assert.equal(engines.openai.apiKey, 'o-key');
  });

  it('switches off only the engine whose key is missing', () => {
    const { engines } = readConfig({ OPENAI_API_KEY: 'o-key', GEMINI_API_KEY: '   ' });
    assert.equal(engines.anthropic.apiKey, null);
    assert.equal(engines.gemini.apiKey, null);
    assert.equal(engines.openai.apiKey, 'o-key');
  });

  it('starts with no key at all', () => {
    const { engines } = readConfig({});
    assert.deepEqual(
      Object.values(engines).map((engine) => engine.apiKey),
      [null, null, null],
    );
  });

  it('never uses one engine\'s key for another', () => {
    const { engines } = readConfig({ ANTHROPIC_API_KEY: 'a-key' });
    assert.equal(engines.gemini.apiKey, null);
    assert.equal(engines.openai.apiKey, null);
  });

  it('accepts the other names the makers\' SDKs read', () => {
    const { engines } = readConfig({ ANTHROPIC_AUTH_TOKEN: 'a-token', GOOGLE_API_KEY: 'g-key' });
    assert.equal(engines.anthropic.apiKey, 'a-token');
    assert.equal(engines.gemini.apiKey, 'g-key');
  });

  it('uses each engine\'s default model until its own variable names another', () => {
    assert.deepEqual(
      Object.values(readConfig({}).engines).map((engine) => engine.model),
      ['claude-fable-5-2', 'gemini-helium', 'gpt-6.3-astra'],
    );
    const { engines } = readConfig({ REFINER_MODEL: 'claude-x', REFINER_GEMINI_MODEL: 'gemini-x', REFINER_OPENAI_MODEL: 'gpt-x' });
    assert.deepEqual(
      Object.values(engines).map((engine) => engine.model),
      ['claude-x', 'gemini-x', 'gpt-x'],
    );
  });

  it('reads a base URL per engine', () => {
    const { engines } = readConfig({ GEMINI_BASE_URL: 'https://gateway.example/gemini' });
    assert.equal(engines.gemini.baseUrl, 'https://gateway.example/gemini');
    assert.equal('baseUrl' in engines.openai, false);
  });

  it('lets the page choose the model unless that is turned off', () => {
    assert.equal(readConfig({}).allowModelOverride, true);
    assert.equal(readConfig({ REFINER_ALLOW_MODEL_OVERRIDE: 'OFF' }).allowModelOverride, false);
  });
});
