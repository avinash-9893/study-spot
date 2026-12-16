begin;
set local timezone='Asia/Kolkata';
do $$
declare i int; a jsonb; p spot.plans; d date:=current_date+4; r jsonb; k int;
begin
perform set_config('request.jwt.claim.sub',md5('sample1')::uuid::text,true);
i:=public.study('save',jsonb_build_object('name','QA room','phone','1234567890','description','Study room','city','Indore','state','MP','locality','Square','address','QA','pin','452001','opens','00:00','closes','00:00','seats',1,'days',array[1,2,3,4,5,6,7],'trial_limit',2,'trial_minutes',30,'trial_start','09:00','trial_end','14:00','token',gen_random_uuid()))::int;
a:=jsonb_build_object('library',i,'name','Night','starts','22:00','ends','04:00','price',100,'duration',1,'unit','Days','capacity',1,'full_day',false,'token',gen_random_uuid());
perform public.study('plan',a);
select * into p from spot.plans where library=i;
a:=jsonb_build_object('library',i,'plan',p.id,'first_day',d,'full_name','Walk in','phone','1234567891','token',gen_random_uuid(),'amount',100,'method','Cash','paid_on',current_date);
perform public.study('walk',a);
if (spot.capacity(p,d,d)->>'available')::int<>0 then raise exception 'Walk-in missed';end if;
begin perform public.study('walk',a||jsonb_build_object('phone','1234567892','token',gen_random_uuid()));raise exception 'Overbooked';exception when others then if sqlerrm not like 'No capacity%' then raise;end if;end;
if (select count(*) from spot.members where library=i)<>1 then raise exception 'Rollback failed';end if;
p.starts:='01:00';p.ends:='05:00';
if (spot.capacity(p,d+1,d+1)->>'available')::int<>0 then raise exception 'Midnight missed';end if;
p.starts:='04:00';
if (spot.capacity(p,d+1,d+1)->>'available')::int<>1 then raise exception 'Adjacent seats not reused';end if;
p.starts:='00:00';p.ends:='00:00';
if (spot.capacity(p,d,d)->>'available')::int<>0 then raise exception 'Full day missed';end if;
select id into k from spot.bookings where library=i;
update spot.bookings set status='Accepted',expires=now()-interval '1 hour' where id=k;
if (spot.capacity(p,d,d)->>'available')::int<>1 then raise exception 'Expired hold';end if;
perform set_config('request.jwt.claim.sub',md5('sample2')::uuid::text,true);
begin perform public.study('cancel',jsonb_build_object('library',i,'id',k,'token',gen_random_uuid()));raise exception 'Wrong owner allowed';exception when others then if sqlerrm<>'Wrong branch' then raise;end if;end;
end $$;
select 'passed' result;
rollback;

