import type { EngineId } from '../shared/engines';
import type { ImageMediaType } from '../shared/protocol';

export interface AttachedImage {
  id: string;
  /** Full data URL, used for the thumbnail and as the source of the upload. */
  dataUrl: string;
  mediaType: ImageMediaType;
}

export type RefineStatus = 'idle' | 'generating' | 'complete' | 'stopped' | 'error';

export interface HistoryItem {
  id: string;
  originalPrompt: string;
  /** The model's raw answer; parseRefineOutput turns it into analysis + prompt. */
  refinedPrompt: string;
  timestamp: number;
  /** The ID of the model that produced it. Absent on items saved by the Gemini-era app. */
  model?: string;
  /**
   * The engine whose API produced it. Absent on items saved before there was
   * a choice: those with a `model` were refined by Anthropic.
   */
  engine?: EngineId;
  /** Ids of the earlier sessions this one was built on. Absent for a fresh refinement. */
  basedOn?: string[];
}
