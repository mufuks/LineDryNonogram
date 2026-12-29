export function isContextClosed(ctx: AudioContext): boolean {
  return (ctx.state as string) === 'closed';
}

export function disconnectSafe(node: AudioNode | null | undefined): void {
  if (!node) return;
  try {
    node.disconnect();
  } catch {
    // Ignore already disconnected node
  }
}

export function attachCleanup(
  source: OscillatorNode | AudioBufferSourceNode,
  nodes: AudioNode[],
): void {
  const prev = source.onended;
  source.onended = (ev: Event) => {
    if (typeof prev === 'function') prev.call(source, ev);
    for (const n of nodes) {
      disconnectSafe(n);
    }
  };
}

export function fadeGainDown(param: AudioParam, now: number, fadeSec: number): void {
  const holdParam = param as AudioParam & { cancelAndHoldAtTime?: (time: number) => AudioParam };
  const current = Number.isFinite(param.value) ? Math.max(0.0001, param.value) : 0.0001;
  if (typeof holdParam.cancelAndHoldAtTime === 'function') {
    holdParam.cancelAndHoldAtTime(now);
    if (param.value <= 0.0001) {
      param.setValueAtTime(0.0001, now);
    }
  } else {
    param.cancelScheduledValues(now);
    param.setValueAtTime(current, now);
  }
  param.exponentialRampToValueAtTime(0.0001, now + fadeSec);
}

/** Coordinates fade-out cleanup timers so overlapping stops never leak audio nodes. */
export class DelayedTeardown {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pending: (() => void) | null = null;

  schedule(delayMs: number, cleanup: () => void): void {
    this.flush();
    this.pending = cleanup;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.pending = null;
      cleanup();
    }, delayMs);
  }

  flush(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.pending) {
      const fn = this.pending;
      this.pending = null;
      fn();
    }
  }
}
