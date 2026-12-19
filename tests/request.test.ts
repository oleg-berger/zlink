import { test } from "vitest";
import assert from "node:assert/strict";
import { build, inspect, sizeOf, zats, validAddress } from "../src/request.ts";

// Public reference from librustzcash. Never ship a prefilled mainnet recipient.
const sample = {
  address:
    "zs1z7rejlpsa98s2rrrfkwmaxu53e4ue0ulcrw0h4x5g8jl04tak0d3mm47vdtahatqrlkngh9slya",
  amount: "0.25",
  memo: "Build Weekend",
};
test("ZIP 321 mainnet sample and exact link", () => {
  assert.equal(
    build(sample),
    "zcash:zs1z7rejlpsa98s2rrrfkwmaxu53e4ue0ulcrw0h4x5g8jl04tak0d3mm47vdtahatqrlkngh9slya?amount=0.25&memo=QnVpbGQgV2Vla2VuZA",
  );
  assert.deepEqual(inspect(build(sample)).data, sample);
  assert.ok(validAddress(sample.address));
  assert.equal(validAddress(sample.address.slice(0, -1) + "x"), false);
  assert.equal(build({ ...sample, address: "zs1broken" }), "");
});
test("zatoshis are exact, with positive request amounts only", () => {
  assert.equal(zats("0.00000001"), 1n);
  assert.equal(zats("21000000.00000000"), 2100000000000000n);
  for (const s of [
    "-1",
    ".1",
    "1.",
    "0",
    "1e2",
    "21000000.00000001",
    "1,2",
    "0.123456789",
    "",
  ])
    assert.equal(zats(s), null);
});
test("Unicode text survives a round trip up to 512 bytes", () => {
  for (const memo of [
    "",
    "Қазақша ✓",
    "🧪".repeat(128),
    "Line 1\nLine 2",
    "a&b?c#d",
  ]) {
    const d = { ...sample, memo };
    assert.deepEqual(inspect(build(d)).data, d);
  }
  assert.equal(sizeOf("🧪".repeat(128)), 512);
  assert.equal(build({ ...sample, memo: "🧪".repeat(129) }), "");
});
test("unsupported or malformed links never yield a partial payment", () => {
  const base = "zcash:" + sample.address + "?amount=1";
  for (const suffix of [
    "&amount=3",
    "&address=" + sample.address,
    "&req-extra=x",
    "&memo=AA==",
    "&memo=**",
    "&memo=a",
    "&memo=_w",
    "&address.1=a",
    "&message=test",
    "#fragment",
    "&memo=AB",
  ]) {
    assert.ok(inspect(base + suffix).error, suffix);
  }
  assert.equal(
    inspect("zcash:?amount=1&address=" + sample.address).data?.amount,
    "1",
  );
});

test("both modes reject a valid testnet address and mismatched networks", () => {
  const address =
    "ztestsapling10yy2ex5dcqkclhc7z7yrnjq2z6feyjad56ptwlfgmy77dmaqqrl9gyhprdx59qgmsnyfska2kez";
  assert.equal(build({ ...sample, address }), "");
  assert.ok(inspect("zcash:" + address + "?amount=1").error);
  assert.ok(inspect("zcash:?address=" + address + "&amount=1").error);
  assert.equal(validAddress(address.replace("ztestsapling1", "zs1")), false);
});
