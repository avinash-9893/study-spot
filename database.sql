create schema spot;
revoke all on schema spot from public;
set search_path=spot,public;
create table users(
 id uuid primary key, email text unique not null, full_name text not null check(length(trim(full_name)) between 2 and 100),
 phone text not null check(phone ~ '^[0-9]{10}$'), role text not null check(role in ('student','owner','admin')),
 suspended boolean default false, sample boolean default false, created_at timestamptz default now());
create table libraries(
 id serial primary key, owner_id uuid not null references users, name text not null check(length(trim(name)) between 2 and 100),
 description text not null, city text not null, locality text not null, state text not null, address text not null,
 pin text not null check(pin ~ '^[0-9]{6}$'), phone text not null check(phone ~ '^[0-9]{10}$'), whatsapp text check(whatsapp ~ '^[0-9]{10}$'),
 maps text check(maps ~ '^https://(www[.])?(google[.]com/maps/|maps[.]app[.]goo[.]gl/|maps[.]google[.]com/)'),
 seats int not null check(seats between 1 and 10000), opens time not null, closes time not null,
 days int[] not null check(cardinality(days)>0 and days <@ array[1,2,3,4,5,6,7]),
 facilities text[] not null default '{}', trial_limit int not null default 0 check(trial_limit between 0 and 500),
 trial_minutes int not null default 30 check(trial_minutes between 5 and 240), trial_start time default '10:00', trial_end time default '16:00',
 status text default 'Pending' check(status in ('Pending','Approved','Rejected','Suspended','Corrections','Draft')),
 reason text, reviewed_by uuid references users, reviewed_at timestamptz, sample boolean default false, updated_at timestamptz default now());
