import type { BaselineIndex } from "./baseline.ts";
import { evaluateLiveSnapshot } from "./anomaly.ts";
import type { EdgeSignal, EvaluateOptions, LiveSnapshot } from "./types.ts";

/**
 * Turns a stream of live snapshots into one alert when pace first clears the bar.
 * Dropping back under the CS threshold arms the watcher for a later spike.
 */
export class LiveEdgeWatcher {
  private armed = true;
  private readonly index: BaselineIndex;
  private readonly options: EvaluateOptions | undefined;

  constructor(index: BaselineIndex, options?: EvaluateOptions) {
    this.index = index;
    this.options = options;
  }

  push(snapshot: LiveSnapshot): EdgeSignal | null {
    const signal = evaluateLiveSnapshot(this.index, snapshot, this.options);
    if (!signal.actionable) {
      if (signal.csAhead < signal.threshold) this.armed = true;
      return null;
    }
    if (!this.armed) return null;
    this.armed = false;
    return signal;
  }
}
