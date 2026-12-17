// Copyright Amazon.com, Inc. or its affiliates. All Rights Reserved.
// SPDX-License-Identifier: Apache-2.0

// E2E suite for @aws/address-form-sdk-js, run the way the README's
// HTML/JavaScript example uses it: a page loads the standalone bundle and its
// stylesheet with tags, marks up a form with data-type="address-form"
// elements, and calls AddressFormSDK.render with an API key. The tests then
// type an address, pick a suggestion and submit the form, as a customer would.
//
// scripts/run-e2e.sh installs Playwright in a temp directory, copies this file
// there, and sets BUNDLE_URL (a CDN folder URL) or BUNDLE_DIR (the
// dist/standalone folder of an `npm pack` tarball, served locally with the
// MapLibre worker files next to the bundle).

import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import path from "node:path";

import { chromium, firefox, webkit } from "playwright";

const REGION = process.env.AWS_REGION ?? "us-east-1";
const BROWSER = process.env.BROWSER ?? "chromium";
const { BUNDLE_URL, BUNDLE_DIR, API_KEY } = process.env;

const ADDRESS_QUERY = "4420 N Lamar Blvd, Austin, TX 78756";
// Suggestions update as each key is typed, so wait for one for the full
// address instead of taking the first that appears.
const EXPECTED_SUGGESTION = /4420 N Lamar Blvd.*Austin/i;

let server;
let browser;
let page;
const pageErrors = [];

/** The page's errors since the last call, for an assertion message. */
function takePageErrors() {
  // Redact API keys, which appear in request URLs as key=<value>.
  const errors = pageErrors.splice(0).map((e) => e.replace(/key=[^&\s'"]+/gi, "key=REDACTED"));
  return errors.length ? ` Page errors: ${errors.join(" | ")}` : "";
}

before(async () => {
  assert.ok(BUNDLE_URL || BUNDLE_DIR, "BUNDLE_URL or BUNDLE_DIR env var must be provided");
  assert.ok(API_KEY, "API_KEY env var must be provided");
  const base = BUNDLE_DIR ? "/dist" : BUNDLE_URL;
  // The README's example, with the API key and region filled in and onSubmit
  // storing the form data for the test to read.
  const html = `<!doctype html><html lang="en"><head>
<meta charset="UTF-8" />
<link rel="stylesheet" href="${base}/address-form-sdk.css" />
</head><body>
<form id="amazon-location-address-form" class="aws-address-form aws-flex-row aws-flex-1">
  <div class="aws-flex-column">
    <input data-type="address-form" name="addressLineOne" data-api-name="suggest" />
    <input data-type="address-form" name="addressLineTwo" />
    <input data-type="address-form" name="city" />
    <input data-type="address-form" name="province" />
    <input data-type="address-form" name="postalCode" />
    <input data-type="address-form" name="country" />
    <div class="aws-flex-row">
      <button data-type="address-form" type="submit">Submit</button>
      <button data-type="address-form" type="reset">Reset</button>
    </div>
  </div>
  <div data-type="address-form" data-map-style="Standard,Light"></div>
</form>
<script src="${base}/address-form-sdk.umd.js"></script>
<script>
  AddressFormSDK.render({
    root: "#amazon-location-address-form",
    apiKey: ${JSON.stringify(API_KEY)},
    region: ${JSON.stringify(REGION)},
    showCurrentCountryResultsOnly: true,
    onSubmit: async (getData) => {
      window.submittedData = await getData({ intendedUse: "SingleUse" });
    },
  });
</script>
</body></html>`;

  // Serve the page over http, bound to loopback only, so requests carry a
  // normal web origin, as they do on a customer's site. With BUNDLE_DIR, also
  // serve the bundle, its stylesheet and the MapLibre worker files.
  server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    if (BUNDLE_DIR && url.pathname.startsWith("/dist/")) {
      const name = path.basename(url.pathname);
      try {
        const body = await readFile(path.join(BUNDLE_DIR, name));
        const type = name.endsWith(".css") ? "text/css" : "application/javascript";
        res.writeHead(200, { "content-type": `${type}; charset=utf-8` });
        res.end(body);
      } catch {
        res.writeHead(404);
        res.end();
      }
    } else {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(html);
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

  // HEADED=1 runs a headed browser. scripts/run-e2e.sh sets it for Firefox on
  // Linux CI, where headless Firefox has no WebGL, which MapLibre needs.
  browser = await { chromium, firefox, webkit }[BROWSER].launch({ headless: process.env.HEADED !== "1" });
  page = await browser.newPage();
  page.on("console", (msg) => {
    if (msg.type() === "error") pageErrors.push(msg.text());
  });
  page.on("pageerror", (error) => pageErrors.push(String(error)));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
});

after(async () => {
  await browser?.close();
  server?.close();
});

test("render shows the address form and its map", async () => {
  const addressInput = page.locator('input[name="addressLineOne"]');
  await addressInput.waitFor({ timeout: 15_000 }).catch(() => {});
  assert.equal(await addressInput.count(), 1, "expected render to show the address field" + takePageErrors());
  await page
    .locator("canvas")
    .first()
    .waitFor({ timeout: 15_000 })
    .catch(() => {});
  assert.ok((await page.locator("canvas").count()) > 0, "expected render to show the map" + takePageErrors());
});

test("typing an address shows suggestions (Suggest)", async () => {
  const addressInput = page.locator('input[name="addressLineOne"]');
  await addressInput.click();
  await addressInput.pressSequentially(ADDRESS_QUERY, { delay: 30 });
  const option = page.locator('[role="option"]', { hasText: EXPECTED_SUGGESTION }).first();
  await option.waitFor({ timeout: 15_000 }).catch(() => {});
  assert.ok((await option.count()) > 0, "expected suggestions for the typed address" + takePageErrors());
});

test("picking a suggestion fills the address fields (GetPlace)", async () => {
  await page.locator('[role="option"]', { hasText: EXPECTED_SUGGESTION }).first().click();
  const city = page.locator('input[name="city"]');
  await page
    .waitForFunction(() => document.querySelector('input[name="city"]')?.value, null, { timeout: 15_000 })
    .catch(() => {});
  const values = await page
    .locator("input")
    .evaluateAll((inputs) => Object.fromEntries(inputs.map((input) => [input.name, input.value])));
  assert.equal(await city.inputValue(), "Austin", "expected the city field to fill" + takePageErrors());
  assert.ok(values.postalCode, "expected the postal code field to fill" + takePageErrors());
  assert.ok(values.province, "expected the province field to fill" + takePageErrors());
});

test("submitting returns the form data with a place ID", async () => {
  await page.locator('button[type="submit"]').click();
  await page.waitForFunction(() => window.submittedData, null, { timeout: 15_000 }).catch(() => {});
  const data = await page.evaluate(() => window.submittedData);
  assert.ok(data, "expected onSubmit to receive the form data" + takePageErrors());
  assert.equal(data.city, "Austin", "expected the submitted city" + takePageErrors());
  assert.ok(data.placeId, "expected the submitted data to include a place ID" + takePageErrors());
});
