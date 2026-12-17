import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildSystemBlocks, buildSystemPrompt, buildTargetSection } from './prompt';
import { TARGET_MODELS } from './protocol';
import {
  ALL_RULES,
  ANTHROPIC_RULES_FOR_ASTRA,
  ANTHROPIC_RULES_FOR_GEMINI,
  CROSS_MODEL_GUIDES,
  DOCS_ROOTS,
  FAMILY_PUBLISHER,
  GUIDES,
  type GuideSource,
  REFINER_EDIT_RULE,
  TALK,
  TARGETS,
  type TalkSource,
  findRule,
  isOutsideScope,
  isTalkSource,
  outsideScopeNote,
  rulesForTarget,
  sourceLabel,
  sourceUrl,
  timestampSeconds,
  usesTalk,
} from './rules';

const ids = (target: (typeof TARGET_MODELS)[number]) => rulesForTarget(target).map((rule) => rule.id);
const guideSources = (sources: readonly (typeof ALL_RULES)[number]['sources'][number][]) =>
  sources.filter((source): source is GuideSource => !isTalkSource(source));
const TALK_RULES = ALL_RULES.filter((rule) => rule.id.startsWith('talk-'));
const CLAUDE_TARGETS = TARGET_MODELS.filter((target) => TARGETS[target].family === 'claude');
/** Anthropic rules a target built on another maker's guidance keeps on purpose. */
const BORROWED: Partial<Record<(typeof TARGET_MODELS)[number], readonly string[]>> = {
  'gemini-4': ANTHROPIC_RULES_FOR_GEMINI,
  'gpt-6.3-astra': ANTHROPIC_RULES_FOR_ASTRA,
};

