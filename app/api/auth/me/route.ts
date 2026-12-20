import { json, route } from "@/lib/server/api";
import { getSession, publicUser } from "@/lib/auth/session";
import { passkeyCount } from "@/lib/auth/users";

export const dynamic = "force-dynamic";

export const GET = route(async () => {
  const s = await getSession();
  if (!s) return json({ user: null }, { headers: { "Cache-Control": "no-store" } });
  return json({ user: publicUser(s.user, await passkeyCount(s.user.id)) }, { headers: { "Cache-Control": "no-store" } });
});
