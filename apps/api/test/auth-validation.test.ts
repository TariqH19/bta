import test from "node:test";
import assert from "node:assert/strict";
import { isValidAuthIdentifier, isValidDeviceId, isValidNewPassword, isValidPasswordInput } from "../src/auth-validation.ts";

test("device IDs accept supported installation identifiers and reject unsafe or oversized values", () => {
  assert.equal(isValidDeviceId("bta-web-1234"), true);
  assert.equal(isValidDeviceId("550e8400-e29b-41d4-a716-446655440000"), true);
  assert.equal(isValidDeviceId(""), false);
  assert.equal(isValidDeviceId("device id"), false);
  assert.equal(isValidDeviceId("x".repeat(129)), false);
  assert.equal(isValidDeviceId(null), false);
});

test("authentication identifiers and passwords have bounded input lengths", () => {
  assert.equal(isValidAuthIdentifier("user@example.com"), true);
  assert.equal(isValidAuthIdentifier("  "), false);
  assert.equal(isValidAuthIdentifier("x".repeat(255)), false);
  assert.equal(isValidPasswordInput("p"), true);
  assert.equal(isValidPasswordInput("p".repeat(1025)), false);
  assert.equal(isValidNewPassword("a".repeat(12)), true);
  assert.equal(isValidNewPassword("a".repeat(11)), false);
  assert.equal(isValidNewPassword("a".repeat(1025)), false);
});
