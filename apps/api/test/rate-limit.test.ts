import test from "node:test";
import assert from "node:assert/strict";
import { createFixedWindowRateLimiter } from "../src/rate-limit.ts";

test("fixed-window limiter permits the configured request count and reports retry time", () => {
  const limit = createFixedWindowRateLimiter({ maxRequests: 2, windowMs: 60_000 });
  assert.deepEqual(limit("client-a", 1_000), { allowed: true, remaining: 1, retryAfterSeconds: 0 });
  assert.deepEqual(limit("client-a", 2_000), { allowed: true, remaining: 0, retryAfterSeconds: 0 });
  assert.deepEqual(limit("client-a", 3_000), { allowed: false, remaining: 0, retryAfterSeconds: 58 });
  assert.deepEqual(limit("client-a", 61_000), { allowed: true, remaining: 1, retryAfterSeconds: 0 });
});

test("fixed-window limiter isolates keys and bounds attacker-controlled key growth", () => {
  const limit = createFixedWindowRateLimiter({ maxRequests: 1, windowMs: 10_000, maxKeys: 2 });
  assert.equal(limit("a", 100).allowed, true);
  assert.equal(limit("b", 100).allowed, true);
  assert.equal(limit("c", 100).allowed, false);
  assert.equal(limit("c", 10_100).allowed, true);
  assert.equal(limit("d", 10_100).allowed, true);
});

test("fixed-window limiter handles clock rollback by opening a fresh window", () => {
  const limit = createFixedWindowRateLimiter({ maxRequests: 1, windowMs: 1_000 });
  assert.equal(limit("client", 2_000).allowed, true);
  assert.equal(limit("client", 1_000).allowed, true);
});
