export type RateLimitDecision = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

type WindowState = { startedAt: number; count: number };

export function createFixedWindowRateLimiter(input: {
  maxRequests: number;
  windowMs: number;
  maxKeys?: number;
}) {
  const maxRequests = Math.max(1, Math.floor(input.maxRequests));
  const windowMs = Math.max(1, Math.floor(input.windowMs));
  const maxKeys = Math.max(1, Math.floor(input.maxKeys ?? 10_000));
  const windows = new Map<string, WindowState>();

  return (key: string, now = Date.now()): RateLimitDecision => {
    const normalizedKey = key.slice(0, 512);
    let state = windows.get(normalizedKey);

    if (!state || now - state.startedAt >= windowMs || now < state.startedAt) {
      if (!state && windows.size >= maxKeys) {
        for (const [existingKey, existing] of windows) {
          if (now - existing.startedAt >= windowMs || now < existing.startedAt) {
            windows.delete(existingKey);
          }
        }
      }
      // Fail closed for new keys while the bounded store is full. This prevents
      // attacker-controlled IP/key cardinality from growing memory without limit.
      if (!state && windows.size >= maxKeys) {
        return { allowed: false, remaining: 0, retryAfterSeconds: Math.ceil(windowMs / 1000) };
      }
      state = { startedAt: now, count: 0 };
      windows.set(normalizedKey, state);
    }

    if (state.count >= maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((state.startedAt + windowMs - now) / 1000));
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }

    state.count += 1;
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - state.count),
      retryAfterSeconds: 0
    };
  };
}
