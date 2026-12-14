import { ExternalLink } from 'lucide-react';
import { useId } from 'react';
import { TARGET_MODELS, type TargetModel, isTargetModel } from '../../shared/protocol';
import { FAMILY_PUBLISHER, GUIDES, type GuideId, type Publisher, TALK, TARGETS, usesTalk } from '../../shared/rules';

interface TargetSelectProps {
  value: TargetModel;
  disabled: boolean;
  onChange: (value: TargetModel) => void;
}

const LINK =
  'mr-2 inline-flex items-center gap-1 whitespace-nowrap text-brand-300 underline decoration-brand-300/40 underline-offset-2 hover:text-brand-200';

function GuideLinks({ guides }: { guides: GuideId[] }) {
  return guides.map((guide) => (
    <a key={guide} href={GUIDES[guide].url} target="_blank" rel="noreferrer" className={LINK}>
      {GUIDES[guide].title}
      <ExternalLink size={11} aria-hidden />
    </a>
  ));
}

const byPublisher = (guides: GuideId[], publisher: Publisher) =>
  guides.filter((guide) => GUIDES[guide].publisher === publisher);

/**
 * Which model the refined prompt is written for. The choice decides which
 * prompting guides the meta-prompt takes its rules from; the line under the
 * menu names those guides and links to them. The Claude targets and Generic
 * also get the cross-model rules from Lance Martin's talk, linked last; the
 * Gemini 4 and GPT-6.3 Astra targets take their rules from Google's or
 * OpenAI's pages, plus a few of Anthropic's general rules that those pages do
 * not cover.
 */
export default function TargetSelect({ value, disabled, onChange }: TargetSelectProps) {
  const id = useId();
  const target = TARGETS[value];
  const maker = FAMILY_PUBLISHER[target.family];
  const makerGuides = byPublisher(target.guides, maker);
  const anthropic = byPublisher(target.guides, 'Anthropic');

  return (
    <div className="flex flex-col gap-1.5">
      {/* The select is as wide as its longest option (the Gemini 4 label), so it wraps under the label.
          In the two-column layout it may run past the narrow controls column, above the Refine button;
          in one column it stays within the page. */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <label htmlFor={id} className="text-xs font-medium whitespace-nowrap text-slate-300">
          Target model
        </label>
        <select
          id={id}
          value={value}
          disabled={disabled}
          aria-describedby={`${id}-hint`}
          onChange={(event) => {
            if (isTargetModel(event.target.value)) onChange(event.target.value);
          }}
          className="max-w-full rounded-lg border border-dark-border bg-dark-bg/60 px-2 py-1 text-xs font-medium text-white disabled:cursor-not-allowed disabled:opacity-60 lg:max-w-none"
        >
          {TARGET_MODELS.map((model) => (
            <option key={model} value={model}>
              {TARGETS[model].label}
            </option>
          ))}
        </select>
      </div>

      <p id={`${id}-hint`} className="text-xs text-slate-400">
        {maker !== 'Anthropic' ? (
          <>
            The model you will paste the result into. Its rules come from {maker}&rsquo;s{' '}
            <GuideLinks guides={makerGuides} />
            <span className="mr-1">plus a few general rules from Anthropic&rsquo;s</span>
            <GuideLinks guides={anthropic} />
          </>
        ) : (
          <>
            {value === 'generic'
              ? 'No particular model. Its rules are based on Anthropic’s material:'
              : 'The model you will paste the result into. Its rules come from'}{' '}
            <GuideLinks guides={anthropic} />
          </>
        )}
        {usesTalk(value) && (
          <>
            <span className="mr-1">and the talk</span>
            <a href={TALK.url} target="_blank" rel="noreferrer" className={LINK} title={TALK.speaker}>
              {TALK.title}
              <ExternalLink size={11} aria-hidden />
            </a>
          </>
        )}
      </p>
    </div>
  );
}
