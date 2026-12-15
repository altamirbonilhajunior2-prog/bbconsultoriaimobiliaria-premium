import assert from "node:assert/strict";
import test from "node:test";
import { formatAreaOptions, parseAreaOptions, InvalidAreaOptions } from "./property-area-options";

test("duplex options are exact choices, sorted and deduplicated", () => {
  assert.deepEqual(parseAreaOptions("62; 58; 58"), [58, 62]);
  assert.equal(formatAreaOptions([58, 62]), "58 m² e 62 m²");
});
test("decimal commas and Prisma-like decimals are supported", () => {
  assert.deepEqual(parseAreaOptions("58,5; 62.25"), [58.5, 62.25]);
  assert.equal(formatAreaOptions([{ toString: () => "58.50" }, "62.25"]), "58,5 m² e 62,25 m²");
});
test("old forms preserve saved options, while an intentionally blank field clears them", () => {
  assert.equal(parseAreaOptions(null), undefined);
  assert.deepEqual(parseAreaOptions("  "), []);
});
test("empty options allow existing single-area and missing-area displays to remain unchanged", () => {
  assert.equal(formatAreaOptions([]) ?? "310 m²", "310 m²");
  assert.equal(formatAreaOptions(undefined) ?? "Consulte", "Consulte");
});
test("invalid, negative and out-of-range input is rejected rather than silently saved", () => {
  for (const value of ["0", "-58;62", "58;", "58m2;62", "58,62,70", "Infinity", "100000000", "58.123", Array(21).fill("58").join(";")]) {
    assert.throws(() => parseAreaOptions(value), InvalidAreaOptions, value);
  }
});
