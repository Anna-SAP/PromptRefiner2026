import { ExternalLink, KeyRound, ShieldCheck, X } from 'lucide-react';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { ENGINES, ENGINE_INFO, type EngineId, keyLooksLike } from '../../shared/engines';
import { DIRECT_BASE_URLS } from '../lib/mode';

interface ApiKeyDialogProps {
  isOpen: boolean;
  /** The engine whose key this dialog shows, saves and removes: the one selected in the header. */
  engine: EngineId;
  /** Which engines have a key saved in this browser. */
  hasKey: (engine: EngineId) => boolean;
  remembered: boolean;
  onSave: (key: string, remember: boolean) => void;
  onRemove: () => void;
  onClose: () => void;
}

/**
 * Browser-only build: where the user enters their own API key for one engine.
 * Each engine has its own key; this dialog only ever touches the selected
 * engine's. A saved key is never shown again — the field only accepts a
 * replacement.
 */
export default function ApiKeyDialog({ isOpen, engine, hasKey, remembered, onSave, onRemove, onClose }: ApiKeyDialogProps) {
  const [value, setValue] = useState('');
  const [remember, setRemember] = useState(remembered);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setValue('');
    setRemember(remembered);
    inputRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, remembered, onClose]);

  if (!isOpen) return null;

  const info = ENGINE_INFO[engine];
  const saved = hasKey(engine);
  const trimmed = value.trim();
  const looksLike = trimmed ? keyLooksLike(trimmed) : null;
  const wrongEngine = looksLike !== null && looksLike !== engine ? ENGINE_INFO[looksLike].label : null;
  const others = ENGINES.filter((other) => other !== engine);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!trimmed) return;
    onSave(trimmed, remember);
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div aria-hidden onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />

      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="api-key-title"
        onSubmit={handleSubmit}
        className="relative max-h-full w-full max-w-md overflow-y-auto rounded-2xl border border-dark-border bg-dark-surface p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="flex items-center gap-2 text-slate-100">
            <KeyRound className="h-5 w-5 text-brand-400" aria-hidden />
            <h2 id="api-key-title" className="text-lg font-semibold">
              {info.label} API Key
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

        <p className="mb-3 text-sm leading-relaxed text-slate-400">
          This page has no server of its own. With {info.label} selected, it calls the {info.label} API straight from
          your browser, using your {info.label} key.
        </p>

        <p
          role="status"
          className={`mb-4 flex items-center gap-2 text-sm font-medium ${saved ? 'text-green-400' : 'text-amber-400'}`}
        >
          <span aria-hidden className={`h-2 w-2 rounded-full ${saved ? 'bg-green-400' : 'bg-amber-400'}`} />
          {saved
            ? `Set: your ${info.label} key is saved ${remembered ? 'on this device' : 'until this tab closes'}.`
            : `Not set: no ${info.label} key is saved in this browser.`}
        </p>

        <label htmlFor="api-key-input" className="mb-1.5 block text-xs font-medium text-slate-300">
          {saved ? `Replace the saved ${info.label} key` : `Your ${info.label} API key`}
        </label>
        <input
          ref={inputRef}
          id="api-key-input"
          type="password"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={saved ? 'A key is saved. Paste a new one to replace it.' : info.keyPlaceholder}
          autoComplete="off"
          spellCheck={false}
          className="w-full rounded-lg border border-dark-border bg-dark-bg/60 px-3 py-2 font-mono text-sm text-slate-200 placeholder-slate-600 outline-none focus:border-brand-500/60"
        />
        {wrongEngine && (
          <p className="mt-1.5 text-xs text-amber-400">
            This looks like a key for {wrongEngine}, and it would be saved as your {info.label} key. Check that it is the
            right one, or close this and select {wrongEngine} first.
          </p>
        )}

        <label className="mt-4 flex items-start gap-2.5 text-sm text-slate-300">
          <input
            type="checkbox"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
            className="mt-0.5 h-4 w-4 accent-brand-500"
          />
          <span>
            Remember on this device
            <span className="block text-xs text-slate-500">
              Off: the key is forgotten when you close this tab. Leave it off on a shared computer.
            </span>
          </span>
        </label>

        <p className="mt-4 flex items-start gap-2 rounded-lg border border-dark-border bg-dark-bg/40 p-3 text-xs leading-relaxed text-slate-400">
          <ShieldCheck size={14} className="mt-0.5 shrink-0 text-green-400" aria-hidden />
          <span>
            The key is stored only in this browser and sent only to the {info.label} API ({new URL(DIRECT_BASE_URLS[engine] ?? info.baseUrl).host}).{' '}
            {info.billing}
          </span>
        </p>

        <p className="mt-3 text-xs text-slate-500">
          Each engine has its own key.{' '}
          {others.map((other) => `${ENGINE_INFO[other].label}: ${hasKey(other) ? 'saved' : 'not set'}`).join(' · ')}.
          Select an engine at the top of the page to manage its key.
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <a
            href={info.keysUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 text-xs text-brand-400 hover:text-brand-300"
          >
            Get your {info.label} API key
            <ExternalLink size={12} aria-hidden />
          </a>
          <div className="flex gap-2">
            {saved && (
              <button
                type="button"
                onClick={onRemove}
                className="rounded-lg border border-red-900/40 px-3 py-2 text-sm font-medium text-red-400 transition-colors hover:bg-red-950/30"
              >
                Remove {info.label} key
              </button>
            )}
            <button
              type="submit"
              disabled={!trimmed}
              className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-500 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
            >
              Save key
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
