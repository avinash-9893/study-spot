begin;
set local timezone='Asia/Kolkata';
do $$
declare uid uuid:=gen_random_uuid(); a jsonb; x jsonb; i int;
begin
insert into auth.users(id,email,raw_user_meta_data) values(uid,'studyspot-test@example.invalid','{"role":"admin","phone":"1234567890","full_name":"QA User"}');
perform set_config('request.jwt.claim.sub',uid::text,true);
if public.study('me')->>'role' is distinct from 'student' then raise exception 'Invalid role'; end if;
update spot.users set role='admin' where id=uid;
x:=public.study('desk');
perform public.study('decision',jsonb_build_object('library',1,'action','Suspended','reason','test','token',gen_random_uuid()));
if jsonb_array_length(public.study('discover','{"library":1}'))<>0 then raise exception 'Suspended branch visible';end if;
perform public.study('decision',jsonb_build_object('library',1,'action','Approved','token',gen_random_uuid()));
perform set_config('request.jwt.claim.sub',md5('sample4')::uuid::text,true);
i:=(public.study('desk')->'records'->0->>'id')::int;
a:=jsonb_build_object('library',1,'id',i,'overall',4,'clean',5,'environment',4,'facilities',4,'feedback','QA','token',gen_random_uuid());
perform public.study('review',a);
if jsonb_array_length(public.study('discover','{"library":1}')->0->'reviews')<>1 then raise exception 'Review missing';end if;
perform public.study('trial',jsonb_build_object('library',1,'first_day',current_date+2,'slot','11:00','token',gen_random_uuid()));
i:=(public.study('desk')->'trials'->0->>'id')::int;
perform set_config('request.jwt.claim.sub',md5('sample1')::uuid::text,true);
perform public.study('visit',jsonb_build_object('library',1,'id',i,'action','Accepted','token',gen_random_uuid()));
end $$;
select 'passed' result;
rollback;