describe('rule catalogue', () => {
  it('has unique ids, none of them the reserved one', () => {
    const all = ALL_RULES.map((rule) => rule.id);
    assert.equal(new Set(all).size, all.length);
    assert.ok(!all.includes(REFINER_EDIT_RULE));
  });

  it('gives every rule a source in its publisher’s documentation or the talk', () => {
    for (const rule of ALL_RULES) {
      assert.ok(rule.sources.length > 0, `${rule.id} has no source`);
      for (const source of rule.sources) {
        const url = sourceUrl(source);
        if (isTalkSource(source)) {
          assert.equal(url, `${TALK.url}&t=${timestampSeconds(source.start)}s`, rule.id);
          assert.ok(source.quotes.length > 0 && source.quotes.every((quote) => quote.trim()), `${rule.id}: empty quote`);
          assert.ok(timestampSeconds(source.start) <= timestampSeconds(source.end), `${rule.id}: start after end`);
          assert.ok(timestampSeconds(source.end) <= TALK.durationSeconds, `${rule.id}: past the end of the talk`);
        } else {
          const roots = DOCS_ROOTS[GUIDES[source.guide].publisher];
          assert.ok(roots.some((root) => url.startsWith(`${root}/`)), `${rule.id}: ${url}`);
          assert.match(url, /#[a-z0-9.-]+$/, `${rule.id}: ${url}`);
          assert.ok(source.section.length > 0);
        }
      }
    }
  });

  it('backs every talk-sourced rule with a passage of the talk, for all models', () => {
    assert.equal(TALK_RULES.length, 4);
    for (const rule of TALK_RULES) {
      assert.ok(rule.sources.some(isTalkSource), `${rule.id} cites no passage of the talk`);
      assert.equal(rule.scope, 'all', rule.id);
    }
  });

  it('labels and links a talk passage by its start time', () => {
    const source: TalkSource = { kind: 'talk', start: '07:00', end: '07:11', quotes: ['x'] };
    assert.equal(sourceUrl(source), `${TALK.url}&t=420s`);
    assert.match(sourceLabel(source), /07:00–07:11$/);
    assert.match(sourceLabel({ ...source, end: '07:00' }), /› 07:00$/);
    assert.throws(() => timestampSeconds('7 min'));
  });

  it('takes a model-specific rule only from that model’s guide', () => {
    const guideOf = {
      'claude-fable-5-2': 'fable-5-2',
      'claude-opus-5-5': 'opus-5-5',
      'claude-sonnet-5-5': 'sonnet-5-5',
      'claude-haiku-5-5': 'haiku-5-5',
    } as const;
    for (const rule of ALL_RULES) {
      const family = rule.scope === 'all' ? 'claude' : TARGETS[rule.scope].family;
      for (const source of guideSources(rule.sources)) {
        // Every rule cites only its own maker's pages.
        assert.equal(GUIDES[source.guide].publisher, FAMILY_PUBLISHER[family], rule.id);
        if (rule.scope === 'all') assert.ok(CROSS_MODEL_GUIDES.includes(source.guide), `${rule.id}: ${source.guide}`);
        else if (family === 'claude') assert.equal(source.guide, guideOf[rule.scope as keyof typeof guideOf], rule.id);
      }
      if (rule.scope !== 'all') assert.ok(!rule.sources.some(isTalkSource), `${rule.id}: talk rules hold for all models`);
    }
  });

  it('uses every rule in at least one target', () => {
    const used = new Set(TARGET_MODELS.flatMap(ids));
    for (const rule of ALL_RULES) assert.ok(used.has(rule.id), `${rule.id} is in no target`);
  });
});

describe('rules per target', () => {
  it('gives each target a different set of rules', () => {
    const sets = TARGET_MODELS.map((target) => ids(target).join(','));
    assert.equal(new Set(sets).size, TARGET_MODELS.length);
  });

  it('keeps each model’s own rules out of the other targets', () => {
    for (const target of TARGET_MODELS) {
      for (const rule of rulesForTarget(target)) {
        if (rule.id === 'fable-exception-in-rule') continue; // applied to every target on purpose
        if (BORROWED[target]?.includes(rule.id)) continue;
        assert.ok(!isOutsideScope(rule, target), `${rule.id} is listed for ${target}`);
      }
    }
  });

  it('builds the Gemini 4 target from Google’s pages, borrowing only the listed Anthropic rules', () => {
    const list = ids('gemini-4');
    const anthropic = rulesForTarget('gemini-4').filter((rule) =>
      guideSources(rule.sources).some((source) => GUIDES[source.guide].publisher === 'Anthropic'),
    );
    assert.deepEqual(anthropic.map((rule) => rule.id).sort(), ['fable-exception-in-rule', ...ANTHROPIC_RULES_FOR_GEMINI].sort());
    for (const rule of anthropic) assert.ok(isOutsideScope(rule, 'gemini-4'), rule.id);
    // Neither the talk nor a Claude model's own guide speaks for Gemini.
    assert.ok(!usesTalk('gemini-4'));
    for (const rule of rulesForTarget('gemini-4')) {
      assert.ok(rule.scope === 'gemini-4' || rule.scope === 'all' || rule.id === 'fable-exception-in-rule', rule.id);
    }
    // Every generic rule Google covers is replaced, not kept beside its Gemini version.
    for (const id of ['bp-finish-task', 'bp-clear-direct', 'bp-xml-structure', 'bp-long-context', 'bp-examples', 'bp-role', 'bp-calm-wording', 'bp-positive-format', ...TALK_RULES.map((rule) => rule.id)]) {
      assert.ok(!list.includes(id), `${id} is listed for gemini-4`);
    }
    assert.equal(TARGETS['gemini-4'].family, 'gemini');
  });

  it('builds the GPT-6.3 Astra target from OpenAI’s guide, borrowing only the listed Anthropic rules', () => {
    const rules = rulesForTarget('gpt-6.3-astra');
    const anthropic = rules.filter((rule) =>
      guideSources(rule.sources).some((source) => GUIDES[source.guide].publisher === 'Anthropic'),
    );
    assert.deepEqual(anthropic.map((rule) => rule.id).sort(), ['fable-exception-in-rule', ...ANTHROPIC_RULES_FOR_ASTRA].sort());
    for (const rule of anthropic) assert.ok(isOutsideScope(rule, 'gpt-6.3-astra'), rule.id);
    // Every other rule cites OpenAI's guide to this model, and nothing else,
    // except the long-material rule: that guide does not cover the point, so
    // it cites OpenAI's other prompting pages and its note says so.
    const OTHER_OPENAI_PAGES = ['astra-long-context'];
    for (const rule of rules.filter((rule) => !anthropic.includes(rule))) {
      assert.equal(rule.scope, 'gpt-6.3-astra', rule.id);
      assert.ok(rule.id.startsWith('astra-'), rule.id);
      if (OTHER_OPENAI_PAGES.includes(rule.id)) {
        for (const source of guideSources(rule.sources)) {
          assert.ok(['openai-prompt-engineering', 'gpt-4-1-prompting'].includes(source.guide), `${rule.id}: ${source.guide}`);
        }
        assert.match(rule.note ?? '', /guide to GPT-6\.3 Astra does not speak to long context/);
        continue;
      }
      for (const source of guideSources(rule.sources)) assert.equal(source.guide, 'gpt-6-3-astra', rule.id);
      assert.match(sourceUrl(rule.sources[0]!), /^https:\/\/developers\.openai\.com\/api\/docs\/guides\/latest-model\?model=gpt-6\.3-astra#gpt-6\.3-astra-/);
    }
    // Neither the talk nor a Claude model's own guide, nor Google's pages, speak for GPT-6.3 Astra.
    assert.ok(!usesTalk('gpt-6.3-astra'));
    assert.ok(!rules.some((rule) => rule.id.startsWith('gemini-')));
    assert.equal(TARGETS['gpt-6.3-astra'].family, 'gpt');
    assert.deepEqual(TARGETS['gpt-6.3-astra'].guides, [
      'gpt-6-3-astra',
      'openai-prompt-engineering',
      'gpt-4-1-prompting',
      'best-practices',
    ]);
  });

  it('gives each target one long-material rule, in its maker’s placement, clear of the cache rules', () => {
    const LONG_CONTEXT = ['bp-long-context', 'gemini-long-context', 'astra-long-context'];
    const expected = (target: (typeof TARGET_MODELS)[number]) =>
      TARGETS[target].family === 'gemini' ? 'gemini-long-context' : TARGETS[target].family === 'gpt' ? 'astra-long-context' : 'bp-long-context';
    for (const target of TARGET_MODELS) {
      assert.deepEqual(ids(target).filter((id) => LONG_CONTEXT.includes(id)), [expected(target)], target);
    }
    for (const id of LONG_CONTEXT) {
      const text = findRule(id)?.instruction ?? '';
      // Short prompts keep their order, and nothing is made up to fill the slot.
      assert.match(text, /a prompt with a short snippet keeps its order/, id);
      assert.match(text, /do not make one up/, id);
      // Reordering never breaks a cached prefix, and the trade-off is explained.
      assert.match(text, /material that changes with each request never moves above it/, id);
      assert.match(text, /say in the analysis/, id);
    }
    // Claude and Gemini: role, constraints and format on top, material, the task last after a line back to the material.
    const claude = findRule('bp-long-context')?.instruction ?? '';
    assert.match(claude, /At the top, only the role and what holds for the whole task: hard constraints and the output format/);
    assert.match(claude, /Last, the specific request, opened with a short line that points back to the material/);
    assert.doesNotMatch(claude, /put that material at the top/);
    const gemini = findRule('gemini-long-context')?.instruction ?? '';
    assert.match(gemini, /put that task or question at the very end/);
    assert.match(gemini, /Based on the information above/);
    // OpenAI: the key instructions before and after the material; above it when given once.
    const openai = findRule('astra-long-context')?.instruction ?? '';
    assert.match(openai, /once before the material and once again after it/);
    assert.match(openai, /If the instructions appear only once, that copy goes above the material, not below it/);
  });

  it('cites every subsection of OpenAI’s prompting section for GPT-6.3 Astra', () => {
    const sections = new Set(
      rulesForTarget('gpt-6.3-astra').flatMap((rule) =>
        guideSources(rule.sources).filter((source) => source.guide === 'gpt-6-3-astra').map((source) => source.section),
      ),
    );
    for (const section of [
      'Prompting best practices',
      'Independent judgment',
      'Task completion',
      'Progress updates',
      'Writing for others',
      'Code-driven animation',
      'Migrating from GPT-6.2 Astra',
    ]) {
      assert.ok(sections.has(section), section);
    }
  });

  it('says why a rule written for another model or maker applies', () => {
    const exception = findRule('fable-exception-in-rule');
    const reason = findRule('bp-give-reason');
    const gemini = findRule('gemini-static-first');
    assert.ok(exception && reason && gemini);
    assert.match(outsideScopeNote(exception, 'gemini-4') ?? '', /every target as its own rule/);
    assert.match(outsideScopeNote(reason, 'gemini-4') ?? '', /Claude models, not for Gemini 4/);
    assert.match(outsideScopeNote(reason, 'gemini-4') ?? '', /Google's Gemini pages do not cover the point/);
    assert.match(outsideScopeNote(reason, 'gpt-6.3-astra') ?? '', /Claude models, not for GPT-6\.3 Astra/);
    assert.match(outsideScopeNote(reason, 'gpt-6.3-astra') ?? '', /OpenAI's guide to this model does not cover the point/);
    assert.match(outsideScopeNote(exception, 'gpt-6.3-astra') ?? '', /every target as its own rule/);
    assert.equal(outsideScopeNote(reason, 'generic'), null);
    assert.equal(outsideScopeNote(gemini, 'gemini-4'), null);
    assert.equal(outsideScopeNote(findRule('astra-finish-task')!, 'gpt-6.3-astra'), null);
  });

  it('limits the generic target to cross-model sources, plus the exception rule', () => {
    for (const rule of rulesForTarget('generic')) {
      if (rule.id === 'fable-exception-in-rule') continue;
      for (const source of guideSources(rule.sources)) {
        assert.ok(CROSS_MODEL_GUIDES.includes(source.guide), `${rule.id}: ${source.guide}`);
      }
    }
    assert.deepEqual(TARGETS.generic.guides, ['best-practices']);
  });

  it('gives every Claude target and Generic the talk-sourced rules', () => {
    for (const target of CLAUDE_TARGETS) {
      assert.ok(usesTalk(target), target);
      for (const rule of TALK_RULES) assert.ok(ids(target).includes(rule.id), `${target}: ${rule.id}`);
    }
  });

  it('keeps the talk rules from clashing with the rules beside them', () => {
    // Sonnet 5.5's guide asks for "Think the problem through" before a JSON
    // answer, and the coding rules ask for a real check: the talk rule that
    // removes thinking and checking lines must leave those alone.
    const tryHarder = findRule('talk-try-harder-lines')?.instruction ?? '';
    assert.match(tryHarder, /another rule in this list asks for/);
    assert.match(tryHarder, /running the project's tests/);
    // The Haiku date line and the cache rule agree on where a date goes.
    assert.match(findRule('haiku-search-date')?.instruction ?? '', /once when the conversation starts/);
    assert.match(findRule('talk-stable-prefix')?.instruction ?? '', /date the session started/);
  });

  it('keeps the Gemini 4 rules from clashing with each other', () => {
    // Role, constraints and format at the top; long material next; the
    // question last. The cache rule puts the reusable part first, which the
    // instructions and reference material are.
    assert.match(findRule('gemini-critical-first')?.instruction ?? '', /ahead of any long material/);
    assert.match(findRule('gemini-long-context')?.instruction ?? '', /stay at the top/);
    assert.match(findRule('gemini-static-first')?.instruction ?? '', /instructions, tool guidance, reference documents/);
    // The reasoning rule removes how-to-think procedures, not the numbered
    // steps of the task that bp-ordered-steps asks for.
    const reasoning = findRule('gemini-reasoning-lines')?.instruction ?? '';
    assert.match(reasoning, /not the steps of the task itself/);
    assert.match(reasoning, /Think very hard before answering/);
    // Where the four models differ is a setting, and the analysis says so.
    assert.match(reasoning, /Carbon and Argon default to medium, Neon and Hydrogen to high/);
  });

  it('keeps the GPT-6.3 Astra rules from clashing with each other or with the draft', () => {
    // Removing broad instructions must not remove what another rule adds, nor
    // a format the application relies on (OpenAI's own example: a one-line
    // status update beats an always-include-a-summary line).
    const broad = findRule('astra-broad-instructions')?.instruction ?? '';
    assert.match(broad, /another rule in this list asks for/);
    assert.match(broad, /output formats the application relies on/);
    assert.match(broad, /one-line status update/);
    assert.match(broad, /one at a time/);
    // Carrying on past obstacles never overrides a stop the draft asks for.
    const finish = findRule('astra-finish-task')?.instruction ?? '';
    assert.match(finish, /without supervision/);
    assert.match(finish, /unless the user's instructions, an applicable policy or a genuine technical dependency/);
    assert.match(finish, /Keep every stop or approval rule the draft sets/);
    // Behaviours OpenAI offers for tuning are added only where the draft calls for them.
    assert.match(findRule('astra-independent-judgment')?.instruction ?? '', /Leave this out when the draft says nothing/);
    assert.match(findRule('astra-progress-updates')?.instruction ?? '', /bracketed placeholder/);
    assert.doesNotMatch(findRule('astra-progress-updates')?.instruction ?? '', /60 seconds/);
    // The unsupported modes are API settings; the analysis says how to change them.
    const modes = findRule('astra-unsupported-modes')?.instruction ?? '';
    assert.match(modes, /Pro mode or Ultrafast mode/);
    assert.match(modes, /remove `mode` from the `reasoning` object/);
    assert.match(modes, /`service_tier` to "fast"/);
  });

  it('includes both owner-requested rules for every target', () => {
    for (const target of TARGET_MODELS) {
      const list = ids(target);
      assert.ok(list.some((id) => id.endsWith('-finish-task')), `${target}: finish-the-task rule`);
      assert.ok(list.includes('fable-exception-in-rule'), `${target}: exception-in-the-rule rule`);
    }
    assert.match(findRule('fable-exception-in-rule')?.instruction ?? '', /exception in the same sentence/);
    assert.match(findRule('fable-finish-task')?.instruction ?? '', /ordinary obstacles/);
  });

  it('marks the exception rule as written for another model outside Fable 5.2', () => {
    const rule = findRule('fable-exception-in-rule');
    assert.ok(rule);
    assert.equal(isOutsideScope(rule, 'claude-fable-5-2'), false);
    assert.equal(isOutsideScope(rule, 'claude-haiku-5-5'), true);
    assert.equal(isOutsideScope(rule, 'generic'), true);
    assert.equal(isOutsideScope(rule, 'gemini-4'), true);
    assert.equal(isOutsideScope(rule, 'gpt-6.3-astra'), true);
    // A rule Anthropic wrote for every Claude model is in scope for Generic, not for Gemini 4 or GPT-6.3 Astra.
    const general = findRule('bp-give-reason');
    assert.ok(general);
    assert.equal(isOutsideScope(general, 'generic'), false);
    assert.equal(isOutsideScope(general, 'gemini-4'), true);
    assert.equal(isOutsideScope(general, 'gpt-6.3-astra'), true);
  });

  it('names the guides each target draws on', () => {
    const supporting = CROSS_MODEL_GUIDES.filter((guide) => guide !== 'best-practices');
    for (const target of TARGET_MODELS) {
      const used = new Set(rulesForTarget(target).flatMap((rule) => guideSources(rule.sources).map((source) => source.guide)));
      for (const guide of TARGETS[target].guides) assert.ok(GUIDES[guide], guide);
      const expected = [...TARGETS[target].guides, 'fable-5-2', ...(usesTalk(target) ? supporting : [])];
      if (target !== 'generic') assert.deepEqual([...used].sort(), [...new Set(expected)].sort());
    }
  });
});

describe('meta-prompt', () => {
  it('lists exactly the target’s rules, by id', () => {
    for (const target of TARGET_MODELS) {
      const section = buildTargetSection(target);
      const cited = [...section.matchAll(/^\[([a-z0-9-]+)\] /gm)].map((match) => match[1]);
      assert.deepEqual(cited, ids(target));
      assert.ok(section.includes(`<rationale target="${target}">`));
    }
  });

  it('changes with the target, beyond the label', () => {
    const fable = buildSystemPrompt('claude-fable-5-2');
    const haiku = buildSystemPrompt('claude-haiku-5-5');
    assert.ok(fable.includes('[fable-code-ownership]') && !haiku.includes('[fable-code-ownership]'));
    assert.ok(haiku.includes('[haiku-search-date]') && !fable.includes('[haiku-search-date]'));
    assert.ok(!buildSystemPrompt('generic').includes('Claude Fable 5.2'));
  });

  it('tells the refiner a Gemini 4 prompt follows Google’s guidance', () => {
    const section = buildTargetSection('gemini-4');
    assert.match(section, /Gemini 4 Carbon, Neon, Argon or Hydrogen/);
    assert.match(section, /Google's Gemini documentation/);
    assert.ok(!section.includes('Anthropic talk'));
    assert.ok(!section.includes('[talk-try-harder-lines]'));
    assert.ok(section.includes('[gemini-reasoning-lines]'));
    // The base block says where rules come from without naming one maker only.
    assert.match(buildSystemPrompt('gemini-4'), /the prompting guidance its maker publishes/);
  });

  it('tells the refiner a GPT-6.3 Astra prompt follows OpenAI’s guidance', () => {
    const section = buildTargetSection('gpt-6.3-astra');
    assert.match(section, /run on GPT-6\.3 Astra \(API model gpt-6\.3-astra\)/);
    assert.match(section, /OpenAI's guide to this model/);
    assert.ok(!section.includes('Anthropic talk'));
    assert.ok(!section.includes('Google'));
    assert.ok(!section.includes('[talk-try-harder-lines]'));
    assert.ok(section.includes('[astra-broad-instructions]'));
    assert.ok(section.includes('<rationale target="gpt-6.3-astra">'));
  });

  it('leaves the target section of every earlier target as it was', () => {
    // Adding a target must not change what the refiner is told for the others,
    // or every cached prefix and eval recording for them goes stale.
    assert.ok(buildTargetSection('gemini-4').startsWith('<target_model>\nThe refined prompt will be run on a Gemini 4 model'));
    assert.ok(buildTargetSection('claude-opus-5-5').startsWith('<target_model>\nThe refined prompt will be run on Claude Opus 5.5.'));
    for (const target of TARGET_MODELS) {
      if (target !== 'gpt-6.3-astra') assert.ok(!buildTargetSection(target).includes('astra-'), target);
    }
  });

  it('keeps the two existing output tags and adds the rationale', () => {
    const prompt = buildSystemPrompt('generic');
    for (const tag of ['<analysis>', '</analysis>', '<refined_prompt>', '</refined_prompt>', '</rationale>']) {
      assert.ok(prompt.includes(tag), tag);
    }
    assert.ok(prompt.includes(`rule="${REFINER_EDIT_RULE}"`));
  });

  it('shares one cacheable base block across targets', () => {
    const [baseA, targetA] = buildSystemBlocks('claude-opus-5-5');
    const [baseB, targetB] = buildSystemBlocks('claude-sonnet-5-5');
    assert.equal(baseA?.text, baseB?.text);
    assert.notEqual(targetA?.text, targetB?.text);
    assert.deepEqual(baseA?.cache_control, { type: 'ephemeral' });
    assert.deepEqual(buildSystemBlocks('claude-opus-5-5'), [baseA, targetA]);
  });
});
