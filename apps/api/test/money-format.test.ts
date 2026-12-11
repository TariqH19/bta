import test from "node:test";
import assert from "node:assert/strict";
import { formatBaseUnits, parseMajorToMinor, parseMinorUnits } from "../../../packages/shared/src/index";

test("formats fiat minor units without floating-point conversion", () => {
  assert.equal(formatBaseUnits("315705", "EUR", 2, "en-IE"), "EUR 3,157.05");
  assert.equal(formatBaseUnits("123456789012345", "EUR", 2, "en-IE"), "EUR 1,234,567,890,123.45");
});

test("formats ETH wei exactly and trims insignificant trailing zeroes", () => {
  assert.equal(formatBaseUnits("23750000000000000", "ETH", 18, "en-IE", true), "ETH 0.02375");
  assert.equal(formatBaseUnits("1000000000000000000", "ETH", 18, "en-IE", true), "ETH 1");
});

test("supports zero-decimal assets and rejects unsafe inputs", () => {
  assert.equal(formatBaseUnits("123456", "JPY", 0, "en-IE"), "JPY 123,456");
  assert.throws(() => formatBaseUnits(9007199254740992, "EUR", 2), /safe integers/);
  assert.throws(() => formatBaseUnits("1.2", "EUR", 2), /integer string/);
  assert.throws(() => formatBaseUnits("1", "EUR", 31), /Decimals/);
});

test("parses decimal user input into exact minor units without floating point", () => {
  assert.equal(parseMajorToMinor("0.10"), "10");
  assert.equal(parseMajorToMinor("1234567890123.45"), "123456789012345");
  assert.equal(parseMajorToMinor("0.10"), "10");
  assert.equal(parseMajorToMinor("9"), "900");
  assert.throws(() => parseMajorToMinor("1.001"), /decimal places/);
  assert.throws(() => parseMajorToMinor("1e2"), /valid positive decimal/);
  assert.throws(() => parseMajorToMinor("0"), /greater than zero/);
});

test("validates minor-unit API inputs without coercing unsafe numbers", () => {
  assert.equal(parseMinorUnits("123456789012", "999999999999"), "123456789012");
  assert.equal(parseMinorUnits(12345, "100000000000"), "12345");
  assert.equal(parseMinorUnits(9007199254740992, "999999999999"), null);
  assert.equal(parseMinorUnits("01", "100"), null);
  assert.equal(parseMinorUnits("1.2", "100"), null);
  assert.equal(parseMinorUnits("101", "100"), null);
});
