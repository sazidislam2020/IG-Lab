-- 0004 seeded starter code and expected output with plain '...' strings, so
-- every "\n" was stored as a backslash and an "n" instead of a line break.
-- Students saw the whole starter program on one line, and the Calculator boss
-- task expected "15\n5\n50\nError" literally, which no output can match.
-- Turn those two-character sequences into real line breaks. Safe to re-run.

update tasks
set starter_code = replace(starter_code, '\n', E'\n')
where strpos(starter_code, '\n') > 0;  -- strpos, not LIKE: '\' is LIKE's escape character

update tasks
set expected_output = replace(expected_output, '\n', E'\n')
where strpos(expected_output, '\n') > 0;
