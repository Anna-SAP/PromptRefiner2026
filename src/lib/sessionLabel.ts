import { ENGINE_INFO, isEngineId } from '../../shared/engines';
import type { HistoryItem } from '../types';

/** How a saved session's time is shown wherever sessions are listed. */
export const sessionDateFormat = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** The text a saved session is recognised by: its draft, or a stand-in when it had none. */
export function sessionTitle(item: HistoryItem): string {
  return item.originalPrompt.trim() || 'Image only request';
}

/**
 * Which engine and model refined a saved session, as "OpenAI · gpt-6.3-astra".
 *
 * An entry saved before engines could be chosen has a model and no engine;
 * Anthropic was the only engine then, so it is labelled as such. An entry from
 * the Gemini-era app has neither, and null is returned: what refined it was
 * never recorded.
 */
export function sessionEngine(item: Pick<HistoryItem, 'engine' | 'model'>): string | null {
  if (!item.model) return isEngineId(item.engine) ? ENGINE_INFO[item.engine].label : null;
  const engine = isEngineId(item.engine) ? item.engine : 'anthropic';
  return `${ENGINE_INFO[engine].label} · ${item.model}`;
}
