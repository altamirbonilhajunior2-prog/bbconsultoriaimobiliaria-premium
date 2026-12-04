import test from "node:test";
import assert from "node:assert/strict";
import { InvalidIptuPeriod, iptuLabel, parseIptuPeriod } from "./property-iptu";

test("monthly and annual IPTU labels follow the selected period", () => {
  assert.equal(iptuLabel(parseIptuPeriod("MENSAL")), "IPTU mensal");
  assert.equal(iptuLabel(parseIptuPeriod("ANUAL")), "IPTU anual");
});

test("old forms preserve the period and old properties have no assumed period", () => {
  assert.equal(parseIptuPeriod(null), undefined);
  assert.equal(parseIptuPeriod(""), null);
  assert.equal(iptuLabel(null), "IPTU");
  assert.equal(iptuLabel(undefined), "IPTU");
});

test("invalid periods are rejected instead of silently changing the classification", () => {
  for (const value of ["TRIMESTRAL", "mensal", "12", new File([], "ANUAL")]) {
    assert.throws(() => parseIptuPeriod(value), InvalidIptuPeriod);
  }
});
