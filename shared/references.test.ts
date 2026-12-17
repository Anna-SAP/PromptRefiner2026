import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CLOSING_REQUEST, buildEarlierSessions, buildSystemBlocks, buildSystemPrompt, buildUserContent } from './prompt';
import { referenceLength, toReference } from './references';

const RAW = `<analysis>
Cut the filler and named the audience.
</analysis>
<refined_prompt>
Write a 600-word post about pour-over coffee for beginners.
</refined_prompt>
<rationale target="claude-fable-5-2">
<change rule="clear-and-direct">Named the audience.</change>
</rationale>`;

describe('toReference', () => {
  it('hands on the draft, the analysis and the refined prompt, without tags or rationale', () => {
    assert.deepEqual(toReference({ originalPrompt: '  blog post about coffee \n', refinedPrompt: RAW }), {
      originalPrompt: 'blog post about coffee',
      analysis: 'Cut the filler and named the audience.',
      refinedPrompt: 'Write a 600-word post about pour-over coffee for beginners.',
    });
  });

  it('reads history saved by the previous app version', () => {
    const legacy = '**Analysis:** Tightened it.\n\n**Refined Prompt:**\n```\nWrite a haiku about rain.\n```';
    assert.deepEqual(toReference({ originalPrompt: 'haiku', refinedPrompt: legacy }), {
      originalPrompt: 'haiku',
      analysis: 'Tightened it.',
      refinedPrompt: 'Write a haiku about rain.',
    });
  });

  it('treats an answer in an unknown layout as the result itself', () => {
    assert.deepEqual(toReference({ originalPrompt: 'x', refinedPrompt: '  Just a prompt.  ' }), {
      originalPrompt: 'x',
      analysis: '',
      refinedPrompt: 'Just a prompt.',
    });
  });

  it('has no result for an empty answer', () => {
    assert.equal(toReference({ originalPrompt: 'x', refinedPrompt: ' \n' }).refinedPrompt, '');
  });

  it('measures a reference by its three parts', () => {
    assert.equal(referenceLength({ originalPrompt: 'ab', analysis: 'c', refinedPrompt: 'def' }), 6);
  });
});

describe('earlier sessions in the request', () => {
  const first = { originalPrompt: 'blog post about coffee', analysis: 'Named the audience.', refinedPrompt: 'Prompt one.' };
  const second = { originalPrompt: '', analysis: '', refinedPrompt: 'Prompt two.' };

  it('numbers the sessions in the order given and leaves out an empty analysis', () => {
    assert.equal(
      buildEarlierSessions([first, second]),
      `<earlier_sessions>
<session number="1">
<earlier_draft>
blog post about coffee
</earlier_draft>
<earlier_analysis>
Named the audience.
</earlier_analysis>
<earlier_refined_prompt>
Prompt one.
</earlier_refined_prompt>
</session>
<session number="2">
<earlier_draft>
(No text was provided. The draft of that session was one or more images.)
</earlier_draft>
<earlier_refined_prompt>
Prompt two.
</earlier_refined_prompt>
</session>
</earlier_sessions>`,
    );
  });

  it('puts the sessions before the images and the new draft, and the request last', () => {
    const content = buildUserContent({
      inputText: 'Make it shorter',
      images: [{ mediaType: 'image/png', data: 'iVBORw0KGgo=' }],
      references: [first],
    });
    assert.deepEqual(
      content.map((block) => block.type),
      ['text', 'image', 'text', 'text'],
    );
    assert.ok(content[0]?.type === 'text' && content[0].text.startsWith('<earlier_sessions>'));
    assert.deepEqual(content[2], { type: 'text', text: '<raw_request>\nMake it shorter\n</raw_request>' });
    assert.deepEqual(content[3], { type: 'text', text: CLOSING_REQUEST });
  });

  it('sends only the draft and the closing request when nothing is referenced', () => {
    const expected = [
      { type: 'text', text: '<raw_request>\nWrite a haiku\n</raw_request>' },
      { type: 'text', text: CLOSING_REQUEST },
    ];
    assert.deepEqual(buildUserContent({ inputText: 'Write a haiku', images: [] }), expected);
    assert.deepEqual(buildUserContent({ inputText: 'Write a haiku', images: [], references: [] }), expected);
  });

  it('ends a long draft with the request, outside the draft and outside the cached system prompt', () => {
    // The draft puts its question first and the long material after it; the
    // app sends it as written, and its own request still comes last.
    const draft = `Which clause breaks the policy?\n\n${'Clause text. '.repeat(2000)}`;
    const content = buildUserContent({ inputText: draft, images: [] });
    const last = content.at(-1);
    assert.ok(last?.type === 'text' && last.text === CLOSING_REQUEST);
    assert.match(CLOSING_REQUEST, /^Based on the material above, /);
    assert.ok(content.some((block) => block.type === 'text' && block.text === `<raw_request>\n${draft.trim()}\n</raw_request>`));
    assert.ok(!CLOSING_REQUEST.includes('<raw_request>\n'), 'the request names the tag without opening one');
    // Nothing in the user turn is marked for caching; the system blocks keep their prefix.
    assert.ok(content.every((block) => !('cache_control' in block)));
    for (const block of buildSystemBlocks('generic')) assert.ok(!block.text.includes(CLOSING_REQUEST));
  });

  it('is explained in the meta-prompt, with the tags the request uses', () => {
    const prompt = buildSystemPrompt('generic');
    for (const tag of ['<earlier_sessions>', '<session>', '<earlier_draft>', '<earlier_analysis>', '<earlier_refined_prompt>']) {
      assert.ok(prompt.includes(tag), tag);
    }
  });
});
