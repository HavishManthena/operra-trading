import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 920 } });
  p.setDefaultTimeout(18000);
  let errors = [];
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  p.on("pageerror", (e) => errors.push(e.message));
  let click = (name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  await p.goto(process.env.URL || "http://localhost:5192");
  await p.locator("canvas,[role=alert]").first().waitFor();
  console.log(await p.locator("body").innerText());
  await p.waitForTimeout(600);
  await p.screenshot({ path: "desktop.png", fullPage: true });
  for (let width of [390, 1440]) {
    await p.setViewportSize({ width, height: 900 });
    await p.waitForTimeout(300);
    if (width === 390)
      await p.screenshot({ path: "mobile.png", fullPage: true });
    for (let name of [
      "Replay",
      "Portfolio",
      "Strategy lab",
      "Companies",
      "Data",
      "Markets",
    ]) {
      await click(name);
      assert.ok(
        await p.evaluate(() => document.body.scrollWidth <= innerWidth),
        name + " overflow",
      );
    }
  }
  await click("Replay");
  await click("Queue order");
  await click("Cancel");
  await click("Queue order");
  await click("Next day →");
  console.log(await p.locator("pre").innerText());
  await p.reload();
  await click("Replay");
  assert.ok((await p.locator("body").innerText()).includes("Cancelled"));
  await click("Markets");
  await click("IBM");
  await p
    .locator("text=/Alpha Vantage · Daily|Saved sessions retained/")
    .first()
    .waitFor();
  console.log((await p.locator("body").innerText()).slice(0, 450), errors);
  await p.locator("text=/Alpha Vantage · Daily/").first().waitFor();
  await p.getByLabel("Chart", { exact: true }).selectOption("Area");
  await p.getByLabel("Study", { exact: true }).selectOption("RSI");
  await p.getByLabel("Compare", { exact: true }).selectOption("0");
  await click("Companies");
  await p.waitForTimeout(2600);
  await click("Company overview · IBM");
  await p.getByText(/latest quarter/).waitFor();
  await p.waitForTimeout(2600);
  await click("income statement");
  await p.locator("tbody tr").first().waitFor();
  await click("Strategy lab");
  await click("Optimize first 70%");
  await p.keyboard.press("Control+k");
  await p.locator(".palette").waitFor();
  console.log(
    "Company overview, statements, studies, comparison and palette passed",
    errors,
  );
  assert.equal(errors.length, 0);
} finally {
  await browser.close();
}
