import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { normalizeHistory } from './historyStore';
import { sessionEngine } from './sessionLabel';

describe('sessionEngine', () => {
  it('names the engine and the model that refined a session', () => {
    assert.equal(sessionEngine({ engine: 'openai', model: 'gpt-6.3-astra' }), 'OpenAI · gpt-6.3-astra');
    assert.equal(sessionEngine({ engine: 'gemini', model: 'gemini-helium' }), 'Gemini · gemini-helium');
    assert.equal(sessionEngine({ engine: 'anthropic', model: 'claude-fable-5-2' }), 'Anthropic · claude-fable-5-2');
  });

  it('labels a session saved before engines could be chosen as Anthropic', () => {
    assert.equal(sessionEngine({ model: 'claude-fable-5-2' }), 'Anthropic · claude-fable-5-2');
  });

  it('says nothing about a session that recorded neither', () => {
    assert.equal(sessionEngine({}), null);
  });

  it('keeps the engine apart from the model: a Gemini model ID does not make the engine Gemini', () => {
    // The engine is what was recorded, whatever the model ID looks like.
    assert.equal(sessionEngine({ engine: 'openai', model: 'gemini-like-name' }), 'OpenAI · gemini-like-name');
  });
});

describe('history saved by earlier versions', () => {
  const base = { id: '1', originalPrompt: 'draft', refinedPrompt: '<refined_prompt>x</refined_prompt>', timestamp: 1 };

  it('keeps entries with and without an engine', () => {
    const items = normalizeHistory([
      { ...base, id: 'gemini-era' },
      { ...base, id: 'single-engine', timestamp: 2, model: 'claude-fable-5-2' },
      { ...base, id: 'multi-engine', timestamp: 3, model: 'gpt-6.3-astra', engine: 'openai' },
    ]);
    assert.deepEqual(
      items.map((item) => [item.id, sessionEngine(item)]),
      [
        ['multi-engine', 'OpenAI · gpt-6.3-astra'],
        ['single-engine', 'Anthropic · claude-fable-5-2'],
        ['gemini-era', null],
      ],
    );
  });

  it('keeps an entry whose engine it does not know, labelled by what can be trusted', () => {
    const [item] = normalizeHistory([{ ...base, model: 'some-model', engine: 'a-future-engine' }]);
    assert.ok(item);
    assert.equal(sessionEngine(item), 'Anthropic · some-model');
  });
});
