set search_path=spot,public;
set timezone='Asia/Kolkata';
insert into users(id,email,full_name,phone,role,sample)
select md5('sample'||i)::uuid,'demo'||i||'@example.invalid','Sample '||case when i<=3 then 'owner ' else 'student ' end||i, (7000000000+i)::text,case when i<=3 then 'owner' else 'student' end,true from generate_series(1,13)i;
insert into libraries(owner_id,name,description,city,locality,state,address,pin,phone,seats,opens,closes,days,facilities,trial_limit,status,sample)
select md5('sample'||(1+(i-1)%3))::uuid,n,'A quiet reading room with individual desks, natural light and dedicated spaces for exam preparation. Fictional demonstration listing.','Indore',area,'Madhya Pradesh','Sample Lane '||i,'45200'||i,'0000000000',20+5*i,'06:00',case when i%2=0 then time '06:00' else time '22:00' end,array[1,2,3,4,5,6,7],
array['Wi-Fi','Charging points','Study desks',case when i%3=0 then 'Lockers' else 'AC' end,case when i%2=0 then 'CCTV' else 'Parking' end],i%3,'Approved',true
from (values(1,'Oakline Study Hall','Palasia'),(2,'Lumen Reading Room','Vijay Nagar'),(3,'The Quiet Loft','Bhawarkua'),(4,'Northstar Study Hub','Geeta Bhawan'),(5,'Willow Study Lounge','Palasia'),(6,'Blueleaf Reading Room','Vijay Nagar')) v(i,n,area);
insert into plans(library,name,duration,unit,starts,ends,price,capacity,full_day)
select id,n,1,'Months',s::time,case when f then closes else e::time end,rate+id*50,seats/2,f from libraries cross join
(values ('Morning','06:00','12:00',500,false),('Afternoon','12:00','17:00',450,false),('Evening','17:00','22:00',600,false),('Full day','06:00','06:00',1300,true)) v(n,s,e,rate,f) where sample;
insert into members(library,student,full_name,email,phone) select l.id,u.id,u.full_name,u.email,u.phone from libraries l join users u on u.id=md5('sample'||(l.id+3))::uuid where l.sample;
insert into bookings(library,plan,member,first_day,last_day,fee,snapshot,status,admitted)
select p.library,p.id,m.id,d,finish(p,d),p.price,to_jsonb(p),case when p.library<5 then 'Confirmed' else 'Pending' end,case when p.library<5 then now() end
from plans p join members m on m.library=p.library cross join lateral (select current_date+case when p.library<5 then -5 else 3 end d)v where p.name='Morning' and p.library<=6;
insert into payments(booking,amount,method,paid_on,recorder) select b.id,fee/2,'Cash',current_date,l.owner_id from bookings b join libraries l on l.id=b.library where l.sample and admitted is not null;

