import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;
const MAX_USERS = 200;

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const a = Buffer.from(request.headers.get("authorization") ?? "");
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const admin = createAdminClient();
    const cutoff = Date.now() - MAX_AGE_MS;

    // Page through all users, keeping only old anonymous ones.
    const old: string[] = [];
    const perPage = 1000;
    for (let page = 1; ; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
      if (error) throw error;
      for (const u of data.users) {
        if (u.is_anonymous && new Date(u.created_at).getTime() < cutoff) old.push(u.id);
      }
      if (data.users.length < perPage) break;
    }
    if (old.length > MAX_USERS) console.log(`Cleanup: ${old.length - MAX_USERS} more old anonymous users remain for the next run.`);

    let deletedUsers = 0;
    let skipped = 0;
    for (const id of old.slice(0, MAX_USERS)) {
      const { data: docs, error: docsError } = await admin.from("documents").select("file_path").eq("user_id", id);
      if (docsError) { skipped++; console.error(docsError); continue; }

      const paths = docs.map((d) => d.file_path);
      if (paths.length) {
        const { error } = await admin.storage.from("documents").remove(paths);
        if (error) { skipped++; console.error(error); continue; } // keep the user so files aren't orphaned
      }

      const { error } = await admin.auth.admin.deleteUser(id); // cascades to documents, chunks, chats
      if (error) { skipped++; console.error(error); continue; }
      deletedUsers++;
    }

    return NextResponse.json({ deletedUsers, skipped });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: "Cleanup failed." }, { status: 500 });
  }
}
