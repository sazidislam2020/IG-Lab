import { useState, useEffect, useRef } from 'react';
import { Link, useParams } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { supabase } from '../lib/supabase';
import { executeCode } from '../lib/runCode';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import Icon from '../components/Icon';

const makeStyles = (t) => ({
  page: { height: '100vh', display: 'flex', flexDirection: 'column', background: t.bg, color: t.txt, fontFamily: "'Inter',sans-serif", overflow: 'hidden' },
  header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 24px', background: t.surface, borderBottom: `1px solid ${t.border}` },
  headerLeft: { display: 'flex', alignItems: 'center', gap: 16 },
  backLink: { color: t.txtDim, textDecoration: 'none', fontSize: 13 },
  title: { fontSize: 16, fontWeight: 600 },
  runBtn: { display: 'inline-flex', alignItems: 'center', gap: 6, background: `linear-gradient(135deg, ${t.accent}, #ef4444)`, color: t.accentInk, border: 'none', borderRadius: 8, padding: '8px 20px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  submitBtn: { display: 'inline-flex', alignItems: 'center', gap: 6, background: t.success, color: t.bg, border: 'none', borderRadius: 8, padding: '8px 20px', fontSize: 13, fontWeight: 700, cursor: 'pointer', marginLeft: 8 },
  split: { flex: 1, display: 'flex', overflow: 'hidden' },
  leftPanel: { flex: 1, display: 'flex', flexDirection: 'column', borderRight: `1px solid ${t.border}` },
  rightPanel: { width: '40%', display: 'flex', flexDirection: 'column', background: t.card },
  panelLabel: { display: 'flex', alignItems: 'center', gap: 8, padding: '8px 16px', fontSize: 11, fontWeight: 600, letterSpacing: 1.2, color: t.txtDim, borderBottom: `1px solid ${t.border}`, textTransform: 'uppercase' },
  panelDot: { width: 6, height: 6, borderRadius: '50%', display: 'inline-block' },
  taskPrompt: { padding: 20, fontSize: 14, lineHeight: 1.7, color: t.txtSec, borderBottom: `1px solid ${t.border}`, overflow: 'auto', maxHeight: '40vh', flexShrink: 0, background: t.surface },
  promptTitle: { fontSize: 18, fontWeight: 700, color: t.txt, marginBottom: 8 },
  promptText: { color: t.txtSec, lineHeight: 1.6 },
  output: { flex: 1, overflow: 'auto', padding: 16, fontFamily: "'JetBrains Mono',monospace", fontSize: 13, lineHeight: 1.7 },
  outputPlaceholder: { color: t.txtDim, textAlign: 'center', marginTop: 60, fontSize: 14 },
  outputLine: { whiteSpace: 'pre-wrap', wordBreak: 'break-all' },
  passed: { background: 'rgba(62,207,142,0.12)', color: t.success, padding: '12px 20px', borderRadius: 8, fontSize: 14, fontWeight: 600, marginBottom: 12 },
  failed: { background: 'rgba(248,113,113,0.12)', color: t.danger, padding: '12px 20px', borderRadius: 8, fontSize: 14, fontWeight: 600, marginBottom: 12 },
  tabs: { display: 'flex', gap: 0, borderBottom: `1px solid ${t.border}` },
  tab: { padding: '8px 16px', fontSize: 12, fontWeight: 600, cursor: 'pointer', color: t.txtDim, background: 'transparent', border: 'none', borderBottom: '2px solid transparent' },
  tabActive: { color: t.accentLink, borderBottom: `2px solid ${t.accent}` },
  tabSubmissions: { padding: 16, fontSize: 13, color: t.txtDim },
  submissionRow: { display: 'flex', alignItems: 'center', gap: 12, padding: '8px 0', borderBottom: `1px solid ${t.border}` },
  submissionStatus: { fontSize: 12, fontWeight: 600, padding: '2px 8px', borderRadius: 4 },
});

export default function TaskPage() {
  const { taskId } = useParams();
  const { user } = useAuth();
  const { colors: t } = useTheme();
  const S = makeStyles(t);
  const [task, setTask] = useState(null);
  const [level, setLevel] = useState(null);
  const [code, setCode] = useState('');
  const [output, setOutput] = useState([]);
  const [isRunning, setIsRunning] = useState(false);
  const [submissions, setSubmissions] = useState([]);
  const [existingSubmission, setExistingSubmission] = useState(null);
  const [rightTab, setRightTab] = useState('output');
  const [submitResult, setSubmitResult] = useState(null);

  useEffect(() => {
    async function fetchTask() {
      const { data } = await supabase
        .from('tasks')
        .select('*, levels(*, courses(*))')
        .eq('id', taskId)
        .single();
      if (data) {
        setTask(data);
        setLevel(data.levels);
        setCode(data.starter_code || '');
      }
    }
    async function fetchSubmissions() {
      if (!user?.id) return;
      const { data } = await supabase
        .from('submissions')
        .select('*')
        .eq('task_id', taskId)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      setSubmissions(data || []);
      // One-attempt policy: the single submission for this task+student
      setExistingSubmission(data?.[0] || null);
    }
    fetchTask();
    fetchSubmissions();
  }, [taskId, user?.id]);

  // on a phone the page scrolls: close the keyboard and show the output after Run or Submit
  const outputRef = useRef(null);
  function showOutput() {
    if (!window.matchMedia('(max-width: 768px)').matches) return;
    document.activeElement?.blur?.();
    outputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function runCode() {
    showOutput();
    setIsRunning(true);
    setOutput([]);
    setRightTab('output');

    if (task?.language === 'javascript') {
      try {
        const logs = [];
        const fakeConsole = {
          log: (...args) => logs.push(args.map(a => String(a)).join(' ')),
          error: (...args) => logs.push('ERROR: ' + args.map(a => String(a)).join(' ')),
        };
        const AsyncFunction = Object.getPrototypeOf(async function(){}).constructor;
        const fn = new AsyncFunction('console', code);
        await fn(fakeConsole);
        setOutput(logs.length > 0 ? logs : ['(no output)']);
      } catch (err) {
        setOutput(['Error: ' + err.message]);
      }
    } else {
      try {
        const result = await executeCode({ language: task.language, code });
        const lines = [];
        if (result.status_id && result.status_id !== 3) lines.push('[error] ' + result.status);
        if (result.compile_output) lines.push(result.compile_output);
        if (result.stdout) lines.push(...result.stdout.split('\n'));
        if (result.stderr) lines.push('[stderr] ' + result.stderr);
        if (result.time) lines.push('');
        if (result.time) lines.push(`time: ${result.time}s | ${result.memory || 0} KB`);
        if (lines.length === 0) lines.push('(no output)');
        setOutput(lines);
      } catch (err) {
        setOutput(['[error] ' + err.message]);
      }
    }
    setIsRunning(false);
  }

  // The pre-0027 path: run in the browser (JavaScript) or through
  // executeCode, then insert the row directly. Only used while the
  // submit-task function isn't deployed. Returns the row, or null after
  // showing why nothing was saved.
  async function legacySubmit() {
    let outputText = '';
    if (task?.language === 'javascript') {
      try {
        const logs = [];
        const fakeConsole = {
          log: (...args) => logs.push(args.map(a => String(a)).join(' ')),
          error: (...args) => logs.push('ERROR: ' + args.map(a => String(a)).join(' ')),
        };
        const AsyncFunction = Object.getPrototypeOf(async function(){}).constructor;
        await new AsyncFunction('console', code)(fakeConsole);
        outputText = logs.join('\n');
        setOutput(logs.length > 0 ? logs : ['(no output)']);
      } catch (err) {
        outputText = 'Error: ' + err.message;
        setOutput([outputText]);
      }
    } else {
      try {
        const result = await executeCode({ language: task.language, code });
        outputText = result.status_id && result.status_id !== 3
          ? 'Error: ' + (result.compile_output || result.stderr || result.status)
          : result.stdout || '';
        setOutput((result.stdout || result.compile_output || result.stderr || '(no output)').split('\n'));
      } catch (err) {
        setOutput([
          '[error] Could not reach the code runner: ' + err.message,
          'Nothing was submitted, so your attempt is still available. Try again in a moment.',
        ]);
        setIsRunning(false);
        return null;
      }
    }
    const { data, error } = await supabase
      .from('submissions')
      .insert({ user_id: user.id, task_id: taskId, code, language: task.language, output: outputText })
      .select()
      .single();
    if (error) {
      // 42501: direct inserts are closed (0027), so the server was just unreachable.
      setOutput([error.code === '42501'
        ? "[error] Couldn't reach the grading server. Nothing was submitted, so your attempt is still available. Try again in a moment."
        : '[error] ' + (error.message || 'Submission was not saved.')]);
      setIsRunning(false);
      return null;
    }
    return data;
  }

  async function submitCode() {
    showOutput();
    if (!user) return;
    // One-attempt policy: only one submission per task per student
    if (existingSubmission) {
      setRightTab('output');
      setOutput(['You have already submitted this task — one attempt only.']);
      return;
    }
    setIsRunning(true);
    setRightTab('output');

    // The server runs the code and grades it (supabase/functions/submit-task),
    // so the output can't be edited in the browser. If the runner is down the
    // server saves nothing and the one attempt stays available.
    let sub = null;
    try {
      const { data, error } = await supabase.functions.invoke('submit-task', {
        body: { task_id: taskId, code },
      });
      // Not deployed yet (Supabase answers 404 without CORS headers, so it
      // shows up as a fetch error): use the old browser path for now. Once
      // migration 0027 is run that path is refused, which is the point.
      if (error && (error.name === 'FunctionsFetchError' || error.context?.status === 404)) {
        sub = await legacySubmit();
        if (!sub) return;
      } else if (error) {
        let msg = error.message;
        try {
          const body = await error.context?.json?.();
          if (body?.error) msg = body.error;
        } catch { /* keep the generic message */ }
        throw new Error(msg);
      }
      if (!sub) {
        sub = data.submission;
        const r = data.run || {};
        const lines = [];
        if (r.status_id && r.status_id !== 3) lines.push('[error] ' + r.status);
        if (r.compile_output) lines.push(r.compile_output);
        if (r.stdout && task.language !== 'html' && task.language !== 'css') lines.push(...r.stdout.split('\n'));
        if (r.stderr) lines.push('[stderr] ' + r.stderr);
        setOutput(lines.length > 0 ? lines : ['(no output)']);
      }
    } catch (err) {
      setOutput(['[error] ' + err.message]);
      setIsRunning(false);
      return;
    }

    // Lock further attempts immediately
    setExistingSubmission(sub);

    // Server-returned grade (points were awarded by the server trigger)
    const passed = !!sub.passed;
    setSubmitResult(passed ? 'passed' : 'failed');
    setRightTab('output');

    // Refresh submissions
    const { data: freshSubs } = await supabase
      .from('submissions')
      .select('*')
      .eq('task_id', taskId)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    setSubmissions(freshSubs || []);

    setIsRunning(false);
  }

  return (
    <div className="task-page" style={S.page}>
      {/* Header */}
      <div className="tp-header" style={S.header}>
        <div style={S.headerLeft}>
          <Link to={level?.courses?.id ? `/courses/${level.courses.id}` : '/courses'} style={S.backLink}>← Back to Course</Link>
          <span style={S.title}>{task?.title || 'Loading...'}</span>
          {task?.is_boss || level?.is_boss ? (
            <span style={{ fontSize: 11, fontWeight: 700, background: `linear-gradient(135deg, #ef4444, ${t.accent})`, color: t.accentInk, padding: '3px 10px', borderRadius: 6, textTransform: 'uppercase', display: 'inline-flex', alignItems: 'center', gap: 4 }}><Icon name="bolt" size={11} /> Boss</span>
          ) : null}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button onClick={runCode} disabled={isRunning} style={S.runBtn}>
            {isRunning ? 'Running...' : <><Icon name="play" size={13} /> Run</>}
          </button>
          <button onClick={submitCode} disabled={isRunning || !!existingSubmission} style={{ ...S.submitBtn, opacity: existingSubmission ? 0.5 : 1, cursor: existingSubmission ? 'not-allowed' : 'pointer' }}>
            {existingSubmission ? 'Submitted' : <><Icon name="check" size={13} /> Submit</>}
          </button>
        </div>
      </div>

      {/* Split view */}
      <div className="tp-split" style={S.split}>
        {/* Left: Task prompt + Editor */}
        <div className="tp-left" style={S.leftPanel}>
          <div className="tp-prompt" style={S.taskPrompt}>
            <div style={S.promptTitle}>{task?.title}</div>
            <div style={S.promptText}>{task?.prompt}</div>
            {task?.expected_output && (
              <div style={{ marginTop: 12, padding: '8px 12px', background: 'rgba(62,207,142,0.08)', borderRadius: 6, fontSize: 12, color: t.success }}>
                <strong>Expected output:</strong>
                <pre style={{ margin: '6px 0 0', whiteSpace: 'pre', overflowX: 'auto', fontFamily: "'JetBrains Mono', monospace" }}>{task.expected_output}</pre>
              </div>
            )}
            <div style={{ marginTop: 8, fontSize: 12, color: t.txtDim }}>
              Language: <strong>{task?.language}</strong> · Points: <strong>{task?.points_value}</strong>
            </div>
          </div>
          <div className="tp-editor" style={{ flex: 1, overflow: 'hidden' }}>
            <Editor
              height="100%"
              language={task?.language === 'python-data' ? 'python' : task?.language || 'python'}
              value={code}
              onChange={val => setCode(val || '')}
              theme="vs-dark"
              options={{
                fontSize: 14,
                fontFamily: "'JetBrains Mono', monospace",
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                padding: { top: 16 },
                automaticLayout: true,
              }}
            />
          </div>
        </div>

        {/* Right: Output + Submissions */}
        <div className="tp-right" ref={outputRef} style={S.rightPanel}>
          <div style={S.tabs}>
            <button
              style={rightTab === 'output' ? { ...S.tab, ...S.tabActive } : S.tab}
              onClick={() => setRightTab('output')}
            >
              Output
            </button>
            <button
              style={rightTab === 'submissions' ? { ...S.tab, ...S.tabActive } : S.tab}
              onClick={() => setRightTab('submissions')}
            >
              Submissions ({submissions.length})
            </button>
          </div>

          {rightTab === 'output' ? (
            <div style={S.output}>
              {/* One-attempt status banner (persisted submission) */}
              {existingSubmission && !submitResult && (
                existingSubmission.passed ? (
                  <div style={S.passed}>
                    Passed! +{existingSubmission.points_awarded} points awarded
                    {existingSubmission.graded_by === 'manual'
                      ? <span style={{ opacity: 0.75 }}> — manually reviewed by teacher</span>
                      : <span style={{ opacity: 0.75 }}> — auto-graded</span>}
                  </div>
                ) : (
                  <div style={S.failed}>
                    Not passed. You have used your one attempt for this task{existingSubmission.graded_by === 'manual' ? ' (teacher review)' : ''}.
                  </div>
                )
              )}
              {submitResult === 'passed' && (
                <div style={S.passed}>Passed! +{task?.points_value} points awarded</div>
              )}
              {submitResult === 'failed' && (
                <div style={S.failed}>Not passed. You have used your one attempt for this task.</div>
              )}
              {output.length === 0 ? (
                <div style={S.outputPlaceholder}>Click <strong>Run</strong> or <strong>Submit</strong></div>
              ) : (
                output.map((line, i) => (
                  <div key={i} style={{
                    ...S.outputLine,
                    color: line.startsWith('Error') || line.startsWith('[error]') ? t.danger :
                           line.startsWith('[stderr]') ? t.warn : t.txt
                  }}>{line}</div>
                ))
              )}
            </div>
          ) : (
            <div style={{ flex: 1, overflow: 'auto', padding: 16 }}>
              {submissions.length === 0 ? (
                <div style={{ color: t.txtDim, textAlign: 'center', marginTop: 40 }}>No submissions yet</div>
              ) : (
                <>
                  <div style={{ fontSize: 12, color: t.txtDim, marginBottom: 12 }}>One submission per task — the result below is final unless a teacher reviews it.</div>
              {
                submissions.map(sub => (
                  <div key={sub.id} style={S.submissionRow}>
                    <span style={{
                      ...S.submissionStatus,
                      background: sub.passed ? 'rgba(62,207,142,0.12)' : 'rgba(248,113,113,0.12)',
                      color: sub.passed ? t.success : t.danger,
                    }}>
                      {sub.passed ? 'Pass' : 'Fail'}
                    </span>
                    <span style={{ fontSize: 12, color: t.txtDim }}>
                      {new Date(sub.created_at).toLocaleString()}
                    </span>
                    {sub.passed && (
                      <span style={{ fontSize: 12, color: t.accentLink, fontWeight: 600 }}>+{sub.points_awarded}</span>
                    )}
                  </div>
                ))}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <style>{`
        @media (max-width: 768px) {
          /* Phones: one column that scrolls (task, then code, then output) instead of the desktop split */
          .task-page { height: auto !important; min-height: 100%; overflow: visible !important; }
          .task-page .tp-header { flex-wrap: wrap; gap: 8px; padding: 10px 16px !important; position: sticky; top: 0; z-index: 5; }
          .task-page .tp-split { flex-direction: column !important; overflow: visible !important; }
          .task-page .tp-left { flex: none !important; border-right: none !important; }
          .task-page .tp-prompt { max-height: none !important; padding: 14px 16px !important; }
          .task-page .tp-editor { flex: none !important; height: 50vh; min-height: 280px; }
          .task-page .tp-right { width: 100% !important; min-height: 240px; scroll-margin-top: 100px; }
        }
      `}</style>
    </div>
  );
}