create index branches on libraries(owner_id);
create index locations on libraries(status,city,locality);
create table photos(id serial primary key, library int not null references libraries, image text not null
 check(length(image)<550000 and image ~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/=]+$'));
create index gallery on photos(library);
create table plans(
 id serial primary key, library int not null references libraries, name text not null check(length(trim(name)) between 2 and 80),
 description text, duration int not null check(duration>0), unit text not null check((unit='Months' and duration<=12) or (unit='Days' and duration<=366)),
 starts time not null, ends time not null, full_day boolean not null default false, price numeric(10,2) not null check(price>=0 and price<'Infinity'),
 capacity int not null check(capacity>0), active boolean not null default true);
create index offers on plans(library);
create table members(id serial primary key, library int not null references libraries, student uuid references users,
 full_name text not null check(length(trim(full_name)) between 2 and 100), phone text not null check(phone ~ '^[0-9]{10}$'),email text,
 unique(library,student), created_at timestamptz default now());
-- A confirmed booking becomes the membership in place. Walk-ins enter directly as Confirmed.
create table bookings(
 id serial primary key, library int not null references libraries, plan int not null references plans, member int not null references members,
 first_day date not null, last_day date not null check(last_day between first_day and first_day+365),
 fee numeric(10,2) not null check(fee>=0 and fee<'Infinity'), snapshot jsonb not null,
 message text, status text not null default 'Pending' check(status in ('Pending','Accepted','Rejected','Confirmed','Cancelled','Expired')),
 expires timestamptz, admitted timestamptz, created_at timestamptz default now());
create index schedule on bookings(library,status,last_day);
create index history on bookings(member);
create table payments(id serial primary key, booking int not null references bookings, amount numeric(10,2) not null check(amount>0 and amount<'Infinity'),
 method text not null check(method in ('Cash','UPI','Bank transfer','Other')), paid_on date not null, reference text, notes text,
 recorder uuid not null references users, created_at timestamptz default now());
create index ledger on payments(booking);
create table trials(id serial primary key, student uuid not null references users,library int not null references libraries,
 visit date not null, slot time not null, minutes int not null,status text default 'Pending', unique(library,visit,student));
create table reviews(booking int primary key references bookings, overall int not null check(overall between 1 and 5),
 clean int not null check(clean between 1 and 5), environment int not null check(environment between 1 and 5),
 facilities int not null check(facilities between 1 and 5), feedback text not null check(length(trim(feedback)) between 1 and 1500),
 response text, reported boolean default false, hidden boolean default false);
create table submissions(token uuid primary key, created_at timestamptz default now());
create table settings(hold_hours int check(hold_hours between 1 and 168));
insert into settings values(24);

-- Only trusted registration roles are copied once. Later metadata changes carry no privileges.
create function spot.register() returns trigger language plpgsql security definer set search_path=spot,pg_temp as $$
begin
 insert into users(id,email,full_name,phone,role) values(new.id,lower(new.email),new.raw_user_meta_data->>'full_name',
 new.raw_user_meta_data->>'phone',case when new.raw_user_meta_data->>'role'='owner' then 'owner' else 'student' end);
 return new;
end $$;
create trigger study_signup after insert on auth.users for each row execute function spot.register();

create function finish(p plans,d date) returns date language sql immutable set search_path=spot,pg_temp as $$
 select (d+case when p.unit='Months' then make_interval(months=>p.duration) else make_interval(days=>p.duration) end)::date-1
$$;
create function minutes(t time) returns int language sql immutable set search_path=spot,pg_temp as $$
 select extract(epoch from t)::int/60
$$;
create function span(a time,z time) returns int language sql immutable set search_path=spot,pg_temp as $$
 select (minutes(z)-minutes(a)+1439)%1440+1
$$;
-- Split recurring shifts into dated intervals. Endpoints are exclusive, so adjacent shifts share desks.
-- Count the peak simultaneous load within each requested interval, including spill from the previous night.
create function capacity(p plans,d date,until_day date,skip_id int default 0) returns jsonb language sql stable set search_path=spot,pg_temp as $$
with branch as (select * from libraries where id=p.library),
 wanted as (
 select tsrange(d+i+p.starts,d+i+p.starts+make_interval(mins=>span(p.starts,p.ends)),'[)') win
 from branch,generate_series(0,until_day-d) i where extract(isodow from d+i)::int=any(days)),
 occupied as (
 select b.id,b.plan,b.status,tsrange(i::date+x.starts,i::date+x.starts+make_interval(mins=>span(x.starts,x.ends)),'[)') win
 from branch l join bookings b on b.library=l.id
 cross join lateral jsonb_populate_record(null::plans,b.snapshot) x
 cross join lateral generate_series(greatest(d-1,b.first_day)::timestamp,least(until_day+1,b.last_day)::timestamp,'1 day') i
 where b.id<>skip_id and b.last_day>=d-1 and b.first_day<=until_day+1 and extract(isodow from i)::int=any(l.days)
 and (b.status='Confirmed' or (b.status='Accepted' and b.expires>now()))),
 hits as (select o.*,o.win*w.win clipped from occupied o join wanted w on o.win && w.win),
 events as (select lower(clipped) t,1 delta,plan from hits union all select upper(clipped),-1,plan from hits),
 loads as (select sum(delta) over(order by t) physical,sum(delta) filter(where plan=p.id) over(order by t) allocated from events)
 select jsonb_build_object('available',case when exists(select from wanted) then greatest(0,least(
 (select seats from branch)-coalesce(max(physical),0),p.capacity-coalesce(max(allocated),0))) else 0 end,
 'confirmed',(select count(distinct id) from hits where status='Confirmed' and plan=p.id),
 'reserved',(select count(distinct id) from hits where status='Accepted' and plan=p.id),'last_day',until_day) from loads
$$;
create view records as select b.*,m.student,m.full_name,m.email,m.phone,l.name library_name,
 case when status='Accepted' and expires<=now() then 'Expired' when status='Pending' and first_day<current_date then 'Expired'
 when status<>'Confirmed' then b.status when last_day<current_date then 'Expired' when first_day>current_date then 'Scheduled' else 'Active' end as state,
 coalesce((select sum(amount) from payments where booking=b.id),0) paid
 from bookings b join members m on m.id=b.member join (select id,name from libraries) l on l.id=b.library;

create function spot.run(op text,a jsonb) returns jsonb language plpgsql security definer
set search_path=spot,pg_temp set timezone='Asia/Kolkata' as $$
declare
 u users; l libraries; p plans; b records; m members; t trials;
 lid int:=(a->>'library')::int; rid int:=(a->>'id')::int;
 d date:=coalesce((a->>'first_day')::date,current_date); z date;
 action text:=a->>'action'; v jsonb; img text; amount_in numeric(10,2); target uuid; result jsonb;
begin
 if length(a::text)>3000000 then raise exception 'Form too large'; end if;
 select * into u from users where id=auth.uid();
 if u.suspended then raise exception 'Account suspended'; end if;
 if op='me' then return case when u.id is null then null else to_jsonb(u) end; end if;
 if d not between current_date and current_date+730 then raise exception 'Choose a date within two years'; end if;
 if op='discover' then
  select coalesce(jsonb_agg(item),'[]') into result from (
   select (to_jsonb(x)-'owner_id'-'reviewed_by'-'reason')||jsonb_build_object(
   'photos',array(select id from photos where library=x.id order by id),
   'plans',array(select to_jsonb(q)||capacity(q,d,finish(q,d)) from plans q where q.active and q.library=x.id order by q.price),
   'reviews',array(select to_jsonb(r)-'booking'-'hidden'-'reported'||jsonb_build_object('id',r.booking) from reviews r join bookings h on h.id=r.booking where h.library=x.id and not r.hidden)) item
   from libraries x join users y on y.id=x.owner_id where x.status='Approved' and not y.suspended
   and (lid is null or x.id=lid) and concat_ws(' ',x.name,x.locality,x.city,x.pin) ilike '%'||coalesce(a->>'q','')||'%'
   and x.city ilike '%'||coalesce(a->>'city','')||'%' order by x.id desc limit 100 offset greatest(0,coalesce((a->>'offset')::int,0))) f;
  return result;
 end if;
 if op='photo' then return (select to_jsonb(image) from photos h join libraries x on h.library=x.id join users y on y.id=x.owner_id
 where h.id=rid and ((x.status='Approved' and not y.suspended) or x.owner_id=u.id or u.role='admin')); end if;
 if u.id is null then raise exception 'Please log in'; end if;
 if op='desk' then
  return jsonb_build_object(
  'branches',array(select to_jsonb(x)||jsonb_build_object('photos',array(select id from photos where library=x.id order by id)) from libraries x where u.role='admin' or x.owner_id=u.id order by id desc),
  'users',array(select y from users y where u.role='admin' order by created_at desc),
  'plans',array(select to_jsonb(q)||capacity(q,d,finish(q,d)) from plans q join libraries x on x.id=q.library where x.owner_id=u.id and x.id=lid order by q.id),
  'records',array(select h from records h join libraries x on x.id=h.library where h.student=u.id or (x.owner_id=u.id and x.id=lid) or u.role='admin' order by h.id desc),
  'trials',array(select to_jsonb(j)||jsonb_build_object('library_name',x.name,'full_name',y.full_name,'phone',y.phone) from trials j join libraries x on x.id=j.library join users y on y.id=j.student where j.student=u.id or (x.owner_id=u.id and x.id=lid) order by visit desc),
  'payments',array(select k from payments k join records h on h.id=k.booking join libraries x on x.id=h.library where h.student=u.id or (x.owner_id=u.id and x.id=lid) or u.role='admin' order by k.id desc),
  'reviews',array(select to_jsonb(r)||jsonb_build_object('library_name',x.name) from reviews r join records h on h.id=r.booking join libraries x on x.id=h.library where h.student=u.id or (x.owner_id=u.id and x.id=lid) or u.role='admin'));
 end if;
 insert into submissions(token) values((a->>'token')::uuid);
 if op='profile' then
  update users set full_name=a->>'full_name',phone=a->>'phone' where id=u.id;
  update members set full_name=a->>'full_name',phone=a->>'phone' where student=u.id;
  return 'true';
 elsif op='account' and u.role='admin' then
  update users set suspended=not suspended where id=(a->>'user')::uuid and role<>'admin';
  return 'true';
 elsif op='moderate' and u.role='admin' then
  update reviews set hidden=action='Hide',reported=false where booking=rid;return 'true';
 elsif op='report' then update reviews set reported=true where booking=rid;return 'true';
 end if;
 -- Serialize all capacity-changing writes by branch before reading availability.
 select * into l from libraries where id=lid for update;
 if op='save' and u.role='owner' then
  if jsonb_array_length(a->'images')>4 then raise exception 'Maximum four photos'; end if;
  if lid is null then
   insert into libraries(owner_id,name,description,city,locality,state,address,pin,phone,seats,opens,closes,days)
   values(u.id,a->>'name',a->>'description',a->>'city',a->>'locality',a->>'state',a->>'address',a->>'pin',a->>'phone',(a->>'seats')::int,(a->>'opens')::time,(a->>'closes')::time,array(select jsonb_array_elements_text(a->'days')::int)) returning id into lid;
  elsif l.owner_id is distinct from u.id or l.status='Suspended' then raise exception 'Cannot edit this branch';
  end if;
  update libraries set name=a->>'name',description=a->>'description',city=a->>'city',locality=a->>'locality',state=a->>'state',address=a->>'address',
  pin=a->>'pin',phone=a->>'phone',whatsapp=nullif(a->>'whatsapp',''),maps=nullif(a->>'maps',''),
  facilities=array(select jsonb_array_elements_text(a->'facilities')),trial_limit=(a->>'trial_limit')::int,
  trial_minutes=(a->>'trial_minutes')::int,trial_start=(a->>'trial_start')::time,trial_end=(a->>'trial_end')::time,
  status=case when exists(select from plans where library=lid and active) then 'Pending' else 'Draft' end,reason=null,updated_at=now()
  where id=lid returning * into l;
  if least(length(trim(l.city)),length(trim(l.locality)),length(trim(l.address)),length(trim(l.state)),length(trim(l.description)))<1 or
  (l.trial_limit>0 and (l.trial_start is null or l.trial_end is null or minutes(l.trial_end)-minutes(l.trial_start)<l.trial_minutes)) then raise exception 'Check address, description and trial hours'; end if;
  if jsonb_array_length(a->'images')>0 then
   delete from photos where library=lid;
   for img in select jsonb_array_elements_text(a->'images') loop insert into photos(library,image) values(lid,img);end loop;
  end if;
  return to_jsonb(lid);
 end if;
 if l.id is null then raise exception 'Select a branch'; end if;
 if u.role='admin' and op='decision' then
  if action='Approved' and not exists(select from plans where library=lid and active) then raise exception 'Needs an active plan';end if;
  if action<>'Approved' and coalesce(trim(a->>'reason'),'')='' then raise exception 'Give a reason';end if;
  update libraries set status=action,reason=a->>'reason',reviewed_by=u.id,reviewed_at=now() where id=lid;return 'true';
 end if;
 if u.role='owner' and l.owner_id<>u.id then raise exception 'Wrong branch';end if;
 if u.role='owner' and op='plan' then
  p:=jsonb_populate_record(null::plans,a-'id'-'library');
  if p.full_day then p.starts:=l.opens;p.ends:=l.closes;end if;
  if p.capacity>l.seats or (l.opens<>l.closes and ((minutes(p.starts)-minutes(l.opens)+1440)%1440+span(p.starts,p.ends)>span(l.opens,l.closes)))
  or (p.starts=p.ends and not p.full_day) or extract(second from p.starts)<>0 or extract(second from p.ends)<>0 then raise exception 'Check shift hours and capacity'; end if;
  insert into plans(library,name,description,duration,unit,starts,ends,full_day,price,capacity) values(lid,p.name,p.description,p.duration,p.unit,p.starts,p.ends,p.full_day,p.price,p.capacity);
  update libraries set status='Pending' where id=lid and status='Draft';
 elsif op='toggle' and u.role='owner' then
  update plans set active=not active where id=rid and library=lid;
 elsif op in ('request','walk','renew','trial') then
  if l.sample and not u.sample then raise exception 'Sample listing only. Choose a real branch for requests.'; end if;
  if op='request' and (a->>'quoted')::numeric is not null and (a->>'quoted')::numeric<0 then raise exception 'Invalid fee';end if;
  if u.role='student' and (l.status<>'Approved' or exists(select from users where id=l.owner_id and suspended)) then raise exception 'Listing unavailable';end if;
  if op='trial' and u.role='student' then
   t.slot:=(a->>'slot')::time;
   if not(extract(isodow from d)::int=any(l.days)) or d+t.slot<localtimestamp or t.slot<l.trial_start or minutes(t.slot)+l.trial_minutes>minutes(l.trial_end)
   or (select count(*) from trials where library=lid and visit=d and status<>'Rejected')>=l.trial_limit then raise exception 'Choose an available trial time';end if;
   insert into trials(student,library,visit,slot,minutes) values(u.id,lid,d,t.slot,l.trial_minutes);return 'true';
  end if;
  select * into p from plans where library=lid and id=(a->>'plan')::int and active;
  if p.id is null then raise exception 'Select an active plan';end if;
  if op='request' and (a->>'quoted')::numeric<>p.price then raise exception 'Price changed. Reload before booking.'; end if;
  z:=finish(p,d);
  if op='request' and u.role='student' then
   insert into members(library,student,full_name,phone,email) values(lid,u.id,u.full_name,u.phone,u.email)
   on conflict(library,student) do update set phone=u.phone returning * into m;
  elsif op='walk' and u.role='owner' then
   insert into members(library,full_name,phone,email) values(lid,a->>'full_name',a->>'phone',nullif(a->>'email','')) returning * into m;
  elsif op='renew' and u.role='owner' then
   select * into m from members where id=(a->>'member')::int and library=lid;
  else raise exception 'Permission denied';end if;
  if u.role='owner' then z:=coalesce((a->>'last_day')::date,z);p.price:=coalesce((a->>'fee')::numeric,p.price);end if;
  if exists(select from records h where h.library=lid and (h.member=m.id or h.phone=m.phone) and h.state in ('Pending','Accepted','Active','Scheduled') and first_day<=z and last_day>=d) then raise exception 'Overlapping booking for this member';end if;
  if z not between d and d+365 or (capacity(p,d,z)->>'available')::int<1 then raise exception 'No capacity for these dates';end if;
  insert into bookings(library,plan,member,first_day,last_day,fee,snapshot,message,status,admitted)
  values(lid,p.id,m.id,d,z,p.price,to_jsonb(p),a->>'message',case when u.role='owner' then 'Confirmed' else 'Pending' end,case when u.role='owner' then now() end) returning id into rid;
 elsif op='visit' and u.role='owner' then
  update trials set status=action where id=rid and library=lid and ((status='Pending' and action in ('Accepted','Rejected')) or (status='Accepted' and action='Completed' and visit<=current_date));
  if not found then raise exception 'Check trial status or date';end if;
 elsif op='edit' and u.role='owner' then
  update members set full_name=a->>'full_name',phone=a->>'phone',email=a->>'email' where library=lid and id=rid and student is null;
 elsif op='link' and u.role='student' then
  update members set student=u.id where library=lid and student is null and lower(email)=u.email and phone=u.phone
  and exists(select from auth.users where id=u.id and email_confirmed_at is not null);
  if not found then raise exception 'No matching unlinked email and phone';end if;
 else
  select * into b from records where library=lid and id=rid;
  if b.id is null or (u.role<>'owner' and b.student is distinct from u.id) then raise exception 'Record unavailable';end if;
  if op='review' and u.role='student' and b.status='Confirmed' and b.first_day<=current_date then
   insert into reviews(booking,overall,clean,environment,facilities,feedback) values(rid,(a->>'overall')::int,(a->>'clean')::int,(a->>'environment')::int,(a->>'facilities')::int,a->>'feedback')
   on conflict(booking) do update set overall=excluded.overall,clean=excluded.clean,environment=excluded.environment,facilities=excluded.facilities,feedback=excluded.feedback;
  elsif op='respond' and u.role='owner' then update reviews set response=a->>'response' where booking=rid;
  elsif op='cancel' and (b.state in ('Pending','Accepted') or (u.role='owner' and b.state in ('Scheduled','Active'))) then
   update bookings set status='Cancelled' where id=rid;
  elsif u.role='owner' and op='reject' and b.state='Pending' then update bookings set status='Rejected' where id=rid;
  elsif u.role='owner' and ((op='accept' and b.state='Pending') or (op='confirm' and b.state='Accepted')) then
   p:=jsonb_populate_record(null::plans,b.snapshot);
   if (capacity(p,b.first_day,b.last_day,rid)->>'available')::int<1 then raise exception 'No seats left'; end if;
   update bookings set status=case when op='accept' then 'Accepted' else 'Confirmed' end,
   expires=case when op='accept' then now()+make_interval(hours=>(select hold_hours from settings)) end,
   admitted=case when op='confirm' then now() end where id=rid;
  elsif op='pay' and u.role='owner' and b.admitted is not null then null;
  else raise exception 'Action unavailable or reservation expired'; end if;
 end if;
 if u.role='owner' and op in ('pay','walk','renew','confirm') then
  amount_in:=coalesce((a->>'amount')::numeric,0);
  select * into b from records where id=rid;
  if amount_in<0 or amount_in>b.fee-b.paid or (op='pay' and amount_in=0) or (a->>'paid_on')::date>current_date then raise exception 'Check amount and payment date';end if;
  if amount_in>0 then
   if exists(select from payments where booking=rid and amount=amount_in and method=a->>'method' and paid_on=(a->>'paid_on')::date and
    (created_at>now()-interval '30 seconds' or (reference<>'' and reference=a->>'reference'))) then raise exception 'Check for a duplicate payment'; end if;
   insert into payments(booking,amount,method,paid_on,reference,notes,recorder) values(rid,amount_in,a->>'method',(a->>'paid_on')::date,a->>'reference',a->>'notes',u.id);
  end if;
 end if;
 update libraries set updated_at=now() where id=lid;
 return 'true';
end $$;
revoke all on all functions in schema spot from public,anon,authenticated;
revoke all on all tables in schema spot from public,anon,authenticated;
grant usage on schema spot to anon,authenticated;
grant execute on function spot.run(text,jsonb) to anon,authenticated;
create function public.study(op text,a jsonb default '{}') returns jsonb language sql security invoker set search_path='' as $$select spot.run(op,a)$$;
revoke all on function public.study(text,jsonb) from public;
grant execute on function public.study(text,jsonb) to anon,authenticated;

create index booking_plan on spot.bookings(plan);
create index reviewer on spot.libraries(reviewed_by);
create index member_student on spot.members(student);
create index recorded_by on spot.payments(recorder);
create index visitor on spot.trials(student);
alter table spot.settings add column singleton boolean primary key default true check(singleton);
alter table spot.libraries add constraint minute_bounds check(opens<'24:00' and closes<'24:00' and extract(second from opens)=0 and extract(second from closes)=0);
alter table spot.plans add constraint shift_bounds check(starts<'24:00' and ends<'24:00');
alter table spot.users add constraint email_length check(length(email)<=320);
alter table spot.photos add constraint jpeg_end check(right(encode(decode(substr(image,24),'base64'),'hex'),4)='ffd9');


