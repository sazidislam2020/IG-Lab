// Runs code on Judge0. Shared by execute-code (the Run button) and
// submit-task (grading). JUDGE0_URL defaults to the free public instance;
// point it at a self-hosted Judge0 or RapidAPI later without code changes.
// When JUDGE0_KEY is set it is sent the RapidAPI way.

const JUDGE0_URL = (Deno.env.get("JUDGE0_URL") || "https://ce.judge0.com").replace(/\/$/, "");
const JUDGE0_KEY = Deno.env.get("JUDGE0_KEY") || "";
const JUDGE0_HOST = Deno.env.get("JUDGE0_HOST") || "";

// Judge0 CE language ids.
export const LANGUAGE_IDS: Record<string, number> = {
  javascript: 93, // Node.js 18.15.0
  python: 100,    // Python 3.12.5
  java: 91,       // JDK 17.0.6
  c: 103,         // GCC 14.1.0
  cpp: 105,       // G++ 14.1.0
};

// "python-data" (pandas, numpy, matplotlib) runs on Judge0's extra runner,
// "Python for ML 3.12.5". The plain CE Python has no pandas.
// JUDGE0_DATA_URL / JUDGE0_DATA_LANG override it, like JUDGE0_URL above.
const JUDGE0_DATA_URL = (Deno.env.get("JUDGE0_DATA_URL") || "https://extra-ce.judge0.com").replace(/\/$/, "");
const JUDGE0_DATA_LANG = Number(Deno.env.get("JUDGE0_DATA_LANG") || 31);
const DATA_LANGUAGES = new Set(["python-data"]);

// Markup is not executed: its "output" is the source itself, which the
// grader checks against the expected snippet.
export const MARKUP = new Set(["html", "css"]);

export type RunResult = {
  stdout: string;
  stderr: string;
  compile_output: string;
  status: string;
  status_id: number;
  time: string | null;
  memory: number | null;
};

export class RunnerError extends Error {}

export async function runCode(language: string, code: string, stdin = ""): Promise<RunResult> {
  if (MARKUP.has(language)) {
    return { stdout: code, stderr: "", compile_output: "", status: "Accepted", status_id: 3, time: null, memory: null };
  }
  const isData = DATA_LANGUAGES.has(language);
  const language_id = isData ? JUDGE0_DATA_LANG : LANGUAGE_IDS[language];
  if (!language_id) throw new RunnerError(`Language "${language}" can't be run yet.`);
  const baseUrl = isData ? JUDGE0_DATA_URL : JUDGE0_URL;

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  // The RapidAPI key belongs to the main runner only.
  if (JUDGE0_KEY && !isData) {
    headers["X-RapidAPI-Key"] = JUDGE0_KEY;
    if (JUDGE0_HOST) headers["X-RapidAPI-Host"] = JUDGE0_HOST;
  }

  let resp: Response;
  try {
    resp = await fetch(`${baseUrl}/submissions?base64_encoded=false&wait=true`, {
      method: "POST",
      headers,
      body: JSON.stringify({ language_id, source_code: code, stdin }),
      signal: AbortSignal.timeout(30000),
    });
  } catch (e) {
    throw new RunnerError(`The code runner didn't respond: ${(e as Error).message}`);
  }
  if (!resp.ok) {
    const text = await resp.text().catch(() => "");
    throw new RunnerError(`The code runner returned ${resp.status}: ${text.slice(0, 200)}`);
  }
  const r = await resp.json();
  return {
    stdout: r.stdout || "",
    stderr: r.stderr || "",
    compile_output: r.compile_output || "",
    status: r.status?.description || "",
    status_id: r.status?.id || 0,
    time: r.time ?? null,
    memory: r.memory ?? null,
  };
}

/** The text the grader sees. Failed runs start with "Error" so they never pass by accident. */
export function gradedOutput(r: RunResult): string {
  if (r.status_id === 3) return r.stdout;
  const why = (r.compile_output || r.stderr || r.status || "the program failed").trim();
  return `Error: ${why}`;
}

export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}
