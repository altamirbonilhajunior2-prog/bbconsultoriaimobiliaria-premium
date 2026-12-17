import assert from "node:assert/strict";
import test from "node:test";
import { normalizePropertyReference, publicReferenceWhere } from "./property-reference";

test("normalizes case, spaces and pasted whitespace", () => {
  for (const input of ["BBA109", "bba109", " BBA 109 ", "bba\u00a0109\n"]) {
    assert.equal(normalizePropertyReference(input), "BBA109");
  }
});

test("reference lookup is exact and limited to public listings across purposes", () => {
  assert.deepEqual(publicReferenceWhere(" bbc 002 "), {
    published: true,
    code: { equals: "BBC002", mode: "insensitive" },
  });
  assert.equal(publicReferenceWhere("BBA1")?.code.equals, "BBA1");
});

test("empty, invalid and excessive references never become an unfiltered query", () => {
  for (const input of ["", "  ", "../admin", "<script>", "A".repeat(31), "BBA109%", "BBA109' OR 1=1"]) {
    assert.equal(publicReferenceWhere(input), null);
  }
});
