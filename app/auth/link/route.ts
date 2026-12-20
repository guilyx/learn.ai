import { NextResponse } from "next/server";
import { verifyEmailLink } from "@/lib/auth/email-code";
import { requestOrigin } from "@/lib/auth/request";

/** One-tap sign-in from the email. */
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("t") ?? "";
  const origin = await requestOrigin();
  const result = token ? await verifyEmailLink(token).catch(() => null) : null;
  if (!result) return NextResponse.redirect(`${origin}/signin?error=link`);
  return NextResponse.redirect(`${origin}${result.isNew ? "/signin/passkey?welcome=1" : "/learn"}`);
}
