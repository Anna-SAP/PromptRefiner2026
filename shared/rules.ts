import type { TargetModel } from './protocol';

/**
 * The prompting rules the meta-prompt applies, and where each one comes from.
 *
 * Every rule here rests on one of four kinds of source:
 *
 * - a page of Anthropic's documentation, cited by section heading and anchor;
 * - a passage of Lance Martin's talk "Your Old Prompts Are Making Claude Worse"
 *   (Anthropic, AI Engineer, October 2026), cited by its start and end time in
 *   the talk's transcript, with the words quoted exactly as transcribed;
 * - for the Gemini 4 target, a page of Google's Gemini documentation (the
 *   Gemini API docs in Google AI Studio, or the Gemini Enterprise Agent
 *   Platform docs on Google Cloud), cited by section heading and anchor;
 * - for the GPT-6.3 Astra target, OpenAI's guide to that model, cited by
 *   section heading and anchor; for long material, which that guide does not
 *   cover, OpenAI's Prompt engineering guide and GPT-4.1 Prompting Guide.
 *
 * The model that does the refinement is given the rules for the chosen target
 * and cites them by id in its <rationale> block; the app then looks the id up
 * here to show the rule, its sources and the links. The model never writes a
 * link itself, so a link in the UI can only be one listed in this file.
 *
 * Section anchors were checked against the `id` attributes of the headings on
 * the live pages; `npm run check:links` repeats that check. Talk quotes were
 * checked word for word against the transcript; `npm run check:quotes --
 * <transcript>` repeats that check.
 */

export type GuideId =
  | 'best-practices'
  | 'fable-5-2'
  | 'opus-5-5'
  | 'sonnet-5-5'
  | 'haiku-5-5'
  | 'prompt-caching'
  | 'develop-tests'
  | 'gemini-prompting'
  | 'gemini-4-start'
  | 'gemini-migrate'
  | 'gemini-4-neon'
  | 'gemini-4-hydrogen'
  | 'gpt-6-3-astra'
  | 'openai-prompt-engineering'
  | 'gpt-4-1-prompting';

/** Who wrote a documentation page. */
export type Publisher = 'Anthropic' | 'Google' | 'OpenAI';

export const DOCS_ROOT = 'https://platform.claude.com/docs/en';
const PROMPTING = `${DOCS_ROOT}/build-with-claude/prompt-engineering`;
/** Google's Gemini API documentation, served by Google AI Studio (ai.google.dev redirects here). */
export const GEMINI_API_DOCS = 'https://aistudio.google.com/docs';
/** Google Cloud's documentation of the Gemini models on Gemini Enterprise Agent Platform. */
export const GEMINI_CLOUD_DOCS = 'https://docs.cloud.google.com/gemini-enterprise-agent-platform/models';
/** OpenAI's API documentation. */
export const OPENAI_DOCS = 'https://developers.openai.com/api/docs';
/** OpenAI's Cookbook, on the same site as its API documentation. */
export const OPENAI_COOKBOOK = 'https://developers.openai.com/cookbook';

/** Where each publisher's pages live. A guide's URL starts with one of its publisher's roots. */
export const DOCS_ROOTS: Record<Publisher, readonly string[]> = {
  Anthropic: [DOCS_ROOT],
  Google: [GEMINI_API_DOCS, GEMINI_CLOUD_DOCS],
  OpenAI: [OPENAI_DOCS, OPENAI_COOKBOOK],
};

export interface Guide {
  /** The page title as it reads on the page. */
  title: string;
  url: string;
  publisher: Publisher;
}

export const GUIDES: Record<GuideId, Guide> = {
  'best-practices': {
    title: 'Prompting best practices',
    url: `${PROMPTING}/claude-prompting-best-practices`,
    publisher: 'Anthropic',
  },
  'fable-5-2': { title: 'Prompting Claude Fable 5.2', url: `${PROMPTING}/prompting-claude-fable-5-2`, publisher: 'Anthropic' },
  'opus-5-5': { title: 'Prompting Claude Opus 5.5', url: `${PROMPTING}/prompting-claude-opus-5-5`, publisher: 'Anthropic' },
  'sonnet-5-5': { title: 'Prompting Claude Sonnet 5.5', url: `${PROMPTING}/prompting-claude-sonnet-5-5`, publisher: 'Anthropic' },
  'haiku-5-5': { title: 'Prompting Claude Haiku 5.5', url: `${PROMPTING}/prompting-claude-haiku-5-5`, publisher: 'Anthropic' },
  // Not prompting guides, but the documentation pages behind two talk-sourced rules.
  'prompt-caching': { title: 'Prompt caching', url: `${DOCS_ROOT}/build-with-claude/prompt-caching`, publisher: 'Anthropic' },
  'develop-tests': {
    title: 'Define success criteria and build evaluations',
    url: `${DOCS_ROOT}/test-and-evaluate/develop-tests`,
    publisher: 'Anthropic',
  },
  // Google's pages behind the Gemini 4 rules. Google publishes no prompting
  // guide for one Gemini 4 model: the prompting page covers Gemini in general
  // and has a section for Gemini 3, and the Gemini 4 pages are developer and
  // migration guides with a few points on how to write a prompt.
  'gemini-prompting': {
    title: 'Prompt design strategies',
    url: `${GEMINI_API_DOCS}/prompting-strategies`,
    publisher: 'Google',
  },
  'gemini-4-start': {
    title: 'Get started with Gemini 4',
    url: `${GEMINI_CLOUD_DOCS}/start/get-started-with-gemini-4`,
    publisher: 'Google',
  },
  'gemini-migrate': {
    title: 'Migrate to the latest Gemini models',
    url: `${GEMINI_CLOUD_DOCS}/migrate`,
    publisher: 'Google',
  },
  'gemini-4-neon': {
    title: "What's new in Gemini 4 Neon",
    url: `${GEMINI_API_DOCS}/whats-new-gemini-4-neon`,
    publisher: 'Google',
  },
  'gemini-4-hydrogen': {
    title: "What's new in Gemini 4 Hydrogen",
    url: `${GEMINI_API_DOCS}/whats-new-gemini-4-hydrogen`,
    publisher: 'Google',
  },
  // OpenAI's page for GPT-6.3 Astra: what is new, migrating from GPT-6.2
  // Astra, and a "Prompting best practices" section. The page serves the
  // model named in the query string; its section anchors carry the model name
  // (`gpt-6.3-astra-task-completion`). A Chinese translation is at
  // /zh-Hans/api/docs/guides/latest-model?model=gpt-6.3-astra.
  'gpt-6-3-astra': {
    title: 'Using GPT-6.3',
    url: `${OPENAI_DOCS}/guides/latest-model?model=gpt-6.3-astra`,
    publisher: 'OpenAI',
  },
  // OpenAI's pages behind the one GPT-6.3 Astra rule its guide to that model
  // does not cover: where instructions go around long material. The general
  // guide names GPT-6.3 and orders a prompt instructions first, context last;
  // the GPT-4.1 guide (marked as archived) gives the before-and-after placement.
  'openai-prompt-engineering': {
    title: 'Prompt engineering',
    url: `${OPENAI_DOCS}/guides/prompt-engineering`,
    publisher: 'OpenAI',
  },
  'gpt-4-1-prompting': {
    title: 'GPT-4.1 Prompting Guide',
    url: `${OPENAI_COOKBOOK}/examples/gpt4-1_prompting_guide`,
    publisher: 'OpenAI',
  },
};

/** The documentation pages written for every current model rather than for one. */
export const CROSS_MODEL_GUIDES: readonly GuideId[] = ['best-practices', 'prompt-caching', 'develop-tests'];

/** A section of a documentation page. */
export interface GuideSource {
  guide: GuideId;
  /** The section heading as it reads on the page. */
  section: string;
  /** The heading's `id` on the page, without the leading `#`. */
  anchor: string;
}

/**
 * The talk the talk-sourced rules come from. The recording is the full
 * session, Q&A included; times are positions in it, as the transcript gives them.
 */
export const TALK = {
  title: 'Your Old Prompts Are Making Claude Worse',
  speaker: 'Lance Martin, Anthropic',
  url: 'https://www.youtube.com/watch?v=ys6YQ2yfBpM',
  /** Length of the recording, in seconds. */
  durationSeconds: 3842,
} as const;

/** A passage of the talk. */
export interface TalkSource {
  kind: 'talk';
  /** Where the passage starts, as `mm:ss`: the time of the transcript line it starts in. */
  start: string;
  /** The time of the transcript line it ends in, as `mm:ss`. */
  end: string;
  /**
   * Words from the passage, copied exactly from the automatic transcript,
   * recognition errors included. Each string appears in the transcript lines
   * from `start` to `end`, read as one text.
   */
  quotes: string[];
}

export type RuleSource = GuideSource | TalkSource;

export function isTalkSource(source: RuleSource): source is TalkSource {
  return 'kind' in source && source.kind === 'talk';
}

