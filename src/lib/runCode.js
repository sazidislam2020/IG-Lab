import { supabase } from "./supabase";

/**
 * executeCode — runs code for the Run button. Nothing is saved.
 *
 *  1. The "execute-code" edge function, which runs it on Judge0 from the
 *     server (supabase/functions/execute-code).
 *  2. If that isn't deployed or fails, the public Judge0 CE API directly
 *     (CORS is open). Language ids: python 100, java 91, c 103, cpp 105.
 *
 * Submitting is different: submit-task runs the code on the server and
 * grades it there, so the browser never reports its own output.
 *
 * Returns: { stdout, stderr, compile_output, status, status_id, time, memory, source }
 */
const JUDGE0_API = "https://ce.judge0.com";

const JUDGE0_LANG_MAP = {
  python: 100, // Python 3.12.5
  java: 91,    // Java JDK 17.0.6
  c: 103,      // C (GCC 14.1.0)
  cpp: 105,    // C++ (GCC 14.1.0)
};

// "python-data" tasks (pandas) run on Judge0's extra runner, "Python for ML 3.12.5".
const JUDGE0_DATA_API = "https://extra-ce.judge0.com";
const JUDGE0_DATA_LANG = 31;

export async function executeCode({ language, code }) {
  // 1. The edge function, if it's deployed
  try {
    const { data, error } = await supabase.functions.invoke("execute-code", {
      body: { language, code },
    });
    if (!error && data && !data.error) {
      return {
        stdout: data.stdout || "",
        stderr: data.stderr || "",
        compile_output: data.compile_output || "",
        status: data.status || "Accepted",
        status_id: data.status_id || 3,
        time: data.time,
        memory: data.memory,
        source: "server",
      };
    }
  } catch {
    // Not deployed or unreachable: fall through to Judge0 directly
  }

  // 2. Fall back to the public Judge0 CE API
  const isData = language === "python-data";
  const language_id = isData ? JUDGE0_DATA_LANG : JUDGE0_LANG_MAP[language];
  if (!language_id) {
    throw new Error(`Language "${language}" is not supported by the code runner yet.`);
  }

  const resp = await fetch(
    `${isData ? JUDGE0_DATA_API : JUDGE0_API}/submissions?base64_encoded=false&wait=true`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ language_id, source_code: code }),
    }
  );

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Code runner error (HTTP ${resp.status}): ${errText.slice(0, 200)}`);
  }

  const result = await resp.json();

  return {
    stdout: result.stdout || "",
    stderr: result.stderr || "",
    compile_output: result.compile_output || "",
    status: result.status?.description || "",
    status_id: result.status?.id || 0,
    time: result.time,
    memory: result.memory,
    source: "judge0",
  };
}