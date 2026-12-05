// The Run button: runs code on Judge0 and returns the result. Nothing is
// saved. (This used to call the public Piston API at emkc.org, which now
// only accepts whitelisted callers.) Requires a signed-in user.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { CORS_HEADERS, json, runCode, RunnerError } from "../_shared/judge0.ts";

const MAX_CODE = 64 * 1024;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS_HEADERS });
  if (req.method !== "POST") return json({ error: "POST only" }, 405);

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") || "" } },
  });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return json({ error: "Sign in to run code" }, 401);

  let body: { language?: string; code?: string; stdin?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Send JSON with language and code" }, 400);
  }
  const { language, code, stdin } = body;
  if (!language || typeof code !== "string") return json({ error: "language and code are required" }, 400);
  if (code.length > MAX_CODE) return json({ error: "The code is too long to run" }, 413);

  try {
    return json(await runCode(language, code, stdin || ""));
  } catch (e) {
    return json({ error: (e as Error).message }, e instanceof RunnerError ? 502 : 500);
  }
});
