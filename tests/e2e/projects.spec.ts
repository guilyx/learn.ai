import fs from "node:fs";
import path from "node:path";
import { test, expect, type Page } from "@playwright/test";
import { emailSignIn, uniqueEmail } from "./helpers";

const CHAPTER = "learning-from-examples";

/** The project's exercises in order, with their solutions, straight from the lesson file. */
function solutions(chapter: string) {
  const src = fs.readFileSync(path.join("content", "chapters", chapter, "project.mdx"), "utf8");
  const re = /```python (exercise|solution)[^\n]*\n([\s\S]*?)\n```/g;
  const out: { starter: string; solution: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    if (m[1] === "exercise") out.push({ starter: m[2]!, solution: "" });
    else if (out.length) out[out.length - 1]!.solution = m[2]!;
  }
  return out;
}

const keysOn = (page: Page) => page.locator("li[data-key]").evaluateAll((els) => els.map((e) => e.getAttribute("data-key")!));
const setCode = (page: Page, codes: Record<string, string>) =>
  page.evaluate((c) => Object.entries(c).forEach(([k, v]) => localStorage.setItem(`learnai:code:${k}`, v)), codes);
const api = (page: Page, p: string) => page.evaluate((u) => fetch(u).then(async (r) => ({ status: r.status, json: await r.json().catch(() => null) })), p);

test("projects: check every milestone in the browser, hand it in, hand it in again; admin sees it", async ({ browser }) => {
  test.setTimeout(240_000);
  const email = uniqueEmail("builder");
  const page = await browser.newPage();
  await emailSignIn(page, email);

  await page.goto(`/projects/${CHAPTER}`);
  const keys = await keysOn(page);
  const sol = solutions(CHAPTER);
  expect(keys).toHaveLength(sol.length);

  // Solve every milestone but the last.
  await setCode(page, Object.fromEntries(keys.slice(0, -1).map((k, i) => [k, sol[i]!.solution])));
  await page.reload();
  await page.getByRole("button", { name: "Check all milestones" }).click();
  // First run downloads Python, so allow time.
  await expect(page.getByText(`${sol.length - 1} of ${sol.length} milestones pass`)).toBeVisible({ timeout: 150_000 });
  await expect(page.locator(`li[data-key="${keys.at(-1)}"]`)).toHaveAttribute("data-state", "fail");

  await page.getByPlaceholder("What surprised you?").fill("Scaling mattered more than k.");
  await page.getByRole("button", { name: "Hand it in" }).click();
  await expect(page.getByText("✓ Handed in.")).toBeVisible();
  const first = (await api(page, `/api/projects/${CHAPTER}`)).json.submission;
  expect(first.passed).toBe(sol.length - 1);
  expect(first.total).toBe(sol.length);
  expect(first.version).toBe(1);
  expect(first.reflection).toBe("Scaling mattered more than k.");
  expect(first.milestones.at(-1).passed).toBe(false);
  expect(first.milestones.at(-1).message).toBeTruthy();
  expect(first.milestones[0].code).toBe(sol[0]!.solution);

  // Your projects: chapter 1 shows as handed in.
  await page.goto("/projects");
  await expect(page.getByRole("link", { name: /Chapter 1.*Handed in/ })).toBeVisible();

  // Fix the last one, check again, hand in again: every milestone passes, the chapter is done.
  await page.goto(`/projects/${CHAPTER}`);
  await setCode(page, { [keys.at(-1)!]: sol.at(-1)!.solution });
  await page.reload();
  await page.getByRole("button", { name: "Check all milestones" }).click();
  await expect(page.getByText("Every milestone passes")).toBeVisible({ timeout: 150_000 });
  await page.getByRole("button", { name: "Hand it in again" }).click();
  await expect(page.getByText("Every milestone passed. Chapter done.")).toBeVisible();
  const second = (await api(page, `/api/projects/${CHAPTER}`)).json.submission;
  expect(second.passed).toBe(sol.length);
  expect(second.version).toBe(2);
  await expect.poll(async () => Object.keys((await api(page, "/api/progress")).json.completed)).toContain(`${CHAPTER}/project`);

  // A key that isn't part of this project is refused.
  const bad = await page.evaluate(
    (c) =>
      fetch(`/api/projects/${c}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reflection: "", milestones: [{ key: "other/lesson:abc", code: "x", passed: true }] }),
      }).then((r) => r.status),
    CHAPTER,
  );
  expect(bad).toBe(409);

  // Exercise checks in the lesson feed the admin's pass rates.
  await page.evaluate(
    ([c, k]) =>
      fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          events: [
            { kind: "exercise_fail", lessonId: `${c}/project`, step: 2, detail: k },
            { kind: "exercise_pass", lessonId: `${c}/project`, step: 2, detail: k },
            { kind: "solution_view", lessonId: `${c}/project`, step: 3, detail: k },
          ],
        }),
      }),
    [CHAPTER, keys[0]!] as const,
  );

  // The admin: overview, milestone stats, the hand-in with its code and note.
  const admin = await browser.newPage();
  await emailSignIn(admin, "admin@example.com");
  await admin.goto("/admin/projects");
  await expect(admin.getByRole("link", { name: /Learning from examples|fruit|Chapter 1/i }).first()).toBeVisible();
  await admin.goto(`/admin/projects/${CHAPTER}`);
  await expect(admin.getByRole("table").first()).toContainText("Measure distance");
  const row = admin.getByRole("link", { name: email });
  await expect(row).toBeVisible();
  await row.click();
  await expect(admin.getByText("Scaling mattered more than k.")).toBeVisible();
  await expect(admin.getByText(`${sol.length}/${sol.length}`).first()).toBeVisible();

  // Learners can't open the admin pages, nor someone else's hand-in.
  const other = await browser.newPage();
  await emailSignIn(other, uniqueEmail("nosy"));
  const status = await other.evaluate((u) => fetch(u).then((r) => r.status), admin.url().replace(/^https?:\/\/[^/]+/, ""));
  expect(status).toBe(404);
  expect((await api(other, `/api/projects/${CHAPTER}`)).json.submission).toBeNull();
});
