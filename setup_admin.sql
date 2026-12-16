-- Run only in the StudySpot Supabase SQL Editor. Replace the email below first.
do $$
declare account text := 'replace-with-your-verified-email';
begin
 lock table spot.users in share row exclusive mode;
 if exists(select from spot.users where role='admin') then raise exception 'An administrator already exists'; end if;
 update spot.users s set role='admin' from auth.users a
 where s.id=a.id and lower(a.email)=lower(trim(account)) and a.email_confirmed_at is not null
 and not s.sample and not s.suspended and s.role='student'
 and not exists(select from spot.members m where m.student=s.id);
 if not found then raise exception 'Register and verify a fresh student account with that email first'; end if;
end $$;