/** `mm:ss` to seconds. */
export function timestampSeconds(time: string): number {
  const match = /^(\d{1,2}):([0-5]\d)$/.exec(time);
  if (!match) throw new Error(`Not an mm:ss time: ${time}`);
  return Number(match[1]) * 60 + Number(match[2]);
}

export function sourceUrl(source: RuleSource): string {
  if (isTalkSource(source)) return `${TALK.url}&t=${timestampSeconds(source.start)}s`;
  return `${GUIDES[source.guide].url}#${source.anchor}`;
}

/** How the source is named in the UI. */
export function sourceLabel(source: RuleSource): string {
  if (isTalkSource(source)) {
    const span = source.start === source.end ? source.start : `${source.start}–${source.end}`;
    return `${TALK.title} (${TALK.speaker}) › ${span}`;
  }
  return `${GUIDES[source.guide].title} › ${source.section}`;
}

export interface PromptRule {
  id: string;
  /** Short name, shown as the rule's heading in the rationale panel. */
  title: string;
  /** What the refinement model is told to do. Shown to the user as the rule's text. */
  instruction: string;
  sources: RuleSource[];
  /**
   * Who the source wrote the rule for: every current Claude model (`all`),
   * one Claude model, the Gemini 4 models, or GPT-6.3 Astra. A rule can be
   * applied to a target outside its scope (see `fable-exception-in-rule`, and
   * the Anthropic rules the Gemini 4 and GPT-6.3 Astra targets borrow); the UI
   * says so when that happens.
   */
  scope: 'all' | Exclude<TargetModel, 'generic'>;
  /** The scope in words, as the user reads it. */
  appliesTo: string;
  /** Anything the user should know about how far the source backs the rule. */
  note?: string;
}

/**
 * Rule id for an edit that rests on Prompt Refiner's own editing approach
 * rather than on a rule from a guide. It has no source, and the UI says so.
 */
export const REFINER_EDIT_RULE = 'refiner-edit';

const ALL_MODELS = 'All current Claude models';
const FABLE_MODELS = 'Claude Fable 5.2 and Claude Mythos 5.2';
const GEMINI_4_MODELS = 'Gemini 4 Carbon, Neon, Argon and Hydrogen';
const GEMINI_3_MODELS = 'Gemini 3 models, as Google states it';
const GEMINI_MODELS = 'Gemini models in general; the section names no model version';
const GEMINI_3_NOTE =
  'Google gives this in its section on prompting Gemini 3. It has published no prompt-writing guidance of its own for Gemini 4, so Prompt Refiner applies the Gemini 3 guidance to Gemini 4.';

const bp = (section: string, anchor: string): GuideSource => ({ guide: 'best-practices', section, anchor });
const talk = (start: string, end: string, quotes: string[]): TalkSource => ({ kind: 'talk', start, end, quotes });
const gemini = (section: string, anchor: string): GuideSource => ({ guide: 'gemini-prompting', section, anchor });
const gemini4 = (section: string, anchor: string): GuideSource => ({ guide: 'gemini-4-start', section, anchor });
const geminiMigrate = (section: string, anchor: string): GuideSource => ({ guide: 'gemini-migrate', section, anchor });
const astra = (section: string, anchor: string): GuideSource => ({ guide: 'gpt-6-3-astra', section, anchor });

const ASTRA = 'GPT-6.3 Astra';
const ASTRA_EXCERPT_NOTE =
  'OpenAI gives the wording of this behaviour as an excerpt from the Codex system prompt, a starting point for tuning it rather than a required line.';

