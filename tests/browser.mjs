import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN,
});
const failures = [];
mkdirSync("evidence", { recursive: true });
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [320, 740],
    [850, 820],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      reducedMotion: "reduce",
      acceptDownloads: true,
    });
    page.on("pageerror", (e) => failures.push(e.message));
    const url = process.env.APP_URL || "http://127.0.0.1:5173/";
    if (!/^http:\/\/127\.0\.0\.1:\d+\//.test(url))
      throw Error("Use the local demo only");
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async (s) => {
            if (window.deny) throw Error("denied");
            window.testCopy = s;
          },
          readText: async () => {
            throw Error("denied");
          },
        },
      });
    });
    await page.goto(url);
    await page.locator("header").waitFor();
    assert.doesNotMatch(
      await page.locator("body").innerText(),
      /mainnet|testnet/i,
    );
    const button = (name) => page.getByRole("button", { name, exact: true });
    const qr = page.locator("canvas");
    const address =
      "zs1z7rejlpsa98s2rrrfkwmaxu53e4ue0ulcrw0h4x5g8jl04tak0d3mm47vdtahatqrlkngh9slya";
    await page.locator("#first").waitFor();
    assert.equal(await page.locator("#first").inputValue(), "");
    assert.equal(await qr.count(), 0);
    assert.ok(await button("Copy link").isDisabled());
    const snap = async (mode) => {
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "overflow " + width + mode,
      );
      await page.screenshot({
        path: "evidence/" + width + "-" + mode + ".png",
        fullPage: true,
      });
    };
    await page.keyboard.press("Tab");
    assert.ok(
      await page.evaluate(
        () =>
          document.activeElement.matches(":focus-visible") &&
          getComputedStyle(document.activeElement).outlineStyle !== "none",
      ),
    );
    await page.evaluate(() => document.activeElement.blur());
    await page.locator("#first").fill(address);
    await page.locator("#amount").fill("0.25");
    await page.locator("#memo").fill("Build Weekend");
    await qr.waitFor({ timeout: 4000 });
    await snap("create");
    const original = await page.locator("#result").inputValue();
    assert.equal(
      original,
      "zcash:zs1z7rejlpsa98s2rrrfkwmaxu53e4ue0ulcrw0h4x5g8jl04tak0d3mm47vdtahatqrlkngh9slya?amount=0.25&memo=QnVpbGQgV2Vla2VuZA",
    );
    await button("Copy link").click();
    assert.equal(await page.evaluate(() => window.testCopy), original);
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      button("Save QR").click(),
    ]);
    await file.saveAs("evidence/qr-" + width + ".png");
    await button("Inspect").click();
    assert.equal(await page.locator("dd").nth(2).innerText(), "Build Weekend");
    await snap("inspect");
    await page.locator("#first").fill(original + "&amount=1");
    assert.equal(await qr.count(), 0);
    assert.ok(await button("Save QR").isDisabled());
    await snap("error");
    await button("Create").click();
    await button("Clear").click();
    assert.ok(await button("Copy link").isDisabled());
    await snap("empty");
    await page.locator("#first").fill(original.split("?")[0].slice(6));
    assert.equal(await qr.count(), 0);
    await snap("partial");
    await page.locator("#amount").fill("0.00000001");
    await page.locator("#memo").fill("🧪".repeat(128));
    await qr.waitFor();
    await snap("long");
    await page.locator("#memo").fill("🧪".repeat(129));
    assert.equal(await qr.count(), 0);
    await button("Clear").click();
    await page.locator("#first").fill(address);
    await page.locator("#amount").fill("1");
    await page.evaluate(() => {
      window.deny = true;
    });
    await button("Copy link").click();
    await page
      .getByText("Link selected. Copy manually.")
      .waitFor({ timeout: 2000 });
    await button("Paste").click();
    await page.getByText(/Clipboard unavailable/).waitFor({ timeout: 2000 });
    await snap("permission");
    await page.close();
    console.log(width, "passed");
  }
  assert.deepEqual(failures, []);
} finally {
  await browser.close();
}
