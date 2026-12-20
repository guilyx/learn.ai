import { z } from "zod";
import { body, json, route } from "@/lib/server/api";
import { assertSameOrigin } from "@/lib/auth/request";
import { requireUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/auth/rate-limit";
import { getSubmission, submitProject } from "@/lib/projects";

type Ctx = { params: Promise<{ chapter: string }> };

/** Your latest submission for this project (or null). */
export const GET = route(async (_req: Request, ctx: Ctx) => {
  const { user } = await requireUser();
  const { chapter } = await ctx.params;
  return json({ submission: await getSubmission(user.id, chapter) }, { headers: { "Cache-Control": "no-store" } });
});

const input = z.object({
  milestones: z
    .array(
      z.object({
        key: z.string().max(200),
        code: z.string().max(100_000, "One milestone's code is too long to hand in."),
        passed: z.boolean(),
        message: z.string().max(2000).nullable().optional(),
      }),
    )
    .min(1)
    .max(20),
  reflection: z.string().max(2000, "Keep the reflection under 2,000 characters."),
});

/** Hand in (or hand in again). */
export const POST = route(async (req: Request, ctx: Ctx) => {
  await assertSameOrigin();
  const { user } = await requireUser();
  await rateLimit(`project-submit:${user.id}`, 30, 60 * 60);
  const { chapter } = await ctx.params;
  const submission = await submitProject(user.id, chapter, await body(req, input));
  return json({ ok: true, submission });
});