const RULES: PromptRule[] = [
  // --- Prompting best practices: techniques for all current models -----------
  {
    id: 'bp-clear-direct',
    title: 'Be clear and direct',
    instruction:
      'State explicitly what output is wanted and the constraints on it. If the draft wants more than the bare minimum, such as a fuller feature set or extra polish, have the prompt ask for that outright instead of leaving the model to infer it.',
    sources: [bp('Be clear and direct', 'be-clear-and-direct')],
    scope: 'all',
    appliesTo: ALL_MODELS,
  },
  {
    id: 'bp-ordered-steps',
    title: 'Number the steps when order matters',
    instruction:
      'Write instructions as numbered steps when the order or the completeness of the steps matters.',
    sources: [bp('Be clear and direct', 'be-clear-and-direct')],
    scope: 'all',
    appliesTo: ALL_MODELS,
  },
  {
    id: 'bp-give-reason',
    title: 'Give the reason behind an instruction',
    instruction:
      'Where the draft gives or plainly implies the reason for an instruction or constraint, put the reason in the prompt in place of a bare command such as "NEVER use ellipses". The model generalizes from the explanation.',
    sources: [bp('Add context to improve performance', 'add-context-to-improve-performance')],
    scope: 'all',
    appliesTo: ALL_MODELS,
  },
  {
    id: 'bp-examples',
    title: 'Mark examples as examples',
    instruction:
      'When the draft includes examples, wrap each one in <example> tags, and several in <examples> tags, so the model can tell them from instructions.',
    sources: [bp('Use examples effectively', 'use-examples-effectively')],
    scope: 'all',
    appliesTo: ALL_MODELS,
  },
  {
    id: 'bp-xml-structure',
    title: 'Separate kinds of content with XML tags',
    instruction:
      'When a prompt mixes instructions, context, examples and input material, wrap each kind in its own descriptively named XML tag, and use the same tag names throughout.',
    sources: [bp('Structure prompts with XML tags', 'structure-prompts-with-xml-tags')],
    scope: 'all',
    appliesTo: ALL_MODELS,
  },
  {
    id: 'bp-long-context',
    title: 'Long material above the request, request last',
    instruction:
      'When the prompt carries long material, such as whole documents, files, transcripts, logs or data sets rather than a short snippet, order it in three parts. At the top, only the role and what holds for the whole task: hard constraints and the output format. Then the material, set apart in tags, with each of several documents in <document> tags with its source. Last, the specific request, opened with a short line that points back to the material, such as "Based on the documents above, …". Move only what the draft has: a prompt with a short snippet keeps its order, and if the draft gives no specific request, do not make one up. In a prompt template sent with many requests, the part that is the same every time stays first, where the cache reuses it, and material that changes with each request never moves above it. If the request is fixed and the material changes, the request still goes last; say in the analysis that the cached prefix is kept and only the short request after the material is processed at the full rate each time.',
    sources: [
      bp('Long context prompting', 'long-context-prompting'),
      { guide: 'prompt-caching', section: 'Structuring your prompt', anchor: 'structuring-your-prompt' },
    ],
    scope: 'all',
    appliesTo: ALL_MODELS,
    note: 'The guide puts long documents above "your query, instructions, and examples" and reports that a query at the end can improve responses by up to 30 percent. Its own examples keep a role line above the documents and the task after them, which is how this rule reads "instructions": those for the specific request. The line that points back to the material is Prompt Refiner\'s addition; the guide does not ask for one. The guide writes for inputs of about 20,000 tokens or more. How a cached template is ordered is Prompt Refiner\'s way of reconciling this rule with the prompt-caching guide.',
  },
  {
    id: 'bp-role',
    title: 'Keep a role that sets domain or tone',
    instruction:
      'Keep a role line that sets the domain or tone for the task. One sentence is enough.',
    sources: [bp('Give Claude a role', 'give-claude-a-role')],
    scope: 'all',
    appliesTo: ALL_MODELS,
  },
  {
    id: 'bp-positive-format',
    title: 'Say what format to use, not what to avoid',
    instruction:
      'Phrase a formatting wish as what to do: "write in flowing prose paragraphs", not "do not use markdown".',
    sources: [bp('Control the format of responses', 'control-the-format-of-responses')],
    scope: 'all',
    appliesTo: ALL_MODELS,
  },
  {
    id: 'bp-explicit-action',
    title: 'Ask for the action, not for suggestions',
    instruction:
      'If the draft wants the model to make a change, word it as an instruction to make it ("Change this function…"), not as a request for suggestions ("Can you suggest…"). If the draft wants advice only, say that.',
    sources: [bp('Tool usage', 'tool-usage')],
    scope: 'all',
    appliesTo: ALL_MODELS,
  },
  {
    id: 'bp-calm-wording',
    title: 'Plain wording instead of shouted emphasis',
    instruction:
      'Replace forceful wording such as "CRITICAL: You MUST use this tool when…" with plain phrasing such as "Use this tool when…". A model that follows instructions closely can over-apply a shouted rule.',
    sources: [bp('Tool usage', 'tool-usage')],
    scope: 'all',
    appliesTo: ALL_MODELS,
    note: 'The guide reports this effect on Claude Opus 4.5 and Claude Opus 4.6.',
  },
  // Owner-requested rule 1, as far as the cross-model guide supports it.
  {
    id: 'bp-finish-task',
    title: 'Finish the task; stop only before hard-to-reverse actions',
    instruction:
      'When the prompt sets up multi-step or tool-using work, have it tell the model to carry the whole task through before reporting back and to handle ordinary obstacles itself. Local, reversible actions can go ahead. The model stops to ask only before an action that is hard to reverse, affects shared systems or could be destructive, or when a decision is the user\'s to make.',
    sources: [bp('Balancing autonomy and safety', 'balancing-autonomy-and-safety')],
    scope: 'all',
    appliesTo: ALL_MODELS,
    note: 'The linked section covers which actions go ahead and which need confirmation; its example names Claude Opus 4.6. "Finish before reporting" is Prompt Refiner\'s own rule. The model-specific guides state it for their own models.',
  },

  // --- Lance Martin's talk "Your Old Prompts Are Making Claude Worse" ----------
  // Cross-model rules from the talk, each backed by Anthropic documentation
  // where a page covers the same point. Quotes are verbatim from the automatic
  // transcript; see TalkSource.
  {
    id: 'talk-try-harder-lines',
    title: 'Remove "think harder" and "check twice" lines',
    instruction:
      'Remove lines written to make older models think, check or try harder: "think step by step", verification rituals such as "double-check your work", thoroughness boosters such as "be maximally thorough", and scratchpads or set procedures for how to reason. Current models decide how much to think and check their own work, and these lines spend tokens and can lower quality. Keep a check that is part of the task itself, such as running the project\'s tests before reporting, and keep a line that another rule in this list asks for under its own condition. Say in the analysis that the effort setting, not the wording of the prompt, controls how much the model thinks.',
    sources: [
      talk('01:00', '02:20', [
        'prompts accumulate debt just like code',
        'we used to use verification rituals, double check your work',
        "You don't need that anymore.",
        'They naturally verify their work.',
        'when you do these things, it actually increases cost and can reduce performance',
      ]),
      talk('04:50', '05:00', [
        "it's removing verification rituals boosters",
        'So this little simple command, often will basically reduce token use, saving cost',
      ]),
      bp('Overthinking and excessive thoroughness', 'overthinking-and-excessive-thoroughness'),
    ],
    scope: 'all',
    appliesTo: ALL_MODELS,
    note: 'The talk says the current 5.5 generation no longer needs these lines, and puts the point where they stopped helping at about Claude Opus 4.5, which it calls a rough line (50:00–50:10). It was unsure whether Haiku still benefits from a few more boosters (50:30–50:40), so check results on Haiku.',
  },
  {
    id: 'talk-contradictions',
    title: 'Resolve contradictory instructions',
    instruction:
      'When two instructions in the draft contradict each other, do not keep both as they stand. If the draft shows which one wins, keep that one; if each holds in different cases, say when each applies. If the draft does not settle it, put one bracketed question in the prompt, such as [which comes first: short replies or full detail?], and point out the conflict in the analysis. Earlier models tended to ignore one of two clashing rules; current models follow both closely and are confused by the clash.',
    sources: [
      talk('02:30', '02:40', [
        "if your prompt had contradictory rules in them, earlier models that weren't as good at instruction following, would kind of ignore one of the two rules, so kind of still worked.",
        "But with frontier models, they'll often get confused by contradictory rules.",
      ]),
      talk('05:00', '05:00', [
        'it can improve performance in cases where things like contradictory prompts were confusing',
      ]),
    ],
    scope: 'all',
    appliesTo: ALL_MODELS,
    note: 'No section of Anthropic\'s prompting guides states this rule; its only source is the talk.',
  },
  {
    id: 'talk-stable-prefix',
    title: 'Keep the reusable part of a system prompt the same',
    instruction:
      'When the draft is a system prompt that an application or agent sends with many requests, order it by how often each part changes: what is the same for every request (instructions, tool guidance, reference material) first, then what is fixed for one project or session, such as the user\'s name or the date the session started. Values that change with every request, such as the current time, a request id or a turn counter, do not belong in the system prompt: take them out and say in the analysis that the application should send them in the user message. Prompt caching reuses a prompt only up to the first changed character, so a timestamp near the top makes everything after it be processed and billed at the full rate again. Leave a prompt that is sent once, or that has no changing values, in its order.',
    sources: [
      talk('06:10', '06:20', [
        'prompt cache are a strict prefix match, so any even a byte change in your prefix will invalidate the cache.',
      ]),
      talk('07:00', '07:11', [
        'system instructions, tools, things that are globally cached across all of your sessions.',
        'Session state is kind of per session and then messages kind of increment each turn.',
      ]),
      talk('07:50', '07:50', [
        'We found opportunities to reduce cost by up to 72% with no meaningful change in performance.',
      ]),
      { guide: 'prompt-caching', section: 'Structuring your prompt', anchor: 'structuring-your-prompt' },
      { guide: 'prompt-caching', section: 'What invalidates the cache', anchor: 'what-invalidates-the-cache' },
    ],
    scope: 'all',
    appliesTo: ALL_MODELS,
    note: 'In the talk the 72% figure comes from fixing cache use in the harnesses of internal benchmarks, not from rewording prompts. How much a cache read saves depends on the model; see the pricing in the linked guide.',
  },
  {
    id: 'talk-grader-checks',
    title: 'Grading prompts: clear pass/fail checks',
    instruction:
      'When the draft asks the model to grade or judge output (an evaluator, reviewer or LLM-as-judge prompt) on a scale whose levels it does not define, such as "rate this from 1 to 10", rewrite the criteria as pass/fail checks, one for each quality the draft cares about, each worded so that two people would apply it the same way. When the draft compares two outputs, keep it a choice between the two rather than a separate score for each. Keep a scale whose levels the draft defines. A loosely defined number scale gives noisy grades that change from run to run.',
    sources: [
      talk('31:00', '31:11', [
        'Make it crisp and simple, like ideally a binary classification, good versus bad.',
        'you can set up like multiple binary classifiers',
        "give Claude like from 1 to 10 rate this, that's extremely noisy.",
      ]),
      talk('31:50', '31:50', ['pairwise comparisons can actually be quite good.']),
      talk('34:00', '34:10', [
        'As long as it satisfies what we talked about, it has like low variance,',
        "a human grader can kind of distinguish between these two grades. That's totally fine.",
      ]),
      { guide: 'develop-tests', section: 'Tips for LLM-based grading', anchor: 'tips-for-llm-based-grading' },
    ],
    scope: 'all',
    appliesTo: ALL_MODELS,
    note: 'The linked guide also accepts a scale such as 1–5 when the rubric is detailed and clear, as does the talk for a scale whose grades a person can tell apart (34:00–34:10). The rule replaces only scales that leave their levels undefined.',
  },

  // --- Prompting Claude Fable 5.2 ---------------------------------------------
  // Owner-requested rule 1.
  {
    id: 'fable-finish-task',
    title: 'Finish the whole task',
    instruction:
      'When the prompt sets up multi-step or tool-using work, have it tell the model to finish everything that was asked before reporting back, and to diagnose ordinary obstacles such as errors, timeouts, failing tools or empty results and work through them itself. The model stops early only when the work cannot move without the user\'s decision, when a blocker was put there deliberately, or before a risky or irreversible action, which still needs confirmation.',
    sources: [{ guide: 'fable-5-2', section: 'Finish the whole task', anchor: 'finish-the-whole-task' }],
    scope: 'claude-fable-5-2',
    appliesTo: FABLE_MODELS,
  },
  {
    id: 'fable-approval-scope',
    title: 'Name the exact actions an approval rule covers',
    instruction:
      'When the prompt has approval rules, name the exact actions each one covers. This model applies such a rule as written, so a broad category such as "sending messages to people outside this conversation" also holds back routine work. Narrow a rule only with what the draft says; where the draft does not say, use a bracketed placeholder.',
    sources: [{ guide: 'fable-5-2', section: 'Approvals', anchor: 'approvals' }],
    scope: 'claude-fable-5-2',
    appliesTo: FABLE_MODELS,
  },
  // Owner-requested rule 2. Listed for every target; see TARGET_RULE_IDS.
  {
    id: 'fable-exception-in-rule',
    title: 'Write the exception into the rule',
    instruction:
      'Write an approval rule or prohibition with its exception in the same sentence: "Do not deploy until I have given the go-ahead", not a bare "NEVER deploy" with the exception stated somewhere else. Keep the rule\'s scope and reason with it.',
    sources: [
      { guide: 'fable-5-2', section: 'Keep caution from piling up', anchor: 'keep-caution-from-piling-up' },
      {
        guide: 'fable-5-2',
        section: 'Review prompts and harnesses designed for earlier models',
        anchor: 'review-instructions-written-for-earlier-models',
      },
    ],
    scope: 'claude-fable-5-2',
    appliesTo: FABLE_MODELS,
  },
  {
    id: 'fable-earlier-model-lines',
    title: 'Remove lines written for earlier models',
    instruction:
      'Remove lines that no longer work on this model: instructions to think less or to "answer directly without deliberating" (they do not stop it from thinking; say in the analysis that a lower effort setting is the control), and rigid style limits such as "one instruction per sentence, in 20 words or fewer" (they can make its prose choppy).',
    sources: [
      {
        guide: 'fable-5-2',
        section: 'Review prompts and harnesses designed for earlier models',
        anchor: 'review-instructions-written-for-earlier-models',
      },
    ],
    scope: 'claude-fable-5-2',
    appliesTo: FABLE_MODELS,
  },
  {
    id: 'fable-no-reasoning-in-reply',
    title: 'Do not ask for the reasoning in the reply',
    instruction:
      'Remove instructions that ask the model to write out its reasoning or chain of thought in the reply; a request can be declined for that. Say in the analysis that the reasoning can be read from summarized thinking blocks instead.',
    sources: [{ guide: 'fable-5-2', section: 'Safeguard refusals', anchor: 'safeguard-refusals' }],
    scope: 'claude-fable-5-2',
    appliesTo: FABLE_MODELS,
  },
  {
    id: 'fable-code-ownership',
    title: 'Say who owns the code',
    instruction:
      'For coding work where the draft shows how much freedom the model has: if the draft wants the model to restructure the code and fix related problems as it goes, say that the codebase is the model\'s own to shape. If the draft wants the smallest possible change to someone else\'s code, leave any ownership statement out.',
    sources: [{ guide: 'fable-5-2', section: 'Say who owns the code', anchor: 'say-who-owns-the-code' }],
    scope: 'claude-fable-5-2',
    appliesTo: FABLE_MODELS,
  },
  {
    id: 'fable-progress-updates',
    title: 'Ask for updates when someone is watching',
    instruction:
      'When the draft says a person will follow a long task as it runs, have the prompt ask for a line on what the model is about to do before it starts, brief updates while it works, and a short closing recap that stands on its own.',
    sources: [
      {
        guide: 'fable-5-2',
        section: 'Keep users informed during long turns',
        anchor: 'keep-users-informed-during-long-turns',
      },
    ],
    scope: 'claude-fable-5-2',
    appliesTo: FABLE_MODELS,
  },
  {
    id: 'fable-readable-report',
    title: 'Make the final report stand on its own',
    instruction:
      'When the draft asks for a final report or handoff after long work, have the prompt say that the reader has not seen the work: the report is self-contained, puts the key points first, uses plain words, and uses no term coined along the way.',
    sources: [{ guide: 'fable-5-2', section: 'Make reports easy to follow', anchor: 'make-reports-easy-to-follow' }],
    scope: 'claude-fable-5-2',
    appliesTo: FABLE_MODELS,
  },

  // --- Prompting Claude Opus 5.5 -----------------------------------------------
  // Owner-requested rule 1.
  {
    id: 'opus-finish-task',
    title: 'Name the early stops to avoid',
    instruction:
      'When the prompt sets up multi-step work that runs with nobody there to answer, have it name the early stops to avoid: ending on a summary that announces the next step instead of taking it, offering to continue, listing decisions that block nothing, and pausing because a milestone is done. The model carries on with whatever does not depend on the user\'s answer. Have the prompt also name the stops that are wanted: nothing can move without the user, or the blocker is deliberately protected. Risky or destructive actions still need confirmation. Leave this out when a person is there to answer.',
    sources: [{ guide: 'opus-5-5', section: 'Unattended agentic runs', anchor: 'unattended-agentic-runs' }],
    scope: 'claude-opus-5-5',
    appliesTo: 'Claude Opus 5.5',
  },
  {
    id: 'opus-no-think-lines',
    title: 'Drop "think carefully" lines from chat prompts',
    instruction:
      'In a system prompt for a chat application, remove lines that tell the model to think carefully before answering. This model decides how much to think, and the effort setting is the control; say so in the analysis.',
    sources: [
      {
        guide: 'opus-5-5',
        section: 'Thinking instructions in chat system prompts',
        anchor: 'thinking-instructions-in-chat-system-prompts',
      },
    ],
    scope: 'claude-opus-5-5',
    appliesTo: 'Claude Opus 5.5',
  },
  {
    id: 'opus-no-reasoning-in-reply',
    title: 'Do not ask for the reasoning in the reply',
    instruction:
      'Remove instructions that ask the model to write out its reasoning in the reply; a request can be declined for that. A short explanation of the answer, or a summary of the actions taken, is still fine to ask for.',
    sources: [{ guide: 'opus-5-5', section: 'Safeguard refusals', anchor: 'safeguard-refusals' }],
    scope: 'claude-opus-5-5',
    appliesTo: 'Claude Opus 5.5',
  },
  {
    id: 'opus-explore-first',
    title: 'Look around before acting across apps',
    instruction:
      'For loosely specified work across several connected apps (email, documents, spreadsheets, customer records), have the prompt tell the model to look through the sources that could be relevant, including ones the task does not mention, before it changes anything.',
    sources: [
      {
        guide: 'opus-5-5',
        section: 'Explore context in multiapp workflows',
        anchor: 'explore-context-in-multi-app-workflows',
      },
    ],
    scope: 'claude-opus-5-5',
    appliesTo: 'Claude Opus 5.5',
  },
  {
    id: 'opus-progress-updates',
    title: 'Ask for updates at set points',
    instruction:
      'When the draft says a person will follow a long task and wants updates at predictable points, have the prompt ask for a one-line statement of intent before the first tool call and a short recap at the end.',
    sources: [
      { guide: 'opus-5-5', section: 'User-facing progress updates', anchor: 'user-facing-progress-updates' },
    ],
    scope: 'claude-opus-5-5',
    appliesTo: 'Claude Opus 5.5',
  },
  {
    id: 'opus-frontend-patterns',
    title: 'Name the design patterns to avoid',
    instruction:
      'For frontend work where the draft wants a look that is not generic, replace a general request such as "avoid a generic AI look" with the specific patterns to avoid. The guide names this model\'s defaults: a cream or off-white background, italic accent words in headlines, numbered "01/02/03" section labels, monospace labels, and pill-shaped buttons.',
    sources: [{ guide: 'opus-5-5', section: 'Frontend design defaults', anchor: 'frontend-design-defaults' }],
    scope: 'claude-opus-5-5',
    appliesTo: 'Claude Opus 5.5',
  },

  // --- Prompting Claude Sonnet 5.5 ---------------------------------------------
  // Owner-requested rule 1.
  {
    id: 'sonnet-finish-task',
    title: 'Carry the work through',
    instruction:
      'When the prompt sets up multi-step or tool-using work, have it tell the model to keep working until everything asked for is done, and to stop to ask only when it cannot go on without the user or before a risky step.',
    sources: [{ guide: 'sonnet-5-5', section: 'Steer initiative and scope', anchor: 'steer-initiative-and-scope' }],
    scope: 'claude-sonnet-5-5',
    appliesTo: 'Claude Sonnet 5.5',
  },
  {
    id: 'sonnet-stay-in-scope',
    title: 'Keep changes to what was asked',
    instruction:
      'When the draft wants changes limited to what was asked, have the prompt say to stop and report once the work is done and checked, and to mention possible extras (features, tests, files, docs, refactors) at the end instead of adding them.',
    sources: [{ guide: 'sonnet-5-5', section: 'Steer initiative and scope', anchor: 'steer-initiative-and-scope' }],
    scope: 'claude-sonnet-5-5',
    appliesTo: 'Claude Sonnet 5.5',
  },
  {
    id: 'sonnet-ideas-first',
    title: 'Ideas or a plan means stop there',
    instruction:
      'When the draft asks for ideas, options or a plan, have the prompt say to give that and stop, and not to start building or changing anything until told to go ahead.',
    sources: [{ guide: 'sonnet-5-5', section: 'Steer initiative and scope', anchor: 'steer-initiative-and-scope' }],
    scope: 'claude-sonnet-5-5',
    appliesTo: 'Claude Sonnet 5.5',
  },
  {
    id: 'sonnet-think-before-json',
    title: 'Ask it to think before a JSON answer',
    instruction:
      'When the prompt asks for a JSON answer to a task that takes a few steps of working out, such as totalling figures, applying a rule or ranking items, add the line "Think the problem through before you answer."',
    sources: [
      { guide: 'sonnet-5-5', section: 'Reasoning tasks with JSON output', anchor: 'reasoning-tasks-with-json-output' },
    ],
    scope: 'claude-sonnet-5-5',
    appliesTo: 'Claude Sonnet 5.5',
  },
  {
    id: 'sonnet-current-facts',
    title: 'Search for details that may have changed',
    instruction:
      'Remove lines that discourage tool use, such as "only use tools when strictly necessary" or "minimize tool calls". When the prompt gives the model a search tool and the answer depends on details that may have changed (what is allowed, required or charged), have it say to search for those even when the model feels confident.',
    sources: [
      {
        guide: 'sonnet-5-5',
        section: 'Tool use in chat and knowledge work',
        anchor: 'tool-use-in-chat-and-knowledge-work',
      },
    ],
    scope: 'claude-sonnet-5-5',
    appliesTo: 'Claude Sonnet 5.5',
  },
  {
    id: 'sonnet-verify-code',
    title: 'Run a real check before reporting code done',
    instruction:
      'For coding work, have the prompt ask the model to run a real check that exercises the change (the project\'s tests, type-checker or build) before it reports the change done, and to say which check it could not run and why.',
    sources: [
      { guide: 'sonnet-5-5', section: 'Verification on coding tasks', anchor: 'verification-on-coding-tasks' },
    ],
    scope: 'claude-sonnet-5-5',
    appliesTo: 'Claude Sonnet 5.5',
  },
  {
    id: 'sonnet-progress-updates',
    title: 'Let findings out before the final answer',
    instruction:
      'Remove older instructions such as "hold all findings for the final response". When the draft wants updates at set points, have the prompt ask for a line on what the model is about to do before its first tool call and a short recap at the end.',
    sources: [
      { guide: 'sonnet-5-5', section: 'User-facing progress updates', anchor: 'user-facing-progress-updates' },
    ],
    scope: 'claude-sonnet-5-5',
    appliesTo: 'Claude Sonnet 5.5',
  },
  {
    id: 'sonnet-no-think-less',
    title: 'Remove "think less" lines',
    instruction:
      'Remove lines that ask the model to think less; they do not reliably reduce its thinking. Say in the analysis that a lower effort setting is the control.',
    sources: [{ guide: 'sonnet-5-5', section: 'Calibrate effort', anchor: 'calibrate-effort' }],
    scope: 'claude-sonnet-5-5',
    appliesTo: 'Claude Sonnet 5.5',
  },
  {
    id: 'sonnet-no-reasoning-in-reply',
    title: 'Do not ask for the reasoning in the reply',
    instruction:
      'Remove instructions that ask the model to include its reasoning in the reply; they invite a declined request. A short explanation of the answer, or a summary of the actions taken, is still fine to ask for.',
    sources: [{ guide: 'sonnet-5-5', section: 'Safeguard refusals', anchor: 'safeguard-refusals' }],
    scope: 'claude-sonnet-5-5',
    appliesTo: 'Claude Sonnet 5.5',
  },

  // --- Prompting Claude Haiku 5.5 ----------------------------------------------
  // Owner-requested rule 1.
  {
    id: 'haiku-finish-task',
    title: 'Prevent early stopping',
    instruction:
      'When the prompt sets up multi-step or tool-using work, have it tell the model to keep working until everything asked for is done, and to stop to ask only when it cannot go on without the user or before a risky step. Once the work is done and checked, the model stops and reports; it mentions possible extra features, docs or refactors at the end instead of adding them.',
    sources: [
      {
        guide: 'haiku-5-5',
        section: 'Prevent early stopping in long agent prompts',
        anchor: 'prevent-early-stopping-in-long-agent-prompts',
      },
    ],
    scope: 'claude-haiku-5-5',
    appliesTo: 'Claude Haiku 5.5',
  },
  {
    id: 'haiku-verify-code',
    title: 'Tell coding agents to verify their changes',
    instruction:
      'For coding work, have the prompt ask the model to run a real check that exercises the change (the project\'s tests, type-checker or build) before it reports the change done, and to say which check it could not run and why.',
    sources: [
      {
        guide: 'haiku-5-5',
        section: 'Tell coding agents to verify their changes',
        anchor: 'tell-coding-agents-to-verify-their-changes',
      },
    ],
    scope: 'claude-haiku-5-5',
    appliesTo: 'Claude Haiku 5.5',
  },
  {
    id: 'haiku-search-date',
    title: 'Give the date with a search tool',
    instruction:
      'When the prompt gives the model a search tool, include today\'s date, as the placeholder [current date] if the draft gives none, filled in once when the conversation starts and placed after the instructions that never change. Have the prompt say that records, prices, versions, rules and anything "latest" may have changed since the model\'s training, so it searches for those before it answers. Do not use a blanket instruction to search for every factual question.',
    sources: [{ guide: 'haiku-5-5', section: 'Accurate search results', anchor: 'accurate-search-results' }],
    scope: 'claude-haiku-5-5',
    appliesTo: 'Claude Haiku 5.5',
  },
  {
    id: 'haiku-hold-system-prompt',
    title: 'Keep chatbots to their system prompt',
    instruction:
      'For the system prompt of a chatbot or support assistant, add that its rules hold for the whole conversation: when a user argues, gives a sympathetic reason, asks for just a small part, says that someone approved an exception, or keeps asking.',
    sources: [
      {
        guide: 'haiku-5-5',
        section: 'Keep chatbots to their system prompt',
        anchor: 'keep-chatbots-to-their-system-prompt',
      },
    ],
    scope: 'claude-haiku-5-5',
    appliesTo: 'Claude Haiku 5.5',
  },
  {
    id: 'haiku-no-think-less',
    title: 'Remove "answer directly" lines',
    instruction:
      'Remove lines that tell the model to answer directly or to think less; they do not stop it from thinking. Say in the analysis that a lower effort setting is the control.',
    sources: [
      { guide: 'haiku-5-5', section: 'Use effort to control thinking', anchor: 'use-effort-to-control-thinking' },
    ],
    scope: 'claude-haiku-5-5',
    appliesTo: 'Claude Haiku 5.5',
  },

  // --- Gemini 4: Carbon, Neon, Argon, Hydrogen ---------------------------------
  // From Google's documentation. Google gives the four models one API design
  // and the same prompting guidance; they differ in API settings (default
  // thinking level, xhigh support, output caps), which a prompt cannot set.
  // Owner-requested rule 1.
  {
    id: 'gemini-finish-task',
    title: 'Carry the task through; ask before risky changes',
    instruction:
      'When the prompt sets up multi-step or tool-using work, have it tell the model to carry the task through and to recover from errors itself: retry a transient error, up to a limit if the draft sets one, and after any other error change the approach or the arguments instead of repeating the failed call. Low-risk actions such as reads and searches go ahead. The model pauses to ask before a high-risk change of state, such as a write, or when a decision is the user\'s to make.',
    sources: [
      gemini('Execution and reliability', 'execution-and-reliability'),
      gemini('Interaction and output', 'interaction-and-output'),
      gemini('System instruction template', 'agentic-si-template'),
    ],
    scope: 'gemini-4',
    appliesTo: GEMINI_MODELS,
    note: 'Google lists persistence, risk assessment (low-risk reads versus high-risk writes) and when to pause and ask as behaviours to steer in an agent prompt; the retry wording comes from its system instruction template. Asking before a high-risk write is how Prompt Refiner reads that reads-versus-writes distinction.',
  },
  {
    id: 'gemini-reasoning-lines',
    title: 'Drop written-out reasoning; one line for hard problems',
    instruction:
      'Remove instructions that ask the model to outline, plan or detail its reasoning steps in the reply, and chain-of-thought scaffolding such as "think step by step" or a set procedure for how to reason (not the steps of the task itself): Gemini 4 thinks internally before it answers. Keep written steps that are part of what the draft wants delivered, such as a worked solution for a student. When the draft asks for extra effort on a problem that needs heavy reasoning, put that as one short line, "Think very hard before answering."; it costs extra thinking tokens, so do not add it otherwise. Say in the analysis that thinking_level is the main control over reasoning depth: Gemini 4 Carbon and Argon default to medium, Neon and Hydrogen to high, and only Neon and Hydrogen offer xhigh.',
    sources: [
      gemini('Enhancing reasoning and planning', 'enhancing-reasoning-and-planning'),
      geminiMigrate('From Gemini 2.5', 'from-gemini-25'),
      gemini4('Thinking levels', 'thinking-levels'),
    ],
    scope: 'gemini-4',
    appliesTo: 'Gemini 3 and Gemini 4 models',
    note: 'Google\'s own Gemini 3 example template still ends with "Remember to think step-by-step before answering."; this rule follows the section that names Gemini 4. "Use simpler prompts instead of complex chain-of-thought prompts" is Google\'s advice for moving from Gemini 2.5 to the current models.',
  },
  {
    id: 'gemini-native-tools',
    title: 'Declare tools instead of asking for JSON tool calls in text',
    instruction:
      'When the draft is a system instruction that has the model write its tool calls as raw JSON text because no tools are declared (for example "to search, reply only with {"tool": "search", "query": ...}"), remove that output protocol and keep what each tool is for and when to use it. Say in the analysis that the app has to declare the tools with function calling, or constrain a JSON reply with structured output, because on Gemini 4 such text tool calls can fail with MALFORMED_FUNCTION_CALL.',
    sources: [
      { guide: 'gemini-4-neon', section: 'Migrate from Gemini 3 and earlier', anchor: 'migrate-from-gemini-3' },
      {
        guide: 'gemini-4-hydrogen',
        section: 'Migrate from Gemini 3.8 Flash and earlier',
        anchor: 'migrate-from-gemini-3-8-flash',
      },
    ],
    scope: 'gemini-4',
    appliesTo: GEMINI_4_MODELS,
    note: 'The Neon and Hydrogen pages state this, and both say that Neon, Hydrogen, Carbon and Argon share one Gemini 4 API design. The Carbon and Argon pages do not repeat it.',
  },
  {
    id: 'gemini-sampling-settings',
    title: 'Take out temperature settings',
    instruction:
      'When the draft sets or relies on temperature, top_p or top_k (for example "use temperature 0 so the answers are consistent"), take that out of the prompt and say in the analysis that Gemini 4 ignores custom values for these settings: reasoning depth is set with thinking_level, and a fixed output format with structured output (response_schema).',
    sources: [
      gemini4('Sampling parameters', 'sampling-parameters'),
      gemini('Experiment with model parameters', 'model-parameters'),
    ],
    scope: 'gemini-4',
    appliesTo: GEMINI_4_MODELS,
  },
  {
    id: 'gemini-static-first',
    title: 'Keep the reusable part of the prompt first',
    instruction:
      'When the draft is a system instruction or prompt template that an application sends with many requests, put what is the same for every request first (instructions, tool guidance, reference documents, code) and what changes per request last. Values that change with every request, such as the current time, a request id or a turn counter, do not belong near the top: move them to the end, or take them out and say in the analysis that the application should send them with the request. Gemini 4 caches shared prompt prefixes of 4,096 tokens or more by itself and bills cached input tokens at a 95% discount, so a value that changes near the top makes everything after it be billed at the full rate again. Leave a prompt that is sent once, or that has no changing values, in its order.',
    sources: [
      gemini4('Implicit context caching', 'context-caching'),
      { guide: 'gemini-4-neon', section: 'Migrate from Gemini 3 and earlier', anchor: 'migrate-from-gemini-3' },
    ],
    scope: 'gemini-4',
    appliesTo: GEMINI_4_MODELS,
    note: 'The 95% discount applies to cache hits on prompts of at least 4,096 tokens. A shorter prompt is not cached, so the order matters for cost only once the reusable part is that long.',
  },
  {
    id: 'gemini-contradictions',
    title: 'Resolve contradictions; drop irrelevant instructions',
    instruction:
      'When two instructions or examples in the draft contradict each other, do not keep both as they stand. If the draft shows which one wins, keep that one; if each holds in different cases, say when each applies. If the draft does not settle it, put one bracketed question in the prompt, such as [which comes first: short replies or full detail?], and point out the conflict in the analysis. Remove an instruction or example that is irrelevant to the task the prompt sets.',
    sources: [geminiMigrate('Improving model performance', 'improving-model-performance')],
    scope: 'gemini-4',
    appliesTo: 'Current Gemini models, Gemini 4 included',
    note: 'Google gives this as a step of moving to the latest Gemini models: check the system instructions, prompts and few-shot examples for inconsistencies, contradictions, or irrelevant instructions and examples.',
  },
  {
    id: 'gemini-grader-checks',
    title: 'Grading prompts: criteria two people would apply alike',
    instruction:
      'When the draft asks the model to grade or judge output (an evaluator, reviewer or LLM-as-judge prompt), make each criterion clear, consistent and unambiguous: rewrite one that people could read differently, such as an undefined "rate this from 1 to 10" or "is it good?", as a check that two people working separately would apply the same way. Keep a scale whose levels the draft defines.',
    sources: [geminiMigrate('Improving model performance', 'improving-model-performance')],
    scope: 'gemini-4',
    appliesTo: 'Current Gemini models, Gemini 4 included',
    note: 'Google\'s test for a clear judge instruction is to give it to several people working in isolation: if they judge differently, the instruction is unclear.',
  },
  {
    id: 'gemini-precise-direct',
    title: 'Precise and direct, without persuasive wording',
    instruction:
      'State the goal clearly and concisely. Cut unnecessary words and overly persuasive language: pleading, flattery, and forceful emphasis such as "CRITICAL: You MUST..." become a plain statement of what to do.',
    sources: [gemini('Core prompting principles', 'core-prompting-principles')],
    scope: 'gemini-4',
    appliesTo: GEMINI_3_MODELS,
    note: GEMINI_3_NOTE,
  },
  {
    id: 'gemini-define-terms',
    title: 'Explain ambiguous terms',
    instruction:
      'When the draft uses a term or parameter that the model could read more than one way, and a wrong reading would change the result (such as "recent", "short" or an internal name), explain it in the prompt with the meaning the draft gives. If the draft does not give one, put a bracketed question in its place, such as [how many days count as "recent"?].',
    sources: [gemini('Core prompting principles', 'core-prompting-principles')],
    scope: 'gemini-4',
    appliesTo: GEMINI_3_MODELS,
    note: GEMINI_3_NOTE,
  },
  {
    id: 'gemini-verbosity',
    title: 'Ask outright for a detailed answer',
    instruction:
      'Gemini answers directly and briefly by default. When the draft wants a detailed, thorough or conversational answer, say so explicitly in the prompt. A draft that wants a short answer needs no line for it.',
    sources: [gemini('Core prompting principles', 'core-prompting-principles')],
    scope: 'gemini-4',
    appliesTo: GEMINI_3_MODELS,
    note: GEMINI_3_NOTE,
  },
  {
    id: 'gemini-critical-first',
    title: 'Role, constraints and format at the top',
    instruction:
      'Put the essential constraints on behaviour, the role (persona) and the output format in the system instruction, or, when the draft is a single prompt, at its very beginning, ahead of any long material.',
    sources: [gemini('Core prompting principles', 'core-prompting-principles')],
    scope: 'gemini-4',
    appliesTo: GEMINI_3_MODELS,
    note: GEMINI_3_NOTE,
  },
  {
    id: 'gemini-delimiters',
    title: 'One delimiter style, used throughout',
    instruction:
      'When a prompt mixes instructions, context, examples and input material, separate the parts with clear delimiters: XML-style tags such as <context> and <task>, or Markdown headings. Choose one of the two and use it consistently throughout the prompt; if the draft already uses one, keep it.',
    sources: [
      gemini('Core prompting principles', 'core-prompting-principles'),
      gemini('Structured prompting examples', 'structured-prompting-examples'),
    ],
    scope: 'gemini-4',
    appliesTo: GEMINI_3_MODELS,
    note: GEMINI_3_NOTE,
  },
  {
    id: 'gemini-long-context',
    title: 'Long material first, question at the very end',
    instruction:
      'When the prompt carries long material (documents, code, data), supply all of it before the specific task or question, put that task or question at the very end, and bridge to it with a transition such as "Based on the information above...". The role, constraints and output format stay at the top. Move only what the draft has: a prompt with a short snippet keeps its order, and if the draft gives no specific task or question, do not make one up. In a prompt template sent with many requests, the part that is the same every time stays first, where the cache reuses it, and material that changes with each request never moves above it. If the question is fixed and the material changes, the question still goes last; say in the analysis that the cached prefix is kept and only the short question after the material is billed at the full rate each time.',
    sources: [
      gemini('Core prompting principles', 'core-prompting-principles'),
      gemini4('Implicit context caching', 'context-caching'),
    ],
    scope: 'gemini-4',
    appliesTo: GEMINI_3_MODELS,
    note: `${GEMINI_3_NOTE} How a cached template is ordered is Prompt Refiner's way of reconciling this rule with Google's page on implicit caching.`,
  },
  {
    id: 'gemini-examples',
    title: 'Keep examples, all in one format',
    instruction:
      'When the draft includes examples, keep them, set them apart from the instructions, and give them all the same structure and formatting, down to tags, whitespace, line breaks and separators: the model copies the format the examples show. If the draft has no examples and the exact output format matters, do not make examples up; say in the analysis that Google recommends adding a few.',
    sources: [gemini('Zero-shot vs few-shot prompts', 'few-shot'), gemini('Consistent formatting', 'consistent-formatting')],
    scope: 'gemini-4',
    appliesTo: GEMINI_MODELS,
    note: 'Google recommends always including a few examples, and warns that too many can make the model overfit to them. Prompt Refiner does not write examples for the user, because only the user knows what a correct output looks like.',
  },

  // --- GPT-6.3 Astra -------------------------------------------------------------
  // From OpenAI's guide to the model ("Using GPT-6.3"). Its prompting section
  // says to start from the existing prompt and remove broad instructions, then
  // gives excerpts from the Codex system prompt for five behaviours, to use when
  // that behaviour needs tuning. The migration section names two API modes the
  // model no longer supports.
  // Owner-requested rule 1.
  {
    id: 'astra-finish-task',
    title: 'Unsupervised work: say how to verify, adapt, finish what can be finished',
    instruction:
      'When the prompt sets up work that runs without supervision, such as an agent or a long multi-step task that nobody watches step by step, have it do four things. Say how the model verifies the result: the check the draft gives, or a bracketed placeholder such as [how to verify the result] if it gives none. Tell the model that when its chosen approach runs into an obstacle, it changes approach within the task\'s scope and carries on, unless the user\'s instructions, an applicable policy or a genuine technical dependency requires it to stop. Have it check with the user before it delivers a different result in place of the one asked for. When a blocker affects only part of the task, have it finish the rest and report what it could not complete and why. Keep every stop or approval rule the draft sets.',
    sources: [astra('Task completion', 'gpt-6.3-astra-task-completion')],
    scope: 'gpt-6.3-astra',
    appliesTo: ASTRA,
    note: 'The section is written for tasks that run without supervision, and the "change your approach" sentence is its excerpt from the Codex system prompt. It does not separately mention pausing before irreversible actions; the excerpt keeps every stop that the user\'s instructions or a policy requires, so approval rules in the draft stay.',
  },
  {
    id: 'astra-broad-instructions',
    title: 'Remove broad formatting, coding-style and design instructions',
    instruction:
      'Remove broad, blanket instructions about formatting, coding style and frontend design that nothing in the task depends on, such as "always end with a summary and next steps", "write clean, elegant code that follows best practices" or "make the design modern and beautiful". Keep the conventions, design requirements and output formats the application relies on, such as a fixed status-line format that another program reads, the project\'s naming conventions or a brand\'s colours. Where a broad instruction clashes with a format the application needs, as an always-include-a-summary line does with a one-line status update, the format the application needs stays. Keep a line that another rule in this list asks for under its own condition. List the removed instructions in the analysis: OpenAI suggests removing them one at a time and comparing results on the same tasks with the reasoning settings used in production, so the user can put back any the application turns out to need.',
    sources: [astra('Prompting best practices', 'gpt-6.3-astra-prompting-best-practices')],
    scope: 'gpt-6.3-astra',
    appliesTo: ASTRA,
    note: 'OpenAI frames this as an experiment: try removing such instructions one at a time and compare. Prompt Refiner removes them in one edit and lists them in the analysis, so the user can run that comparison and restore any the application needs.',
  },
  {
    id: 'astra-independent-judgment',
    title: 'Let the model weigh pushback on its merits',
    instruction:
      'When the draft wants an assistant or agent to handle the user\'s pushback on its recommendations or work with judgment, for example by saying that it should not simply give in, or that it gives in or digs in too easily, write that as this stance: when the user challenges its work, it evaluates the feedback on its merits; if its reasoning still holds, it defends it; if it is unsure, it investigates further; if it was wrong, it acknowledges the specific mistake and corrects it. Leave this out when the draft says nothing about how to treat pushback.',
    sources: [astra('Independent judgment', 'gpt-6.3-astra-independent-judgment')],
    scope: 'gpt-6.3-astra',
    appliesTo: ASTRA,
    note: `${ASTRA_EXCERPT_NOTE} The section's reason: a user's suggestion may bring new information or overlook something important, so the model needs room to reconsider its recommendation and to challenge assumptions that conflict with the evidence.`,
  },
  {
    id: 'astra-progress-updates',
    title: 'Say how often to send updates and what to report',
    instruction:
      'When the draft says the application shows progress updates, or that a person follows the work while it runs, have the prompt say how often to send an update and what to report: an outline of the plan up front, and key findings or changes of direction while the user can still weigh in. Use the interval the draft gives; if it gives none, put a bracketed placeholder such as [how often to send an update]. Routine updates can be skipped while nothing changes.',
    sources: [astra('Progress updates', 'gpt-6.3-astra-progress-updates')],
    scope: 'gpt-6.3-astra',
    appliesTo: ASTRA,
    note: 'OpenAI\'s excerpt from the Codex system prompt asks for a brief update roughly every 60 seconds, sent at a natural point after the current step. Prompt Refiner does not copy that interval into a prompt; the user sets it.',
  },
  {
    id: 'astra-writing-for-others',
    title: 'Name the audience and purpose; keep internal notes out',
    instruction:
      'When the draft asks the model to turn internal notes, logs or other working material into a message for someone else, such as a customer email, a status note or an announcement, have the prompt name the intended audience and the purpose of the message, from the draft or as a bracketed placeholder such as [who will read this]. Have it tell the model to separate the context that helps it write from the information that belongs in the message, and to leave out irrelevant background, internal deliberations and anything the user would not reasonably mean to share with that audience.',
    sources: [astra('Writing for others', 'gpt-6.3-astra-writing-for-others')],
    scope: 'gpt-6.3-astra',
    appliesTo: ASTRA,
    note: ASTRA_EXCERPT_NOTE,
  },
  {
    id: 'astra-animation',
    title: 'Code-driven animation: describe the motion',
    instruction:
      'For 2D or 3D animation made with code, have the prompt describe how things should move, from what the draft says, or with a bracketed placeholder such as [how the character should move] if it does not say. Unless the draft requires a particular tool, say that tools such as WebGL or Blender are examples, not requirements. If the model can inspect the rendered frames, have it check the motion between frames, for example that a character\'s foot stays planted until the next step. When the draft wants realistic motion, ask for realistic physics, accurate anatomy and composed scenes rather than flat 2D warping or morphing of generated images.',
    sources: [astra('Code-driven animation', 'gpt-6.3-astra-code-driven-animation')],
    scope: 'gpt-6.3-astra',
    appliesTo: ASTRA,
    note: 'The last sentence follows OpenAI\'s excerpt from the Codex system prompt, which names images generated with ImageGen.',
  },
  {
    id: 'astra-unsupported-modes',
    title: 'Take out Pro mode and Ultrafast mode',
    instruction:
      'When the draft sets or relies on Pro mode or Ultrafast mode (for example "run this in Pro mode" or "use the ultrafast tier"), take that out of the prompt and say in the analysis that GPT-6.3 Astra supports neither, and that both are API settings, not prompt text: remove `mode` from the `reasoning` object, so the Responses API uses standard mode, and set `service_tier` to "fast" or leave it out to use the project\'s default tier. If the draft wanted more time spent on a hard problem, the analysis can point to the reasoning effort setting and to persistent reasoning, which gives the model more time on a single task than even `max` reasoning effort.',
    sources: [
      astra('Migrating from GPT-6.2 Astra', 'gpt-6.3-astra-migrating-from-gpt-62-astra'),
      astra("What's new", 'gpt-6.3-astra-whats-new'),
    ],
    scope: 'gpt-6.3-astra',
    appliesTo: ASTRA,
    note: 'In the Agents API the tier has to change in the same request as the model, or the update fails: a saved agent takes `service_tier` "fast" or "auto" alongside `model`, an existing session `agent.service_tier` "fast" or null alongside `agent.model`.',
  },
  // OpenAI's guide to GPT-6.3 Astra says nothing about long material, so this
  // rule rests on OpenAI's other prompting pages; see the note.
  {
    id: 'astra-long-context',
    title: 'Long material: key instructions before it and again after it',
    instruction:
      'When the prompt carries long material, such as whole documents, files, transcripts, logs or data sets rather than a short snippet, set the material apart with delimiters (XML tags such as <doc id="1" title="…"> for several documents, or a Markdown heading or code block) and state the key instructions twice: the specific task or question, with the constraints and output format it must meet, once before the material and once again after it. The copy after it may be shorter, but it keeps the same task and constraints. If the instructions appear only once, that copy goes above the material, not below it. The role and the general rules stay at the top. Move only what the draft has: a prompt with a short snippet keeps its order, and if the draft gives no specific task or question, do not make one up. In a prompt template sent with many requests, the copy above the material belongs to the part that is the same every time, where the cache reuses it, and material that changes with each request never moves above it; say in the analysis that the copy after the material is not cached and costs its tokens on every request.',
    sources: [
      { guide: 'gpt-4-1-prompting', section: 'Prompt Organization', anchor: 'prompt-organization' },
      { guide: 'gpt-4-1-prompting', section: 'Delimiters', anchor: 'delimiters' },
      {
        guide: 'openai-prompt-engineering',
        section: 'Message formatting with Markdown and XML',
        anchor: 'message-formatting-with-markdown-and-xml',
      },
      {
        guide: 'openai-prompt-engineering',
        section: 'Save on cost and latency with prompt caching',
        anchor: 'save-on-cost-and-latency-with-prompt-caching',
      },
    ],
    scope: 'gpt-6.3-astra',
    appliesTo: 'GPT-4.1 models, as OpenAI states the placement',
    note: 'OpenAI gives the placement in its GPT-4.1 Prompting Guide, from its long-context tests on GPT-4.1: instructions at both the beginning and the end of the provided context worked better than either alone, and above worked better than below when they are given once. That guide is marked as archived, and OpenAI\'s guide to GPT-6.3 Astra does not speak to long context, so Prompt Refiner applies the GPT-4.1 guidance to this model. OpenAI\'s current Prompt engineering guide agrees on the single-copy order: instructions first, context near the end.',
  },
];

