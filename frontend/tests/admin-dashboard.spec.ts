import {
  test as base,
  expect,
  type Page,
  type Request,
  type TestInfo,
} from "@playwright/test";

type RouteCase = {
  path: string;
  title: string;
  contentHeading: string;
  activeLink: string;
};

type DiagnosticRecord = {
  consoleErrors: string[];
  pageErrors: string[];
  requestFailures: { method: string; path: string; error: string | null }[];
  requestCancellations: { method: string; path: string; apiRequest: boolean }[];
  pendingApiRequests: Set<Request>;
  apiErrors: { method: string; path: string; status: number }[];
  httpErrors: { method: string; path: string; status: number }[];
};

const adminRoutes: RouteCase[] = [
  {
    path: "/dashboard/admin",
    title: "Overview",
    contentHeading: "Portfolio overview",
    activeLink: "Overview",
  },
  {
    path: "/dashboard/admin/projects",
    title: "Projects",
    contentHeading: "Projects",
    activeLink: "Projects",
  },
  {
    path: "/dashboard/admin/subcontractors",
    title: "Subcontractors",
    contentHeading: "Invite a subcontractor",
    activeLink: "Subcontractors",
  },
  {
    path: "/dashboard/admin/workers",
    title: "Workers",
    contentHeading: "Worker directory",
    activeLink: "Workers",
  },
  {
    path: "/dashboard/admin/attendance",
    title: "Attendance",
    contentHeading: "Attendance Management",
    activeLink: "Attendance",
  },
  {
    path: "/dashboard/admin/daily-reports",
    title: "Daily Reports",
    contentHeading: "Submitted daily reports",
    activeLink: "Daily Reports",
  },
  {
    path: "/dashboard/admin/ai-verification",
    title: "AI Verification Center",
    contentHeading: "AI Verification Center",
    activeLink: "AI Verification Center",
  },
  {
    path: "/dashboard/admin/milestones",
    title: "Milestones",
    contentHeading: "Project milestones",
    activeLink: "Milestones",
  },
  {
    path: "/dashboard/admin/payments",
    title: "Payments",
    contentHeading: "Payment records",
    activeLink: "Payments",
  },
  {
    path: "/dashboard/admin/analytics",
    title: "Analytics",
    contentHeading: "Organization overview",
    activeLink: "Analytics",
  },
  {
    path: "/dashboard/admin/settings",
    title: "Settings",
    contentHeading: "Organization",
    activeLink: "Organization",
  },
  {
    path: "/dashboard/admin/settings/organization",
    title: "Settings",
    contentHeading: "Organization",
    activeLink: "Organization",
  },
  {
    path: "/dashboard/admin/settings/account",
    title: "Settings",
    contentHeading: "Account",
    activeLink: "Account",
  },
  {
    path: "/dashboard/admin/settings/team",
    title: "Settings",
    contentHeading: "Team & Roles",
    activeLink: "Team & Roles",
  },
  {
    path: "/dashboard/admin/settings/security",
    title: "Settings",
    contentHeading: "Security",
    activeLink: "Security",
  },
];

const diagnosticsByPage = new WeakMap<Page, DiagnosticRecord>();

function safePath(url: string): string {
  try {
    return new URL(url).pathname;
  } catch {
    return "[unparseable URL]";
  }
}

function redactSensitiveText(text: string): string {
  return [process.env.E2E_ADMIN_EMAIL, process.env.E2E_ADMIN_PASSWORD]
    .filter((value): value is string => Boolean(value))
    .reduce((safeText, secret) => safeText.replaceAll(secret, "[redacted]"), text);
}

function recordDiagnostics(page: Page): DiagnosticRecord {
  const record: DiagnosticRecord = {
    consoleErrors: [],
    pageErrors: [],
    requestFailures: [],
    requestCancellations: [],
    pendingApiRequests: new Set(),
    apiErrors: [],
    httpErrors: [],
  };
  diagnosticsByPage.set(page, record);

  page.on("console", (message) => {
    if (message.type() === "error") {
      record.consoleErrors.push(redactSensitiveText(message.text()));
    }
  });
  page.on("pageerror", (error) => {
    record.pageErrors.push(redactSensitiveText(error.message));
  });
  page.on("request", (request) => {
    if (safePath(request.url()).startsWith("/api/")) {
      record.pendingApiRequests.add(request);
    }
  });
  page.on("requestfinished", (request) => {
    record.pendingApiRequests.delete(request);
  });
  page.on("requestfailed", (request) => {
    const path = safePath(request.url());
    const error = request.failure()?.errorText ?? null;
    record.pendingApiRequests.delete(request);
    if (error === "net::ERR_ABORTED") {
      record.requestCancellations.push({
        method: request.method(),
        path,
        apiRequest: path.startsWith("/api/"),
      });
    } else {
      record.requestFailures.push({ method: request.method(), path, error });
    }
  });
  page.on("response", (response) => {
    if (response.status() < 400) return;

    const entry = {
      method: response.request().method(),
      path: safePath(response.url()),
      status: response.status(),
    };
    if (entry.path.startsWith("/api/")) {
      record.apiErrors.push(entry);
    } else {
      record.httpErrors.push(entry);
    }
  });

  return record;
}

