import { chromium } from "playwright";

const baseUrl = "https://glados.network";
const checkinUrl = `${baseUrl}/console/checkin`;
const checkinApiUrl = `${baseUrl}/api/user/checkin`;

class CheckinError extends Error {}

function readCookieHeaders() {
  const headers = (process.env.GLADOS_COOKIES ?? "")
    .split(/\r?\n/)
    .map((header) => header.trim())
    .filter(Boolean);

  const singleHeader = process.env.GLADOS_COOKIE?.trim();
  if (headers.length === 0 && singleHeader) {
    headers.push(singleHeader);
  }
  if (headers.length === 0) {
    throw new CheckinError("Set GLADOS_COOKIES or GLADOS_COOKIE.");
  }

  return headers;
}

function parseCookieHeader(header) {
  const normalizedHeader = header.replace(/^\s*cookie\s*:\s*/i, "").trim();
  const cookies = [];

  for (const part of normalizedHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator <= 0) continue;

    const name = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (name && value) cookies.push({ name, value });
  }

  return cookies;
}

async function checkinAccount(browser, cookieHeader) {
  const cookies = parseCookieHeader(cookieHeader).map(({ name, value }) => ({
    name,
    value,
    url: baseUrl,
  }));

  if (cookies.length === 0) {
    throw new CheckinError("The configured Cookie contains no name-value pairs.");
  }

  const context = await browser.newContext();
  try {
    try {
      await context.addCookies(cookies);
    } catch {
      throw new CheckinError("The browser rejected the configured Cookie.");
    }

    const page = await context.newPage();
    const pageResponse = await page.goto(checkinUrl, {
      waitUntil: "domcontentloaded",
      timeout: 60_000,
    });

    const currentUrl = new URL(page.url());
    if (
      currentUrl.hostname !== "glados.network" ||
      currentUrl.pathname !== "/console/checkin"
    ) {
      throw new CheckinError("GLaDOS did not keep the session signed in.");
    }
    if (pageResponse && !pageResponse.ok()) {
      throw new CheckinError("The check-in page returned HTTP " + pageResponse.status() + ".");
    }

    const doneButton = page.getByRole("button", {
      name: "Done for today",
      exact: true,
    });

    const checkinButton = page
      .getByRole("button", { name: /Checkin/i, disabled: false })
      .first();
    await doneButton.or(checkinButton).first().waitFor({
      state: "visible",
      timeout: 180_000,
    });

    if (await doneButton.isVisible()) {
      return "Already checked in today.";
    }

    const [response] = await Promise.all([
      page.waitForResponse(
        (candidate) =>
          candidate.url() === checkinApiUrl &&
          candidate.request().method() === "POST",
        { timeout: 60_000 },
      ),
      checkinButton.click(),
    ]);

    if (!response.ok()) {
      throw new CheckinError(`The check-in request returned HTTP ${response.status()}.`);
    }

    await doneButton.waitFor({ state: "visible", timeout: 30_000 });
    return "Check-in completed.";
  } finally {
    await context.close();
  }
}

function describeAccountError(error) {
  if (error instanceof CheckinError) return error.message;

  const networkCode = error?.message?.match(/\bnet::ERR_[A-Z0-9_]+\b/)?.[0];
  if (networkCode) return "Browser network error (" + networkCode + ").";
  if (error?.name === "TimeoutError") {
    const operation = error.message.match(/^[\w.]+(?=:)/)?.[0];
    return (operation ?? "Browser operation") + " timed out.";
  }

  return "Unexpected browser error.";
}

async function main() {
  const cookieHeaders = readCookieHeaders();
  const proxyServer = process.env.GLADOS_PROXY_SERVER?.trim();
  const browser = await chromium.launch({
    headless: true,
    proxy: proxyServer ? { server: proxyServer } : undefined,
  });

  let failed = 0;
  try {
    for (const [index, cookieHeader] of cookieHeaders.entries()) {
      const account = `[Account ${index + 1}]`;
      try {
        const result = await checkinAccount(browser, cookieHeader);
        console.log(account, result);
      } catch (error) {
        failed += 1;
        console.error(account, describeAccountError(error));
      }
    }
  } finally {
    await browser.close();
  }

  console.log(`Processed ${cookieHeaders.length} account(s). Failed: ${failed}.`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