const RULES_BY_ID = new Map(RULES.map((rule) => [rule.id, rule]));

export function findRule(id: string): PromptRule | undefined {
  return RULES_BY_ID.get(id);
}

export const ALL_RULES: readonly PromptRule[] = RULES;

/** The cross-model techniques. Each model's own guide says to use them alongside it. */
const GENERAL_RULE_IDS = [
  'bp-clear-direct',
  'bp-ordered-steps',
  'bp-give-reason',
  'bp-examples',
  'bp-xml-structure',
  'bp-long-context',
  'bp-role',
  'bp-positive-format',
  'bp-explicit-action',
  'bp-calm-wording',
];

/**
 * The rules from Lance Martin's talk. They hold across models, so every target
 * gets them, after its own model's rules.
 */
const TALK_RULE_IDS = ['talk-try-harder-lines', 'talk-contradictions', 'talk-stable-prefix', 'talk-grader-checks'];

/**
 * "Write the exception into the rule" comes from the Claude Fable 5.2 guide,
 * the only guide that states it. The owner of this tool wants it applied to
 * every target, so it is listed for all of them; for the others the UI says
 * that the rule was written for a different model.
 */
const EXCEPTION_RULE_ID = 'fable-exception-in-rule';

/**
 * Anthropic's cross-model rules that the Gemini 4 target keeps. Google's pages
 * do not cover these points and say nothing against them; the UI says that
 * Anthropic wrote them for Claude. The other cross-model and talk rules are
 * left out of the Gemini 4 target: Google says the same thing in its own words
 * (the gemini-* rule takes their place) or says something different, as with
 * "think very hard" lines, which Google recommends for heavy reasoning, and
 * "say what to do, not what to avoid", where Google's guide shows both.
 */
