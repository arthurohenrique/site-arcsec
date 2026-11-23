import type { JourneyVals } from './JourneyMarkup';

export declare class JourneyEngine {
  constructor(onRender: (vals: JourneyVals) => void);
  mount(): void;
  unmount(): void;
  [key: string]: unknown;
}
