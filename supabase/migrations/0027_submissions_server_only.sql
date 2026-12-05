-- =====================================================================
-- 0027 — Only the server records submissions
--
-- RUN THIS ONLY AFTER the submit-task edge function is deployed and a
-- test submission through it works. Until then students submit the
-- old way, and this migration would stop them submitting at all.
--
-- Before: the browser ran the code and inserted the submission with the
-- output it computed, so a student could send any output (for example
-- the expected answer) and pass. Now submit-task runs the code on the
-- server and inserts with the service role, which bypasses RLS. With no
-- insert policy left, a direct insert from the browser is refused.
-- Safe to re-run.
-- =====================================================================

drop policy if exists "Approved users can create own submissions" on submissions;
drop policy if exists "Users can insert own submissions" on submissions;
drop policy if exists "Users can create submissions" on submissions;
