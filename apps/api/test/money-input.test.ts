import test from "node:test";
import assert from "node:assert/strict";
import { parseMinorUnitInput } from "../src/money-input.js";

test("preserves exact minor-unit strings within configured bounds", () => {
  assert.equal(parseMinorUnitInput("123456789012", "999999999999"), "123456789012");
  assert.equal(parseMinorUnitInput("999999999999", "999999999999"), "999999999999");
  assert.equal(parseMinorUnitInput("1000000000000", "9999999999999"), null);
  assert.equal(parseMinorUnitInput(12345, "100000"), "12345");
});

test("rejects unsafe, fractional, non-canonical and over-limit inputs", () => {
  assert.equal(parseMinorUnitInput(9007199254740992, "999999999999"), null);
  assert.equal(parseMinorUnitInput("01", "100"), null);
  assert.equal(parseMinorUnitInput("1.2", "100"), null);
  assert.equal(parseMinorUnitInput("101", "100"), null);
  assert.equal(parseMinorUnitInput("0", "100"), null);
  assert.equal(parseMinorUnitInput("1", "not-a-limit"), null);
});
