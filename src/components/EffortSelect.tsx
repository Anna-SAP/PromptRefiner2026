import { useId, useState } from 'react';
import { ENGINE_INFO, type EngineId } from '../../shared/engines';
import type { EffortLevel, TargetModel } from '../../shared/protocol';
import { TARGETS } from '../../shared/rules';

// The wording follows "Calibrate effort" in Anthropic's guide to prompting
// Claude Fable 5.2, the model this app refines with by default: `high` is the
// recommended starting point, `medium` suits everyday work, and effort barely
// changes the length of a reply. That recommendation is Anthropic's, about its
// own model, so the other engines get a hint that claims no more than "slower".
const OPTIONS: { value: EffortLevel; label: string; hint: (engine: EngineId) => string }[] = [
  { value: 'low', label: 'Quick', hint: () => 'Fastest and cheapest, for simple requests.' },
  { value: 'medium', label: 'Balanced', hint: () => 'The everyday default here. Enough for most prompts.' },
  {
    value: 'high',
    label: 'Deep',
    hint: (engine) =>
      engine === 'anthropic'
        ? 'Anthropic’s recommended starting point for Claude Fable 5.2. Noticeably slower.'
        : 'The most thorough of the three. Noticeably slower.',
  },
];

interface EffortSelectProps {
  value: EffortLevel;
  /** The engine that does the refining: effort is its setting. */
  engine: EngineId;
  /** The model the refined prompt is for. It does not change what effort sets, only how the hint says it. */
  target: TargetModel;
  disabled: boolean;
  onChange: (value: EffortLevel) => void;
}

/**
 * How hard the refining model thinks about the rewrite. Each engine has its own
 * name for the setting (Anthropic `effort`, Gemini `thinking_level`, OpenAI
 * `reasoning.effort`); all three take low, medium and high.
 *
 * The line under the buttons says what the selected level means. Pointing at
 * or focusing another level previews its description before choosing it.
 *
 * The selected engine does the refining whatever the target model is, so
 * effort is always that engine's. When the target is a model with a reasoning
 * setting of its own, the last line says so and names it: the user sets that
 * one in the request they send to the target model.
 */
export default function EffortSelect({ value, engine, target, disabled, onChange }: EffortSelectProps) {
  const id = useId();
  const assistant = ENGINE_INFO[engine].assistant;
  const [preview, setPreview] = useState<EffortLevel | null>(null);
  const described = preview ?? value;
  const ownReasoningSetting = TARGETS[target].ownReasoningSetting;

  return (
    <div className="flex flex-col gap-1.5">
      <div
        role="radiogroup"
        aria-label="Thinking effort"
        className="inline-flex self-start rounded-lg border border-dark-border bg-dark-bg/60 p-0.5"
      >
        {OPTIONS.map((option) => {
          const selected = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-describedby={`${id}-${option.value}`}
              disabled={disabled}
              onClick={() => onChange(option.value)}
              onMouseEnter={() => setPreview(option.value)}
              onMouseLeave={() => setPreview(null)}
              onFocus={() => setPreview(option.value)}
              onBlur={() => setPreview(null)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
                selected ? 'bg-dark-border text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {/* All three descriptions share one grid cell, so the cell is as tall as
          the longest and the layout does not move when the visible one changes. */}
      <div className="grid text-xs text-slate-400">
        {OPTIONS.map((option) => (
          <p
            key={option.value}
            id={`${id}-${option.value}`}
            className={`col-start-1 row-start-1 ${option.value === described ? '' : 'invisible'}`}
          >
            <span className="font-medium text-slate-300">
              {option.label} ({option.value})
            </span>
            <span aria-hidden> · </span>
            {option.hint(engine)}
          </p>
        ))}
      </div>

      <p className="text-xs text-slate-500">
        {ownReasoningSetting
          ? `Effort sets how much ${assistant} thinks while it refines your prompt, not how long the result is. ${ownReasoningSetting} is a separate setting in the API request you send to the target model.`
          : `Effort sets how much ${assistant} thinks, not how long the result is.`}
      </p>
    </div>
  );
}
