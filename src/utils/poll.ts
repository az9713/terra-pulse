interface PollOptions {
  intervalMs: number;
  maxBackoffMultiplier?: number; // default 4
}

/**
 * Smart poll loop — mirrors WorldMonitor's refresh-scheduler pattern.
 * - Exponential backoff on errors (2× per failure, capped at maxBackoffMultiplier × base)
 * - Tab-pause: skips ticks while document is hidden
 * - Returns a stop() function to cancel
 */
export function startPollLoop(
  fn: () => Promise<void>,
  options: PollOptions,
): () => void {
  const { intervalMs, maxBackoffMultiplier = 4 } = options;
  let failures = 0;
  let stopped = false;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  let isFirst = true;

  const tick = async () => {
    if (stopped) return;

    // Skip visibility check on first run — always fetch initial data
    if (!isFirst && document.visibilityState === 'hidden') {
      schedule(intervalMs);
      return;
    }
    isFirst = false;

    try {
      await fn();
      failures = 0;
    } catch (err) {
      failures++;
      console.warn('[poll] error', err);
    }

    if (!stopped) {
      const backoff = Math.min(failures, Math.log2(maxBackoffMultiplier));
      const nextMs = intervalMs * Math.pow(2, backoff);
      schedule(nextMs);
    }
  };

  const schedule = (ms: number) => {
    timeoutId = setTimeout(tick, ms);
  };

  // Resume on tab focus — immediate tick after being hidden
  const onVisible = () => {
    if (document.visibilityState === 'visible' && !stopped) {
      if (timeoutId !== null) clearTimeout(timeoutId);
      timeoutId = setTimeout(tick, 150); // small stagger to avoid thundering herd
    }
  };
  document.addEventListener('visibilitychange', onVisible);

  // First run immediately — always fires regardless of tab visibility
  tick();

  return () => {
    stopped = true;
    if (timeoutId !== null) clearTimeout(timeoutId);
    document.removeEventListener('visibilitychange', onVisible);
  };
}
