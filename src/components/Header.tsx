import { History as HistoryIcon, KeyRound, Pencil, RotateCcw, Sparkles } from 'lucide-react';
import { useId } from 'react';
import { ENGINES, ENGINE_INFO, type EngineId, isEngineId } from '../../shared/engines';
import type { AppConfig } from '../../shared/protocol';
import BuildStamp from './BuildStamp';

interface HeaderProps {
  /** The engine that does the refining, and the ID of the model it uses. */
  engine: EngineId;
  model: string;
  /** Which engines can be used; one without a key on the server is listed but cannot be picked. */
  engines: AppConfig['engines'];
  /** True while a refinement runs: the engine it uses cannot change under it. */
  busy: boolean;
  onEngineChange: (engine: EngineId) => void;
  /** Opens the model dialog. Absent when the server does not let the page choose the model. */
  onEditModel?: () => void;
  historyCount: number;
  onReset: () => void;
  onOpenHistory: () => void;
  /** Present only in the browser-only build, where the user supplies the key. It is the selected engine's key. */
  apiKey?: { hasKey: boolean; onOpen: () => void };
}

const MODEL_TAG =
  'min-w-0 rounded-full border border-dark-border bg-dark-surface px-3 py-1 font-mono text-xs text-slate-400';

export default function Header({
  engine,
  model,
  engines,
  busy,
  onEngineChange,
  onEditModel,
  historyCount,
  onReset,
  onOpenHistory,
  apiKey,
}: HeaderProps) {
  const selectId = useId();
  const { label } = ENGINE_INFO[engine];

  return (
    <header className="sticky top-0 z-50 border-b border-dark-border bg-dark-bg/50 px-4 backdrop-blur-md md:px-8">
      {/* One row from lg up. Below that the engine and its model take a second
          row of their own, so they are always in view and never squeeze the buttons. */}
      <div className="flex min-h-20 flex-wrap items-center gap-x-3 gap-y-2 py-3 lg:h-20 lg:flex-nowrap lg:py-0">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="shrink-0 rounded-xl bg-brand-600 p-2 shadow-lg shadow-brand-500/20">
            <Sparkles className="h-6 w-6 text-white" aria-hidden />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold tracking-tight text-white">Prompt Refiner</h1>
            <p className="hidden truncate text-xs text-slate-400 min-[420px]:block">
              Intelligent Prompt Engineering Assistant
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {/* Only where the header has room for it; App shows it below the page on narrower screens. */}
          <BuildStamp className="mr-1 hidden xl:inline" />

          <button
            type="button"
            onClick={onReset}
            title="Clear all and start over"
            className="group flex items-center gap-2 rounded-lg border border-dark-border bg-dark-surface px-3 py-1.5 text-xs font-medium text-slate-400 transition-all hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-400"
          >
            <RotateCcw size={14} className="transition-transform duration-500 group-hover:-rotate-180" aria-hidden />
            <span className="hidden sm:inline">Start Over</span>
            <span className="sr-only sm:hidden">Start over</span>
          </button>

          <button
            type="button"
            onClick={onOpenHistory}
            aria-label={`History, ${historyCount} saved`}
            className="relative flex items-center gap-2 rounded-lg border border-dark-border bg-dark-surface px-3 py-1.5 text-xs font-medium text-slate-400 transition-all hover:border-brand-500/30 hover:bg-brand-500/10 hover:text-brand-300"
          >
            <HistoryIcon size={14} aria-hidden />
            <span className="hidden sm:inline">History</span>
            {historyCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white shadow-sm">
                {historyCount > 99 ? '99+' : historyCount}
              </span>
            )}
          </button>

          {apiKey && (
            <button
              type="button"
              onClick={apiKey.onOpen}
              aria-label={apiKey.hasKey ? `${label} API key: saved. Change it.` : `${label} API key: not set. Add one.`}
              title={apiKey.hasKey ? `${label} API key: saved` : `${label} API key: not set`}
              className={`relative flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all ${
                apiKey.hasKey
                  ? 'border-dark-border bg-dark-surface text-slate-400 hover:border-brand-500/30 hover:bg-brand-500/10 hover:text-brand-300'
                  : 'border-brand-500/50 bg-brand-500/10 text-brand-300 hover:bg-brand-500/20'
              }`}
            >
              <KeyRound size={14} aria-hidden />
              <span className="hidden whitespace-nowrap sm:inline">{apiKey.hasKey ? 'API Key' : 'No API Key'}</span>
              {/* Green dot: this engine's key is saved. Amber "!": it has none. Visible where the label is not. */}
              {apiKey.hasKey ? (
                <span aria-hidden className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full border-2 border-dark-bg bg-green-400" />
              ) : (
                <span
                  aria-hidden
                  className="absolute -top-1.5 -right-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-amber-400 text-[10px] leading-none font-bold text-dark-bg"
                >
                  !
                </span>
              )}
            </button>
          )}
        </div>

        <div className="flex w-full min-w-0 items-center gap-2 lg:w-auto lg:max-w-[28rem] lg:shrink-0 min-[90rem]:max-w-[34rem]">
          {/* Named in words wherever the row has room; always named for screen readers. */}
          <label htmlFor={selectId} className="shrink-0 text-xs font-medium text-slate-400">
            <span className="hidden min-[420px]:inline lg:hidden min-[90rem]:inline">Engine</span>
            <span className="sr-only"> that refines the prompt</span>
          </label>
          <select
            id={selectId}
            value={engine}
            disabled={busy}
            title={
              Object.values(engines).every((status) => status.available)
                ? 'The engine that refines your prompt. This is not the target model.'
                : 'The engine that refines your prompt. This is not the target model. An engine marked “no key” has no API key on this server.'
            }
            onChange={(event) => {
              if (isEngineId(event.target.value)) onEngineChange(event.target.value);
            }}
            className="shrink-0 rounded-lg border border-dark-border bg-dark-surface px-2 py-1.5 text-xs font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {ENGINES.map((id) => (
              // The selected engine stays selectable even without a key, so the menu shows what is selected.
              <option key={id} value={id} disabled={!engines[id].available && id !== engine}>
                {ENGINE_INFO[id].label}
                {engines[id].available ? '' : ' (no key)'}
              </option>
            ))}
          </select>

          {onEditModel ? (
            <button
              type="button"
              onClick={onEditModel}
              disabled={busy}
              title={`${label} model: ${model}. Click to change it.`}
              aria-label={`Powered by ${model}. Change the ${label} model.`}
              className={`${MODEL_TAG} flex items-center gap-1.5 transition-colors hover:border-brand-500/30 hover:text-brand-300 disabled:cursor-not-allowed disabled:opacity-60`}
            >
              {/* On the narrowest phones the words give way to the model ID itself. */}
              <span className="truncate">
                <span className="hidden min-[360px]:inline">Powered by </span>
                {model}
              </span>
              <Pencil size={11} className="shrink-0" aria-hidden />
            </button>
          ) : (
            <span title={`${label} model: ${model}`} className={`${MODEL_TAG} truncate`}>
              <span className="hidden min-[360px]:inline">Powered by </span>
              {model}
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