async function waitForApiRequestsToSettle(page: Page): Promise<void> {
  const record = diagnosticsByPage.get(page);
  if (!record) throw new Error("Admin QA diagnostics were not initialized");

  await expect
    .poll(() => record.pendingApiRequests.size, {
      message: "API requests should finish before route navigation",
      timeout: 10_000,
    })
    .toBe(0);
}

async function signInAsAdmin(page: Page): Promise<void> {
  const email = process.env.E2E_ADMIN_EMAIL;
  const password = process.env.E2E_ADMIN_PASSWORD;

  expect(email, "Admin email is missing from the Playwright environment").toBeTruthy();
  expect(password, "Admin password is missing from the Playwright environment").toBeTruthy();

  await page.goto("/login");
  await page.getByLabel("Work email").fill(email!);
  await page.locator("#login-password").fill(password!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard\/admin\/?$/);
  await waitForApiRequestsToSettle(page);
}

async function assertRoute(page: Page, route: RouteCase): Promise<void> {
  const response = await page.goto(route.path);
  expect(response?.status(), `HTTP status for ${route.path}`).toBe(200);
  await expect(page).toHaveURL(new RegExp(`${route.path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/?$`));

  const main = page.getByRole("main");
  await expect(main).toBeVisible();
  await expect(main.getByText(/^Loading\b/i)).toHaveCount(0);
  await waitForApiRequestsToSettle(page);
  await expect(page.locator(".dashboard-header h1")).toHaveText(route.title);
  await expect(
    main.getByRole("heading", { name: route.contentHeading, exact: true }).first(),
  ).toBeVisible();

  const navigation = page.getByRole("navigation", { name: "admin dashboard" });
  const activeLink = navigation.locator('a[aria-current="page"]');
  await expect(activeLink).toHaveCount(1);
  await expect(activeLink).toContainText(route.activeLink);

  const brokenVisibleImages = await main.locator("img:visible").evaluateAll((images) =>
    images
      .filter((image) => {
        const element = image as HTMLImageElement;
        return element.complete && element.naturalWidth === 0;
      })
      .map((image) => (image as HTMLImageElement).getAttribute("src") ?? "[missing src]"),
  );
  expect(brokenVisibleImages, `Broken visible images on ${route.path}`).toEqual([]);
  await assertNoViewportOverflow(page, route.path);
}

async function assertNoViewportOverflow(page: Page, path: string): Promise<void> {
  const overflow = await page.evaluate(() => ({
    viewportWidth: window.innerWidth,
    documentWidth: document.documentElement.scrollWidth,
    bodyWidth: document.body.scrollWidth,
  }));
  expect(
    overflow.documentWidth,
    `Document has horizontal overflow at ${path}: ${JSON.stringify(overflow)}`,
  ).toBeLessThanOrEqual(overflow.viewportWidth);
  expect(
    overflow.bodyWidth,
    `Body has horizontal overflow at ${path}: ${JSON.stringify(overflow)}`,
  ).toBeLessThanOrEqual(overflow.viewportWidth);
}

async function attachDiagnostics(
  page: Page,
  testInfo: TestInfo,
): Promise<DiagnosticRecord> {
  const record = diagnosticsByPage.get(page) ?? {
    consoleErrors: [],
    pageErrors: [],
    requestFailures: [],
    requestCancellations: [],
    pendingApiRequests: new Set<Request>(),
    apiErrors: [],
    httpErrors: [],
  };
  const serializableRecord = {
    ...record,
    pendingApiRequests: Array.from(record.pendingApiRequests, (request) => ({
      method: request.method(),
      path: safePath(request.url()),
    })),
  };
  await testInfo.attach("admin-dashboard-diagnostics.json", {
    body: Buffer.from(JSON.stringify(serializableRecord, null, 2)),
    contentType: "application/json",
  });
  return record;
}

base.beforeEach(async ({ page }) => {
  recordDiagnostics(page);
  await signInAsAdmin(page);
});

