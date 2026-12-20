import { Cpu, ExternalLink, X } from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { ENGINE_INFO, type EngineId, isModelId } from '../../shared/engines';

interface ModelDialogProps {
  isOpen: boolean;
  engine: EngineId;
  /** The model ID in use now. */
  model: string;
  /** The model ID used when the user has not typed one. */
  defaultModel: string;
  /** Called with the new model ID; an empty string means "back to the default". */
  onSave: (model: string) => void;
  onClose: () => void;
}

/**
 * Where the user changes which of the selected engine's models does the
 * refining. The ID is kept per engine and sent as typed; whether the model
 * exists is for the engine's API to say.
 */
export default function ModelDialog({ isOpen, engine, model, defaultModel, onSave, onClose }: ModelDialogProps) {
  const [value, setValue] = useState(model);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setValue(model);
    inputRef.current?.focus();
    inputRef.current?.select();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, model, onClose]);

  if (!isOpen) return null;

  const info = ENGINE_INFO[engine];
  const trimmed = value.trim();
  const invalid = trimmed.length > 0 && !isModelId(trimmed);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (invalid) return;
    onSave(trimmed);
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div aria-hidden onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="model-dialog-title"
        onSubmit={handleSubmit}
        className="relative max-h-full w-full max-w-md overflow-y-auto rounded-2xl border border-dark-border bg-dark-surface p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="flex items-center gap-2 text-slate-100">
            <Cpu className="h-5 w-5 text-brand-400" aria-hidden />
            <h2 id="model-dialog-title" className="text-lg font-semibold">
              {info.label} model
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mt-1 -mr-1 rounded-lg p-2 text-slate-400 transition-colors hover:bg-dark-bg hover:text-white"
          >
            <X size={18} aria-hidden />
          </button>
        </div>

        <p className="mb-4 text-sm leading-relaxed text-slate-400">
          The {info.label} model that refines your prompt. It is separate from the target model under the draft, which
          is the model you will paste the result into.
        </p>

        <label htmlFor="model-id-input" className="mb-1.5 block text-xs font-medium text-slate-300">
          Model ID
        </label>
        <input
          ref={inputRef}
          id="model-id-input"
          type="text"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={defaultModel}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-invalid={invalid}
          aria-describedby="model-id-hint"
          className="w-full rounded-lg border border-dark-border bg-dark-bg/60 px-3 py-2 font-mono text-sm text-slate-200 placeholder-slate-600 outline-none focus:border-brand-500/60"
        />
        <p id="model-id-hint" className={`mt-1.5 text-xs ${invalid ? 'text-red-400' : 'text-slate-500'}`}>
          {invalid
            ? 'A model ID has no spaces: letters, digits and . _ : @ / - only.'
            : `Default: ${defaultModel}. Leave the field empty to use it.`}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <a
            href={info.modelsUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 text-xs text-brand-400 hover:text-brand-300"
          >
            {info.label} model IDs
            <ExternalLink size={12} aria-hidden />
          </a>
          <div className="flex gap-2">
            {model !== defaultModel && (
              <button
                type="button"
                onClick={() => onSave('')}
                className="rounded-lg border border-dark-border px-3 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-dark-bg"
              >
                Use default
              </button>
            )}
            <button
              type="submit"
              disabled={invalid}
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-500 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
            >
              Save model
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