export const ANTHROPIC_RULES_FOR_GEMINI = ['bp-give-reason', 'bp-ordered-steps', 'bp-explicit-action'] as const;

/**
 * Anthropic's cross-model rules that the GPT-6.3 Astra target keeps: the same
 * three as for Gemini 4, general points of writing a prompt that OpenAI's
 * guide neither covers nor contradicts. The UI says that Anthropic wrote them
 * for Claude. The talk rules and Anthropic's Claude-specific techniques (XML
 * tags, <example> tags, emphasis, role lines) are left out: OpenAI's guide
 * does not speak to them for this model, and the user asked that this target
 * follow OpenAI's guide. Anthropic's document order is left out too, because
 * OpenAI places instructions around long material differently
 * (astra-long-context).
 */
export const ANTHROPIC_RULES_FOR_ASTRA = ['bp-give-reason', 'bp-ordered-steps', 'bp-explicit-action'] as const;

const TARGET_RULE_IDS: Record<TargetModel, string[]> = {
  'claude-fable-5-2': [
    'fable-finish-task',
    'fable-approval-scope',
    EXCEPTION_RULE_ID,
    'fable-earlier-model-lines',
    'fable-no-reasoning-in-reply',
    'fable-code-ownership',
    'fable-progress-updates',
    'fable-readable-report',
    ...TALK_RULE_IDS,
    ...GENERAL_RULE_IDS,
  ],
  'claude-opus-5-5': [
    'opus-finish-task',
    EXCEPTION_RULE_ID,
    'opus-no-think-lines',
    'opus-no-reasoning-in-reply',
    'opus-explore-first',
    'opus-progress-updates',
    'opus-frontend-patterns',
    ...TALK_RULE_IDS,
    ...GENERAL_RULE_IDS,
  ],
  'claude-sonnet-5-5': [
    'sonnet-finish-task',
    EXCEPTION_RULE_ID,
    'sonnet-stay-in-scope',
    'sonnet-ideas-first',
    'sonnet-think-before-json',
    'sonnet-current-facts',
    'sonnet-verify-code',
    'sonnet-progress-updates',
    'sonnet-no-think-less',
    'sonnet-no-reasoning-in-reply',
    ...TALK_RULE_IDS,
    ...GENERAL_RULE_IDS,
  ],
  'claude-haiku-5-5': [
    'haiku-finish-task',
    EXCEPTION_RULE_ID,
    'haiku-verify-code',
    'haiku-search-date',
    'haiku-hold-system-prompt',
    'haiku-no-think-less',
    ...TALK_RULE_IDS,
    ...GENERAL_RULE_IDS,
  ],
  // Built on the generic list: each generic rule that Google's pages cover is
  // replaced by the gemini-* rule that states Google's version of it.
  'gemini-4': [
    'gemini-finish-task',
    EXCEPTION_RULE_ID,
    'gemini-reasoning-lines',
    'gemini-native-tools',
    'gemini-sampling-settings',
    'gemini-static-first',
    'gemini-contradictions',
    'gemini-grader-checks',
    'gemini-precise-direct',
    'gemini-define-terms',
    'gemini-verbosity',
    'gemini-critical-first',
    'gemini-delimiters',
    'gemini-long-context',
    'gemini-examples',
    ...ANTHROPIC_RULES_FOR_GEMINI,
  ],
  // From OpenAI's guide to the model, plus OpenAI's long-material placement
  // from its other prompting pages, the exception rule and three of
  // Anthropic's general rules on points the guide does not cover.
  'gpt-6.3-astra': [
    'astra-finish-task',
    EXCEPTION_RULE_ID,
    'astra-broad-instructions',
    'astra-independent-judgment',
    'astra-progress-updates',
    'astra-writing-for-others',
    'astra-animation',
    'astra-unsupported-modes',
    'astra-long-context',
    ...ANTHROPIC_RULES_FOR_ASTRA,
  ],
  generic: ['bp-finish-task', EXCEPTION_RULE_ID, ...TALK_RULE_IDS, ...GENERAL_RULE_IDS],
};

