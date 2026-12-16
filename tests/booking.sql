begin;
set local timezone='Asia/Kolkata';
set local role authenticated;
do $$
declare a jsonb; k int; pid int; d date:=current_date+45; x jsonb;
begin
perform set_config('request.jwt.claim.sub',md5('sample13')::uuid::text,true);
x:=public.study('desk');
select (public.study('discover', '{"library":1}')->0->'plans'->0->>'id')::int into pid;
a:=jsonb_build_object('library',1,'first_day',d,'plan',pid,'token',gen_random_uuid());
perform public.study('request',a);
k:=(public.study('desk')->'records'->0->>'id')::int;
a:=a||jsonb_build_object('id',k,'token',gen_random_uuid());
begin perform public.study('accept',a);raise exception 'Unauthorized admission';exception when others then if sqlerrm not like 'Action unavailable%' then raise;end if;end;
perform set_config('request.jwt.claim.sub',md5('sample1')::uuid::text,true);
perform public.study('accept',a);
perform public.study('confirm',a||jsonb_build_object('token',gen_random_uuid(),'amount',50,'method','UPI','paid_on',current_date));
x:=public.study('desk',a);
if (x->'records'->0->>'paid')::numeric is distinct from 50 then raise exception 'Payment failed';end if;
perform public.study('cancel',a||jsonb_build_object('token',gen_random_uuid()));
end $$;
select 'passed' result;
rollback;

