import { expect, test, type Page } from "@playwright/test";

const PHRASE = "pack my box with five dozen liquor jugs";

const publicRoutes = ["/", "/demo", "/login", "/signup", "/forgot-password", "/privacy"];

function watchConsole(page: Page) {
  const problems: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(m.text());
  });
  page.on("pageerror", (e) => problems.push(String(e)));
  return problems;
}

async function overflow(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

async function backendUp(page: Page) {
  try {
    const res = await page.request.get("/api/v1/auth/csrf-token", { timeout: 5000 });
    return res.ok();
  } catch {
    return false;
  }
}

async function typePhrase(page: Page) {
  const input = page.getByLabel("Type the phrase above");
  await input.click();
  await input.fill("");
  await page.keyboard.type(PHRASE, { delay: 80 });
}

test.describe("public pages", () => {
  for (const route of publicRoutes) {
    test(`${route} renders without errors or sideways scroll`, async ({ page }) => {
      const problems = watchConsole(page);
      await page.goto(route, { waitUntil: "networkidle" });
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      expect(problems).toEqual([]);
    });
  }

  test("an unknown address gets the not-found page", async ({ page }) => {
    const res = await page.goto("/no-such-page");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("link", { name: /home|back/i }).first()).toBeVisible();
  });
});

test.describe("protected pages", () => {
  for (const route of ["/dashboard", "/dashboard/settings", "/admin"]) {
    test(`${route} sends a visitor to sign in`, async ({ page }) => {
      await page.goto(route);
      await expect(page).toHaveURL(/\/login\?redirect=/);
    });

    test(`${route} does not trust a forged cookie`, async ({ page, context, baseURL }) => {
      await context.addCookies([
        { name: "access_token_cookie", value: "not.a.token", url: baseURL! },
        { name: "session_id", value: "forged", url: baseURL! },
      ]);
      await page.goto(route);
      await expect(page).toHaveURL(/\/login\?redirect=/);
    });
  }
});

test.describe("with the API running", () => {
  test("the demo enrols a rhythm and checks it", async ({ page }) => {
    test.skip(!(await backendUp(page)), "API is not reachable");
    await page.goto("/demo", { waitUntil: "networkidle" });
    for (let i = 0; i < 3; i += 1) {
      await typePhrase(page);
      await page.getByRole("button", { name: /next sample|save|enrol/i }).first().click();
      await page.waitForTimeout(700);
    }
    await typePhrase(page);
    await page.getByRole("button", { name: /check|try/i }).first().click();
    await expect(page.getByText(/signed in|declined|a code/i).first()).toBeVisible({ timeout: 15_000 });
  });

  test("sign up, sign in by rhythm, change the email, delete the account", async ({ page }) => {
    test.skip(!(await backendUp(page)), "API is not reachable");
    const problems = watchConsole(page);
    const stamp = Date.now().toString(36);
    const username = `e2e_${stamp}`;
    const password = `E2e${stamp}!9xZ`;

    await page.goto("/signup", { waitUntil: "networkidle" });
    await page.fill("#username", username);
    await page.fill("#email", `${username}@example.com`);
    await page.fill("#password", password);
    await page.getByRole("button", { name: /continue/i }).first().click();
    for (let i = 0; i < 3; i += 1) {
      await typePhrase(page);
      await page.getByRole("button", { name: /next sample|create account/i }).click();
      await page.waitForTimeout(700);
    }
    await expect(page.getByText("Account created")).toBeVisible({ timeout: 20_000 });

    await page.goto("/login", { waitUntil: "networkidle" });
    await page.fill("#username", username);
    await page.fill("#password", password);
    await page.getByRole("button", { name: "Continue" }).click();
    await typePhrase(page);
    await page.getByRole("button", { name: "Sign in" }).last().click();
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 });
    expect(await overflow(page)).toBeLessThanOrEqual(0);

    await page.goto("/dashboard/settings", { waitUntil: "networkidle" });
    await page.fill("#email", `changed_${stamp}@example.com`);
    await page.getByRole("button", { name: "Save email" }).click();
    await expect(page.getByText(/updated successfully/i)).toBeVisible();

    await page.goto("/privacy", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Delete my account" }).click();
    await page.fill("#erase-password", password);
    await page.getByRole("button", { name: "Delete it" }).click();
    await expect(page).toHaveURL(/\/$/, { timeout: 20_000 });

    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login\?redirect=/);
    // The only errors allowed are the ones the browser logs for a refused request.
    expect(problems.filter((p) => !/status of 40[13]/.test(p))).toEqual([]);
  });
});