base.afterEach(async ({ page }, testInfo) => {
  const diagnostics = await attachDiagnostics(page, testInfo);
  const apiCancellations = diagnostics.requestCancellations.filter(
    (request) => request.apiRequest,
  );
  console.log(
    `[Admin QA] ${testInfo.title}: console=${diagnostics.consoleErrors.length}, page=${diagnostics.pageErrors.length}, requestFailures=${diagnostics.requestFailures.length}, apiErrors=${diagnostics.apiErrors.length}, httpErrors=${diagnostics.httpErrors.length}, apiPending=${diagnostics.pendingApiRequests.size}, apiCancellations=${JSON.stringify(apiCancellations.map(({ method, path }) => `${method} ${path}`))}`,
  );
  expect(diagnostics.consoleErrors, "Browser console errors").toEqual([]);
  expect(diagnostics.pageErrors, "Uncaught browser errors").toEqual([]);
  expect(diagnostics.requestFailures, "Failed browser requests").toEqual([]);
  expect(diagnostics.apiErrors, "HTTP errors from API requests").toEqual([]);
  expect(diagnostics.httpErrors, "Unexpected non-API HTTP errors").toEqual([]);
  expect(Array.from(diagnostics.pendingApiRequests), "Unsettled API requests").toEqual([]);
  expect(apiCancellations, "API requests aborted during route navigation").toEqual([]);
});

base("all requested Admin routes render with the expected active navigation", async ({ page }) => {
  const headingIssues: string[] = [];
  for (const route of adminRoutes) {
    await base.step(route.path, async () => {
      await assertRoute(page, route);
      const topLevelHeadingCount = await page.getByRole("heading", { level: 1 }).count();
      if (topLevelHeadingCount !== 1) {
        headingIssues.push(`${route.path}: ${topLevelHeadingCount} visible level-one headings`);
      }
    });
  }
  expect(headingIssues, "Each Admin route should have one page-level heading").toEqual([]);
});