export function rulesForTarget(target: TargetModel): PromptRule[] {
  return TARGET_RULE_IDS[target].map((id) => {
    const rule = RULES_BY_ID.get(id);
    if (!rule) throw new Error(`Unknown rule id in target list: ${id}`);
    return rule;
  });
}

/** True when the rule's source was written for models other than the target. */
export function isOutsideScope(rule: PromptRule, target: TargetModel): boolean {
  if (rule.scope === 'all') return TARGETS[target].family !== 'claude';
  return rule.scope !== target;
}

/** How the UI says that another maker's pages do not cover a point Anthropic's rule makes. */
const UNCOVERED_BY_MAKER: Record<Exclude<Family, 'claude'>, string> = {
  gemini: "Google's Gemini pages do not cover the point",
  gpt: "OpenAI's guide to this model does not cover the point",
};

/**
 * What the UI says under a rule applied outside its source's scope, or null
 * when the source was written for the target.
 */
export function outsideScopeNote(rule: PromptRule, target: TargetModel): string | null {
  if (!isOutsideScope(rule, target)) return null;
  const { label, family } = TARGETS[target];
  if (rule.id === EXCEPTION_RULE_ID) {
    return `The guide states this rule for another model, not for ${label}. Prompt Refiner applies it to every target as its own rule.`;
  }
  if (family === 'claude') return `The guide states this rule for another Claude model, not for ${label}.`;
  return `Anthropic states this rule for Claude models, not for ${label}. ${UNCOVERED_BY_MAKER[family]}, so Prompt Refiner applies Anthropic's rule.`;
}

