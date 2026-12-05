// Submit a task: the server runs the student's code and records the
// result, so the output can't be forged from the browser.
//
// POST { task_id, code }  with the student's session (Authorization header)
// -> { submission, run }
//
// Checks: signed in, account approved, task exists, task not in a paid
// module the student can't open, one attempt per task. The row is
// inserted with the service role; the grade_submission trigger grades it
// and award_submission_points awards the points, as before.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { CORS_HEADERS, gradedOutput, json, runCode, RunnerError } from "../_shared/judge0.ts";

const MAX_CODE = 64 * 1024;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") || "" } },
  });
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  const { data: { user } } = await asUser.auth.getUser();
  if (!user) return json({ error: "Sign in to submit" }, 401);

  let body: { task_id?: string; code?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Send JSON with task_id and code" }, 400);
  }
  const { task_id, code } = body;
  if (!task_id || typeof code !== "string") return json({ error: "task_id and code are required" }, 400);
  if (code.length > MAX_CODE) return json({ error: "The code is too long to submit" }, 413);

  const { data: profile } = await admin.from("profiles").select("status").eq("id", user.id).maybeSingle();
  if (profile?.status !== "approved") {
    return json({ error: "Your account is waiting for approval, so you can't submit yet." }, 403);
  }

  const { data: task } = await admin.from("tasks").select("id, language").eq("id", task_id).maybeSingle();
  // 400, not 404: the page treats 404 as "function not deployed".
  if (!task) return json({ error: "That task doesn't exist" }, 400);

  const { data: open, error: openErr } = await admin.rpc("task_open_to", { p_user: user.id, p_task: task_id });
  if (openErr) return json({ error: `Couldn't check access: ${openErr.message}` }, 500);
  if (!open) return json({ error: "This task is in a paid module. Upgrade your plan to submit it." }, 403);

  const { data: existing } = await admin
    .from("submissions")
    .select("id")
    .eq("user_id", user.id)
    .eq("task_id", task_id)
    .maybeSingle();
  if (existing) return json({ error: "You've already submitted this task. Each task allows one attempt." }, 409);

  // If the runner is down, save nothing: a failed row would use up the
  // student's only attempt for something that wasn't their fault.
  let run;
  try {
    run = await runCode(task.language, code);
  } catch (e) {
    const msg = (e as Error).message;
    return json({ error: `${msg} Nothing was submitted, so your attempt is still available.` }, e instanceof RunnerError ? 502 : 500);
  }

  const { data: submission, error: insErr } = await admin
    .from("submissions")
    .insert({ user_id: user.id, task_id, code, language: task.language, output: gradedOutput(run) })
    .select("*")
    .single();
  if (insErr) {
    const dup = insErr.code === "23505";
    return json(
      { error: dup ? "You've already submitted this task. Each task allows one attempt." : insErr.message },
      dup ? 409 : 500,
    );
  }

  return json({ submission, run });
});