base("safe navigation controls, filters, and tabs respond without writes", async ({ page }) => {
  await page.goto("/dashboard/admin");
  await waitForApiRequestsToSettle(page);

  await page.getByRole("button", { name: "Notifications (sample previews)" }).click();
  await expect(page.getByRole("heading", { name: "Notifications", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Close notifications" }).click();

  const verificationTabs = page.getByRole("tablist", {
    name: "Filter verification submissions",
  });
  const allTab = verificationTabs.getByRole("tab", { name: /^All/ });
  await expect(allTab).toHaveAttribute("aria-selected", "true");
  await allTab.press("ArrowRight");
  const needsReviewTab = verificationTabs.getByRole("tab", { name: /^Needs review/ });
  await expect(needsReviewTab).toHaveAttribute("aria-selected", "true");
  await expect(needsReviewTab).toBeFocused();

  const previewButton = page.getByRole("button", { name: /^Open preview for/ }).first();
  await previewButton.click();
  await expect(page.getByRole("heading", { name: "Verification preview" })).toBeVisible();
  await page.getByRole("button", { name: "Understood" }).click();

  await page.getByLabel("Filter projects by status").selectOption("At risk");
  await expect(page.getByLabel("Filter projects by status")).toHaveValue("At risk");
  await page.getByLabel("Filter projects by status").selectOption("All statuses");

  const settingsToggle = page.getByRole("button", { name: "Settings" });
  await settingsToggle.click();
  await expect(page).toHaveURL(/\/dashboard\/admin\/settings\/?$/);
  await expect(settingsToggle).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("main").getByText(/^Loading\b/i)).toHaveCount(0);
  await waitForApiRequestsToSettle(page);
  await page.getByRole("navigation", { name: "admin dashboard" })
    .getByRole("link", { name: "Account" })
    .click();
  await expect(page).toHaveURL(/\/dashboard\/admin\/settings\/account$/);
  await expect(page.getByRole("main").getByRole("heading", { name: "Account", exact: true }))
    .toBeVisible();
  await expect(page.getByRole("main").getByText(/^Loading\b/i)).toHaveCount(0);
  await waitForApiRequestsToSettle(page);
});

base("Admin forms expose labelled fields and validation without submitting", async ({ page }) => {
  const formRoutes = [
    { path: "/dashboard/admin/projects", openProjectForm: true },
    { path: "/dashboard/admin/subcontractors" },
    { path: "/dashboard/admin/milestones" },
    { path: "/dashboard/admin/payments" },
    { path: "/dashboard/admin/settings/organization" },
    { path: "/dashboard/admin/settings/account" },
    { path: "/dashboard/admin/settings/team" },
    { path: "/dashboard/admin/settings/security" },
  ];

  for (const route of formRoutes) {
    await base.step(route.path, async () => {
      await page.goto(route.path);
      await expect(page.getByRole("main").getByText(/^Loading\b/i)).toHaveCount(0);
      await waitForApiRequestsToSettle(page);
      if (route.openProjectForm) {
        await page.getByRole("button", { name: /Create project/ }).click();
        await expect(page.locator("form.project-form")).toBeVisible();
      }

      await expect(page.locator("main form").first()).toBeVisible();
      const forms = await page.locator("main form").evaluateAll((elements) =>
        elements.map((element) => {
          const form = element as HTMLFormElement;
          const fields = Array.from(
            form.querySelectorAll("input, select, textarea"),
          ).map((field) => {
            const control = field as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
            const label =
              Array.from(control.labels ?? [])
                .map((item) => item.innerText.trim())
                .join(" ")
                .trim() ||
              control.getAttribute("aria-label") ||
              control.getAttribute("name") ||
              "";

            return {
              label,
              type:
                control instanceof HTMLInputElement
                  ? control.type
                  : control.tagName.toLowerCase(),
              required: "required" in control && control.required,
            };
          });
          return { fields, validWhenInspected: form.checkValidity() };
        }),
      );

      expect(forms.length, `Forms rendered at ${route.path}`).toBeGreaterThan(0);
      const fields = forms.flatMap((form) => form.fields);
      expect(fields.length, `Form fields rendered at ${route.path}`).toBeGreaterThan(0);
      expect(
        fields.filter((field) => !field.label),
        `Unlabelled form fields at ${route.path}`,
      ).toEqual([]);
      expect(
        fields.filter((field) => field.required).length,
        `Required fields at ${route.path}`,
      ).toBeGreaterThan(0);

      if (route.openProjectForm) {
        expect(
          await page.locator("form.project-form").evaluate((form) =>
            (form as HTMLFormElement).checkValidity(),
          ),
          "An empty project form should fail required-field validation",
        ).toBe(false);
      }
    });
  }

  await page.goto("/dashboard/admin/subcontractors");
  await expect(page.getByRole("main").getByText(/^Loading\b/i)).toHaveCount(0);
  await waitForApiRequestsToSettle(page);
  const subcontractorForm = page.locator("main form").first();
  expect(
    await subcontractorForm.evaluate((form) => (form as HTMLFormElement).checkValidity()),
    "An empty invitation form should fail required-field validation",
  ).toBe(false);
  const emailInput = page.getByLabel("Email address");
  await emailInput.fill("not-an-email");
  expect(
    await emailInput.evaluate((element) => (element as HTMLInputElement).validity.typeMismatch),
    "Email field should report an invalid address without submitting",
  ).toBe(true);
  await emailInput.fill("");
  expect(
    await emailInput.evaluate((element) => (element as HTMLInputElement).validity.valueMissing),
    "An empty required email field should be invalid",
  ).toBe(true);
});

base("mobile Admin routes remain navigable without viewport overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dashboard/admin");
  await waitForApiRequestsToSettle(page);

  const menuButton = page.getByRole("button", { name: "Open navigation menu" });
  await expect(menuButton).toBeVisible();
  await menuButton.click();
  await expect(menuButton).toHaveAttribute("aria-expanded", "true");
  const navigation = page.getByRole("navigation", { name: "admin dashboard" });
  await expect(navigation).toBeVisible();
  await navigation.getByRole("link", { name: "Projects" }).click();
  await expect(page).toHaveURL(/\/dashboard\/admin\/projects$/);
  await expect(menuButton).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("main").getByText(/^Loading\b/i)).toHaveCount(0);
  await waitForApiRequestsToSettle(page);

  const mobilePaths = new Set([
    "/dashboard/admin",
    "/dashboard/admin/projects",
    "/dashboard/admin/subcontractors",
    "/dashboard/admin/payments",
    "/dashboard/admin/analytics",
    "/dashboard/admin/settings/security",
  ]);
  const mobileRoutes = adminRoutes.filter((route) => mobilePaths.has(route.path));

  for (const route of mobileRoutes) {
    await base.step(route.path, async () => {
      if (new URL(page.url()).pathname !== route.path) {
        await page.goto(route.path);
      }
      await expect(page.locator(".dashboard-header h1")).toHaveText(route.title);
      await expect(page.getByRole("main")).toBeVisible();
      await expect(page.getByRole("main").getByText(/^Loading\b/i)).toHaveCount(0);
      await waitForApiRequestsToSettle(page);
      await assertNoViewportOverflow(page, route.path);
    });
  }
});