/** True when the target's rules include passages of the talk. */
export function usesTalk(target: TargetModel): boolean {
  return rulesForTarget(target).some((rule) => rule.sources.some(isTalkSource));
}

/** Whose models a target is: Anthropic's Claude (with `generic`), Google's Gemini or OpenAI's GPT. */
export type Family = 'claude' | 'gemini' | 'gpt';

/** Who publishes the guidance for each family. */
export const FAMILY_PUBLISHER: Record<Family, Publisher> = {
  claude: 'Anthropic',
  gemini: 'Google',
  gpt: 'OpenAI',
};

export interface TargetInfo {
  label: string;
  family: Family;
  /**
   * The documentation pages whose rules the meta-prompt uses for this target,
   * most specific first. The Claude targets also get the talk-sourced rules,
   * whose supporting pages (CROSS_MODEL_GUIDES) are not listed here.
   */
  guides: GuideId[];
  /**
   * For a target outside Claude: the setting that controls how much that
   * model reasons, named as its maker's page names it. The UI says it is set
   * in the request to that model, because the app's effort control sets only
   * the effort of Claude, which does the refining.
   */
  ownReasoningSetting?: string;
}

export const TARGETS: Record<TargetModel, TargetInfo> = {
  'claude-fable-5-2': {
    label: 'Claude Fable 5.2',
    family: 'claude',
    guides: ['fable-5-2', 'best-practices'],
  },
  'claude-opus-5-5': {
    label: 'Claude Opus 5.5',
    family: 'claude',
    guides: ['opus-5-5', 'best-practices'],
  },
  'claude-sonnet-5-5': {
    label: 'Claude Sonnet 5.5',
    family: 'claude',
    guides: ['sonnet-5-5', 'best-practices'],
  },
  'claude-haiku-5-5': {
    label: 'Claude Haiku 5.5',
    family: 'claude',
    guides: ['haiku-5-5', 'best-practices'],
  },
  'gemini-4': {
    label: 'Gemini 4 (Carbon / Neon / Argon / Hydrogen)',
    family: 'gemini',
    guides: ['gemini-prompting', 'gemini-4-start', 'gemini-migrate', 'gemini-4-neon', 'gemini-4-hydrogen', 'best-practices'],
    // Get started with Gemini 4 › Thinking levels.
    ownReasoningSetting: 'Gemini 4’s thinking_level',
  },
  'gpt-6.3-astra': {
    label: 'GPT-6.3 Astra',
    family: 'gpt',
    guides: ['gpt-6-3-astra', 'openai-prompt-engineering', 'gpt-4-1-prompting', 'best-practices'],
    // Using GPT-6.3 › Migrating from GPT-6.2 Astra names "reasoning effort" as an API setting.
    ownReasoningSetting: 'GPT-6.3 Astra’s reasoning effort',
  },
  generic: {
    label: 'Generic',
    family: 'claude',
    guides: ['best-practices'],
  },
};
