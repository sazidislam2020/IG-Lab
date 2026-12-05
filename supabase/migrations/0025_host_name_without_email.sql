-- live_classes.host_name is readable by every signed-in user. Classes made
-- by a host with no full name stored the host's email there, so students
-- could read a teacher's address. Keep only the part before the @.
-- (CreateClass.jsx now stores a name, never the email.) Safe to re-run.

update live_classes
set host_name = split_part(host_name, '@', 1)
where strpos(host_name, '@') > 0;
