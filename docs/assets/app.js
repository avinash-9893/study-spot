'use strict';
const base='https://pnthhrcpaaubemapdyix.supabase.co', key='sb_publishable_-vGzcu08sxxWjIx3CPRg5g_TzZKFPb3';
const $=s=>document.querySelector(s), main=$('main'), modal=$('dialog');
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const today=()=>new Date(Date.now()+19800000).toISOString().slice(0,10), money=n=>'₹'+Number(n).toLocaleString('en-IN',{maximumFractionDigits:2});
const dayNames=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'], facilities=['AC','Wi-Fi','Charging points','Comfortable chairs','Study desks','RO water','Washroom','CCTV','Power backup','Lockers','Parking','Separate seating','Private cabins'];
const times=p=>p.starts.slice(0,5)+' – '+p.ends.slice(0,5), hours=l=>l.opens===l.closes?'24 hours':times({starts:l.opens,ends:l.closes});
const rate=p=>money(p.price)+' / '+(p.duration===1?p.unit.slice(0,-1).toLowerCase():p.duration+' '+p.unit.toLowerCase());
const average=l=>l.reviews.length?'★ '+(l.reviews.reduce((s,r)=>s+r.overall,0)/l.reviews.length).toFixed(1):'No reviews yet';
let session=JSON.parse(sessionStorage.session||'null'),me=null,desk={},branch=Number(sessionStorage.branch)||0,rooms=[],chosen=JSON.parse(localStorage.compare||'[]'),filters={},page=0,timer,seq=0;
function toast(s){if(modal.open){let m=modal.querySelector('[role=alert]')||document.createElement('p');m.setAttribute('role','alert');m.textContent=s;modal.prepend(m);modal.scrollTop=0;return}$('#toast').hidden=false;$('#toast').textContent=s;clearTimeout(timer);timer=setTimeout(()=>$('#toast').hidden=true,5500)}
function saveSession(x){session=x;sessionStorage.session=JSON.stringify(x)}
async function send(path,data,auth=true){
 const headers={apikey:key,'Content-Type':'application/json'};
 if(auth&&session)headers.Authorization='Bearer '+session.access_token;
 const r=await fetch(base+path,{method:'POST',headers,body:JSON.stringify(data)});
 const o=await r.json().catch(()=>null);
 if(!r.ok){
 if(r.status===401&&auth){saveSession(null);me=null;nav()}
 const reason=o?.error_code;
 if(reason==='email_not_confirmed')throw Error('Confirm your email first. Check spam or use Resend confirmation email.');
 if(reason==='invalid_credentials')throw Error('Incorrect email or password. Check both and try again.');
 if(r.status===429)throw Error('Too many attempts. Wait a few minutes before trying again.');
 throw Error(o?.code==='23505'?'This entry already exists.':/^2[A-Z0-9]{4}$/.test(String(o?.code??''))?'Check the submitted values.':o?.msg||o?.error_description||o?.message||'Request failed')}
 return o
}
let refreshing;
async function api(op,a={}){
 if(session&&session.expires_at<Date.now()/1000+60){
 refreshing??=send('/auth/v1/token?grant_type=refresh_token',{refresh_token:session.refresh_token},false).then(saveSession).catch(e=>{saveSession(null);me=null;throw e}).finally(()=>refreshing=null);
 await refreshing}
 return send('/rest/v1/rpc/study',{op,a})
}
const icon=(path)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
const pin=icon('M20 10q0 5-8 12Q4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0'), searchIcon=icon('M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6');
const btn=(text,act,id='',cl='soft')=>`<button type="button" class="${cl}" data-act="${act}" data-id="${esc(id)}">${text}</button>`;
const link=(label,path,cl='')=>`<a class="${cl}" href="#${esc(path)}">${label}</a>`;
function nav(){
 $('header').innerHTML=`<div class="bar"><a class="brand" href="#home">${icon('M3 5q5-2 9 2 4-4 9-2v14q-5-2-9 2-4-4-9-2zM12 7v14')}Study<span>Spot</span></a>
 ${btn('☰','menu','','mobile')}<nav>${link('Home','home')}${link('Explore libraries','explore')}${link('How it works','how')}${link('List your library',me?.role==='owner'?'desk/new':'owner')}${chosen.length?link('Compare ('+chosen.length+')','compare'):''}</nav><div class="row">${me?link('Dashboard','desk','primary')+btn('Log out','logout'):link('Log in','login')+link('Sign up','register','primary')}</div></div>`
}
function field(n,label,type='text',value='',extra='required'){
 return `<label>${label}<input name="${n}" type="${type}" value="${esc(value)}" ${extra}></label>`
}
function select(n,label,options,value=''){
 return `<label>${label}<select name="${n}">${options.map(x=>{let [k,v]=Array.isArray(x)?x:[x,x];return `<option value="${esc(k)}" ${String(k)===String(value)?'selected':''}>${esc(v)}</option>`}).join('')}</select></label>`
}
function checks(n,items,vals=[]){return '<div class="row">'+items.map((s,i)=>`<label class="check"><input type="checkbox" name="${n}" value="${n==='days'?i+1:s}" ${vals.includes(n==='days'?i+1:s)?'checked':''}>${s}</label>`).join('')+'</div>'}
const form=(op,body,submit='Save',id='')=>`<form data-op="${op}" data-id="${id}">${body}<button class="primary">${submit}</button></form>`;
const box=(title,body)=>'<article><h2>'+title+'</h2>'+body+'</article>';
const empty='<p class="empty">Nothing here yet.</p>';
function pop(title,body){modal.innerHTML=btn('Close ×','close','','right')+'<h2>'+title+'</h2>'+body;modal.showModal()}
function photo(l,i=0){return l.photos.length?`<img class="photo" loading="lazy" data-photo="${l.photos[i]}" alt="Study room">`:`<div class="photo ${l.sample?'room'+l.id%3:'blank'}">${l.sample?'':'StudySpot'}</div>`}
function images(){document.querySelectorAll('[data-photo]').forEach(async el=>{try{const src=await api('photo',{id:el.dataset.photo});if(src)el.src=src}catch{el.alt='Photo unavailable'}})}
const locationText=l=>pin+' '+esc(l.locality)+', '+esc(l.city);
const badge=l=>l.sample?'<small>Sample listing</small>':'<small title="Listing reviewed, no service or safety guarantee">✓ Listing reviewed</small>';
const compareBtn=l=>btn(chosen.includes(l.id)?'✓ Added':'＋ Compare','compare',l.id);
function card(l,p=l.plans[0]){
 return `<article class="card"><a href="#library/${l.id}">${photo(l)}${badge(l)}</a><section>
 <h3>${link(esc(l.name),'library/'+l.id)}</h3><p>${locationText(l)} · ${hours(l)}</p>
 <div class="tags">${l.facilities.slice(0,3).map(x=>'<span>'+esc(x)+'</span>').join('')}</div>
 <p>${average(l)}</p>${p?`<strong>${rate(p)}</strong><p class="green">${p.available} slots · ${esc(p.name)}</p>`:'No current plans'}
 <p>Updated ${new Date(l.updated_at).toLocaleDateString('en-IN')}</p><div class="row">${link('View details','library/'+l.id,'primary')}${compareBtn(l)}</div></section></article>`
}
function how(){return `<section id="how"><h2>How StudySpot works</h2><div class="grid">${['Search your area','Compare your options','Visit and join'].map((s,i)=>box('0'+(i+1)+' · '+s,['Filter by hours, facilities and budget.','Check plan prices and calculated slots for your start date.','Request a trial or membership. Pay the owner directly at admission.'][i])).join('')}</div></section>
 <article><h2>Run a study library?</h2><p>List each branch, handle walk-ins, track fees and manage shifts together.</p>${link('List your library','owner','primary')}</article>
 <h2>Common questions</h2><details><summary>What does listing reviewed mean?</summary>An administrator checked the listing. This does not guarantee safety or service quality.</details><details><summary>Is an accepted request a confirmed seat?</summary>No. It holds capacity temporarily. Visit and pay the owner before the deadline for confirmation.</details><details><summary>Are these live occupancy figures?</summary>No. Slots are calculated from memberships and unexpired holds for the selected dates.</details>`}
function home(){
 main.innerHTML=`<div class="hero"><div><b class="eyebrow">STUDY LIBRARY FINDER</b><h1>Find Your Perfect<br>Place to <span>Study.</span></h1><p>Discover affordable, comfortable, and verified study libraries near you.</p>
 <form class="search" data-op="find">${pin}${field('city','City','text','','placeholder="Enter city"')}${field('q','Area or locality','text','','placeholder="Search locality"')}<button class="primary">${searchIcon} Search</button></form></div><div class="cover" role="img" aria-label="Student writing at a library desk"></div></div>
 <div class="between"><h2>Explore study libraries</h2>${link('View all →','explore')}</div><div class="grid">${rooms.slice(0,3).map(l=>card(l)).join('')||empty}</div>
 <h2>Browse by facilities</h2><div class="row">${facilities.map(s=>btn(s,'filter',s)).join('')}</div><h2>Explore by membership type</h2><div class="row">${shifts.slice(1).map(s=>btn(s,'shift',s)).join('')}</div>${how()}`
}
const shifts=['Any shift','Morning','Afternoon','Evening','Night','Full day'];
function explore(){
 const f=filters;
 main.innerHTML='<h1>Explore libraries</h1>'+form('search','<div class="fields">'+field('q','Library, area or PIN','text',f.q,'')+field('city','City','text',f.city,'')+field('first_day','Start date','date',f.first_day||today(),'required min="'+today()+'"')+field('min','Min ₹','number',f.min,'min="0"')+field('max','Max ₹','number',f.max,'min="0"')+select('shift','Shift',shifts,f.shift)+select('sort','Sort',['Newest','Lowest price','Highest price','Highest rated','Available slots'],f.sort)+'</div>'+checks('features',[...facilities,'24 hours','Free trial','Seats available'],f.features)+btn('Reset','reset'),'Apply filters')+'<div id="results"></div>';
 const flags=f.features||[],list=[];
 for(const l of rooms){
 if(!flags.every(x=>x==='24 hours'?l.opens===l.closes:x==='Free trial'?l.trial_limit:x==='Seats available'||l.facilities.includes(x)))continue;
 const p=l.plans.find(p=>{
 const h=parseInt(p.starts),shift=p.full_day?'Full day':h<5||h>=21?'Night':h<12?'Morning':h<17?'Afternoon':'Evening';
 return (!f.shift||f.shift===shifts[0]||shift===f.shift)&&p.price>=Number(f.min||0)&&p.price<=Number(f.max||Infinity)&&(!flags.includes('Seats available')||p.available)});
 if(p)list.push({p,l})}
 const score=({p,l})=>({'Lowest price':-p.price,'Highest price':p.price,'Highest rated':parseFloat(average(l).slice(2))||0,'Available slots':p.available}[f.sort]??l.id);
 list.sort((a,b)=>score(b)-score(a));
 $('#results').innerHTML='<h2>'+list.length+' results</h2><div class="grid">'+(list.slice(page*9,page*9+9).map(x=>card(x.l,x.p)).join('')||'No matches. Try fewer filters.')+'</div>'+(page?btn('Previous','page',page-1):'')+((page+1)*9<list.length?btn('Next','page',page+1):'')
}
function compare(){
 const ls=chosen.map(id=>rooms.find(x=>x.id===id)).filter(Boolean);
 const rows={'Library':l=>link(esc(l.name),'library/'+l.id)+compareBtn(l),'Location':locationText,'Hours':hours,'Monthly plans':l=>l.plans.filter(p=>p.unit==='Months'&&p.duration===1).map(p=>esc(p.name)+' '+money(p.price)).join('<br>')||'—','All plans':l=>l.plans.map(p=>esc(p.name)+' · '+rate(p)+' · '+p.available+' slots').join('<br>'),'Trial':l=>l.trial_limit?'Yes':'No','Rating':average};
 facilities.forEach(s=>rows[s]=l=>l.facilities.includes(s)?'Yes':'—');
 main.innerHTML='<h1>Compare libraries</h1><p>Up to three locations · Starting '+(filters.first_day||today())+'</p>'+link('Explore libraries','explore')+'<div class="scroll"><table>'+Object.entries(rows).map(([k,fn])=>{let cells=ls.map(fn);return '<tr class="'+(new Set(cells).size>1?'diff':'')+'"><th>'+k+'</th>'+cells.map(v=>'<td>'+v+'</td>').join('')+'</tr>'}).join('')+'</table></div>'
}
function detail(l){
 if(!l)return main.innerHTML='Listing unavailable.';
 branch=l.id;
 main.innerHTML=`<div class="between"><h1>${esc(l.name)}</h1>${compareBtn(l)}</div>${badge(l)}<p>${locationText(l)} · ${average(l)}</p>
 <div class="gallery">${photo(l)}${l.photos.slice(1).map((_,i)=>photo(l,i+1)).join('')}</div>
 <article><h2>About this space</h2>${esc(l.description)}<p>${esc(l.address)} · ${esc(l.state)} ${l.pin}</p>
 <p>${hours(l)} · ${l.days.map(i=>dayNames[i-1]).join(', ')}</p>${l.facilities.map(esc).join(' · ')}
 <p>${l.sample?'Sample data · illustrative photos':`<a href="tel:${l.phone}">${l.phone}</a> ${l.whatsapp?'<a href="https://wa.me/91'+l.whatsapp+'">WhatsApp</a>':''} <a href="${esc(l.maps||'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(l.address+' '+l.city))}">Directions ↗</a>`}</p></article>
 <h2>Membership plans</h2>${field('start','Preferred start','date',filters.first_day||today(),'required min="'+today()+'"')}<p>Calculated from confirmed memberships and temporary holds. Not live occupancy.</p>
 <div class="grid">${l.plans.map(p=>box(esc(p.name),esc(p.description)+'<p>'+times(p)+' · '+p.available+' slots</p><strong>'+rate(p)+'</strong><p>Through '+p.last_day+'</p>'+(l.sample?'Demo only':btn('Request membership','book',p.id,'primary')))).join('')||empty}</div>
 <div class="row">${!l.sample&&l.trial_limit?btn('Request free trial · '+l.trial_minutes+' min','trial'):''}${!l.sample&&me?.role==='student'?btn('Link walk-in by email and mobile','link',l.id):''}</div>
 <h2>Reviews</h2>${l.reviews.map(r=>box('★ '+r.overall,esc(r.feedback)+'<p>'+esc(r.response)+'</p>'+btn('Report','report',r.id))).join('')||'No reviews yet'}`
}

const contact=(o={})=>field('full_name','Full name','text',o.full_name,'required minlength="2" maxlength="100"')+mobile('phone','Mobile',o.phone);
const mobile=(n,s,v,req=true)=>field(n,s,'tel',v,(req?'required ':'')+'pattern="[0-9]{10}"');
const num=(n,s,v=1,min=1)=>field(n,s,'number',v,'required min="'+min+'"');
const dateField=(v=today())=>field('first_day','Start date','date',v,'required min="'+today()+'"');
function auth(kind){
 const login=kind==='login';
 main.innerHTML='<div class="narrow">'+box(login?'Welcome back':'Create an account',form(login?'login':'signup',
 (login?'':select('role','I am',[['student','Student'],['owner','Library owner']],kind==='owner'?'owner':'student')+contact())+
 field('email','Email','email')+field('password','Password','password','','required minlength="8"')+(login?'':field('repeat','Confirm password','password'))+btn('Show passwords','show')+(login?btn('Resend confirmation email','resend'):''),login?'Log in':'Sign up')+link(login?'Create an account':'Already registered? Log in',login?'register':'login'))+'</div>'
}
function onboarding(l={}){
 const f=(n,s)=>field(n,s,'text',l[n]),time=(n,s,v)=>field(n,s,'time',(l[n]||v).slice(0,5));
 return form('save','<h3>1. Library details</h3>'+f('name','Library name')+f('description','Description')+mobile('phone','Public mobile',l.phone||me.phone)+mobile('whatsapp','WhatsApp (optional)',l.whatsapp,false)+
 '<h3>2. Location</h3>'+f('state','State')+f('city','City')+f('locality','Locality')+f('address','Street address')+field('pin','PIN','text',l.pin,'required pattern="[0-9]{6}"')+field('maps','Google Maps link (optional)','url',l.maps,'')+
 '<h3>3. Facilities</h3>'+checks('facilities',facilities,l.facilities)+'<h3>4. Photos</h3>'+field('files','Up to four photos, cover first. Replaces the gallery.','file','','multiple accept="image/jpeg,image/png,image/webp"')+'<div id="preview" class="gallery"></div>'+
 (l.id?'<p>Capacity and hours are locked to protect existing commitments.</p>':'<h3>5. Capacity and hours</h3>'+num('seats','Physical seats',30)+time('opens','Opening','06:00')+time('closes','Closing (same as opening for 24 hours)','22:00')+checks('days',dayNames,[1,2,3,4,5,6,7]))+
 '<h3>Free visits</h3>'+num('trial_limit','Daily limit (0 disables trials)',l.trial_limit||0,0)+num('trial_minutes','Minutes',l.trial_minutes||30,5)+time('trial_start','From','10:00')+time('trial_end','Until','16:00')+'<p>Add a plan to submit a new branch for approval. Edits require review.</p>','Save and continue',l.id)
}
const planForm=()=>form('plan',field('name','Plan name')+field('description','Description')+num('duration','Duration')+select('unit','Period',['Months','Days'])+field('starts','From','time','06:00')+field('ends','Until','time','12:00')+checks('full_day',['Use all opening hours'])+field('price','Fee ₹','number','','required min="0" step=".01"')+num('capacity','Slots'),'Add plan');
const payFields=()=>field('amount','Amount received ₹','number',0,'required min="0" step=".01"')+field('paid_on','Payment date','date',today(),'required max="'+today()+'"')+select('method','Method',['Cash','UPI','Bank transfer','Other'])+field('reference','Reference','text','','')+field('notes','Notes','text','','')+'<p>Manual entry · no digital verification</p>';
const nextDay=d=>new Date(Date.parse(d)+86400000).toISOString().slice(0,10);
function admission(b){
 let plans=desk.plans.filter(p=>p.active);
 if(!plans.length)return 'Add an active plan first.';
 return form(b?'renew':'walk',(b?field('member','','hidden',b.member)+esc(b.full_name):contact()+field('email','Email (optional)','email','',''))+select('plan','Plan',plans.map(p=>[p.id,p.name+' · '+rate(p)]),b?.plan)+dateField(b&&b.last_day>=today()?nextDay(b.last_day):today())+field('last_day','End date (blank for plan default)','date','','')+field('fee','Agreed fee ₹ (blank for plan default)','number','','min="0" step=".01"')+payFields(),'Admit member')
}
function accountReview(b){
 let r=desk.reviews.find(r=>r.booking===b.id)||{};
 return form('review',['overall','clean','environment','facilities'].map((k,i)=>select(k,['Overall','Cleanliness','Study environment','Facilities'][i],[5,4,3,2,1],r[k])).join('')+field('feedback','Feedback','text',r.feedback),'Publish review',b.id)
}
const balance=b=>Math.round((b.fee-b.paid)*100)/100;
const remaining=b=>Math.ceil((Date.parse(b.last_day)-Date.parse(today()))/86400000);
function record(b){
 let owner=me.role==='owner',student=me.role==='student',act=(s,a)=>btn(s,a,b.id),actions='';
 if(['Pending','Accepted'].includes(b.state)&&student)actions+=act('Cancel','cancel');
 if(owner){
 if(b.state==='Pending')actions+=act('Accept','accept')+act('Reject','reject');
 if(b.state==='Accepted')actions+=act('Confirm admission','confirm')+act('Cancel','cancel');
 if(!b.student)actions+=act('Edit contact','edit');
 if(b.admitted)actions+=act('Renew','renew')+(balance(b)>0?act('Record payment','pay'):'')+(['Active','Scheduled'].includes(b.state)?act('Cancel membership','cancel'):'')}
 if(student&&b.admitted)actions+=act('Request renewal','again')+(b.status==='Confirmed'&&b.first_day<=today()?act('Write or edit review','review'):'');
 return box('#'+b.id+' · '+esc(student?b.library_name:b.full_name),`<small>${b.state}</small> ${esc(b.snapshot.name)} · ${times(b.snapshot)}
 <p>${esc(b.library_name)} · ${b.first_day} → ${b.last_day} ${b.state==='Active'?' · '+(remaining(b)+1)+' days left':''}</p>
 <p>Requested ${b.created_at.slice(0,10)} · ${money(b.fee)} · ${b.phone} ${esc(b.email)}</p>${esc(b.message)}
 ${b.state==='Accepted'?'<p>Reserved until '+new Date(b.expires).toLocaleString()+'. Payment and admission pending.</p>':''}
 ${b.admitted?'<p>'+(balance(b)?b.paid?'Partially paid':'Unpaid':'Paid')+' · '+money(b.paid)+' received · '+money(balance(b))+' due</p>':''}<div class="row">${actions}</div>`)
}
function dashboard(tab='Overview'){
 const owner=me.role==='owner',admin=me.role==='admin',student=me.role==='student',D=desk,R=D.records,M=R.filter(b=>b.admitted),L=D.branches.find(l=>l.id===branch);
 let tabs=admin?['Overview','Pending','Libraries','Users','Bookings','Reviews','Reports']:owner?['Overview','Libraries','Plans','Seats','Bookings','Trials','Students','Memberships','Fees','Reviews','Reports','Profile']:['Overview','Bookings','Memberships','Trials','Reviews','Profile'];
 let content='',arr=(xs,fn)=>xs.map(fn).join('')||empty;
 let plans=()=>arr(D.plans,p=>box(esc(p.name)+' · '+rate(p),times(p)+'<p>'+p.capacity+' allocated · '+p.confirmed+' confirmed · '+p.reserved+' reserved · '+p.available+' available</p>'+btn(p.active?'Deactivate':'Activate','toggle',p.id)));
 const stats=obj=>'<div class="stats">'+Object.entries(obj).map(([k,v])=>'<article>'+esc(k)+'<h2>'+v+'</h2></article>').join('')+'</div>';
 let exp=M.filter(b=>b.state==='Active'&&remaining(b)<=7),pending=R.filter(b=>b.state==='Pending'),active=M.filter(b=>b.state==='Active');
 const monthly={};D.payments.forEach(p=>{let k=p.paid_on.slice(0,7);monthly[k]=(monthly[k]||0)+p.amount});
 if(tab==='new'||tab==='Edit')content=owner?onboarding(tab==='Edit'?L:{}):'';
 if(tab==='Profile')content=form('profile',contact(me))+esc(me.email);
 if(tab==='Overview'||tab==='Reports'){
 content=stats({'Active memberships':active.length,'Pending requests':pending.length,'Expiring soon':exp.length,...(student?{'Upcoming trials':D.trials.filter(t=>t.visit>=today()&&['Pending','Accepted'].includes(t.status)).length}:{'Collected this month':money(monthly[today().slice(0,7)]||0),'Outstanding':money(M.filter(b=>b.status!=='Cancelled').reduce((s,b)=>s+balance(b),0))}),...(owner?{'Physical seats':L?.seats||0}:admin?{'Libraries':D.branches.length,'Owners':D.users.filter(x=>x.role==='owner').length,'Students':D.users.filter(x=>x.role==='student').length,'Confirmed':M.length}:{})});
 if(!student)content+='<h3>Monthly collections</h3>'+arr(Object.keys(monthly).sort().reverse(),k=>'<p>'+k+' <meter value="'+monthly[k]+'" max="'+Math.max(...Object.values(monthly))+'"></meter> '+money(monthly[k])+'</p>');
 if(owner)content+='<h3>Shift capacity</h3>'+plans()+'<h3>Recent members</h3>'+arr([...new Map(R.map(b=>[b.member,b])).values()].sort((a,b)=>b.member-a.member).slice(0,4),b=>'<p>'+esc(b.full_name)+'</p>');
 content+='<h3>Expiring in seven days</h3>'+arr(exp,record)+'<h3>Recent bookings</h3>'+arr(R.slice(0,4),record)}
 if(tab==='Libraries'||tab==='Pending')content=arr(D.branches.filter(l=>(tab!=='Pending'||l.status==='Pending')),l=>box(esc(l.name)+' · '+l.status,'<div class="gallery">'+photo(l)+l.photos.slice(1).map((_,i)=>photo(l,i+1)).join('')+'</div>'+esc([l.description,l.address,l.locality,l.city,l.state,l.pin,l.phone,l.seats+' seats',hours(l),...l.facilities,l.reason].join(' · '))+(admin?form('decision',select('action','Decision',['Approved','Corrections','Rejected','Suspended'])+field('reason','Reason (required unless approving)','text','',''),'Submit decision',l.id):btn('Edit library','branch',l.id))));
 if(tab==='Plans'||tab==='Seats')content=(tab==='Plans'?planForm():dateField(filters.first_day||today()))+plans();
 if(['Students','Memberships','Bookings','Fees','Users'].includes(tab)){
 content=(owner&&tab==='Students'?btn('Add walk-in','walk','','primary'):'')+field('lookup','Search records','search','','')+select('status','Filter',tab==='Users'?['All','student','owner']:['All','Active','Scheduled','Expired','Cancelled','Pending','Accepted','Rejected','Expiring']);
 content+='<div id="records">'+(tab==='Users'?arr(D.users,u=>box(esc(u.full_name),esc(u.email)+' · '+u.role+' '+(u.role==='admin'?'':btn(u.suspended?'Restore':'Suspend','account',u.id)))):arr(tab==='Bookings'?R:M,b=>'<div data-state="'+b.state+'" data-exp="'+exp.includes(b)+'">'+record(b)+'</div>'))+'</div>';
 if(tab==='Fees')content+='<h3>Manual payment history</h3>'+arr(D.payments,p=>box('#'+p.booking+' · '+money(p.amount),esc([p.paid_on,p.method,p.reference,p.notes].join(' · '))))}
 if(tab==='Trials')content=arr(D.trials,t=>box(esc(t.library_name)+' · '+t.status,esc(t.full_name)+' '+t.phone+' · '+t.visit+' '+t.slot+' · '+t.minutes+' min '+(owner?(t.status==='Pending'?['Accepted','Rejected']:t.status==='Accepted'?['Completed']:[]).map(x=>btn(x,'visit',t.id)).join(''):'')));
 if(tab==='Reviews')content=arr(D.reviews,r=>box(esc(r.library_name)+' ★ '+r.overall+(r.reported?' · Reported':'')+(r.hidden?' · Hidden':''),esc(r.feedback)+'<p>'+esc(r.response)+'</p>'+(owner?form('respond',field('response','Response','text',r.response),'Reply',r.booking)+btn('Report','report',r.booking):admin?btn('Hide','moderate',r.booking)+btn('Publish','moderate',r.booking):btn('Edit','review',r.booking))));
 main.innerHTML='<div class="desk"><aside>'+btn('☰ Sections','sidebar','','mobile')+'<section><strong>'+esc(me.full_name)+'</strong><p>'+me.role+'</p>'+(owner?select('branch','Branch',D.branches.map(l=>[l.id,l.name]),branch)+link('＋ New branch','desk/new'):'')+tabs.map(s=>link(s,'desk/'+s,s===tab?'selected':'')).join('')+(student?link('Explore libraries','explore'):'')+btn('Log out','logout')+'</section></aside><div><h1>'+(tab==='new'?'List your library':esc(tab))+'</h1>'+ (owner&&L?'<p>'+esc(L.name)+' · '+L.status+' '+esc(L.reason)+'</p>':'')+content+'</div></div>'
}

function go(path){if(location.hash==='#'+path)route();else location.hash=path}
async function route(){
 const n=++seq;modal.close();nav();scrollTo(0,0);
 let [view,sub]=location.hash.slice(1).split('/');
 main.innerHTML='<p>Loading…</p>';
 try{
 if(view==='desk'){
 if(!me)return go('login');
 branch=Number(sessionStorage.branch)||0;
 let d=await api('desk',{library:branch,first_day:filters.first_day||today()});
 if(n!==seq)return;
 if(me.role==='owner'&&d.branches.length&&!d.branches.some(x=>x.id===branch)){sessionStorage.branch=d.branches[0].id;return route()}
 desk=d;dashboard(me.role==='owner'&&!d.branches.length&&sub!=='Profile'?'new':sub);
 }else if(['register','login','owner'].includes(view))auth(view);
 else if(view==='how')main.innerHTML=how();
 else{
 let data=[],batch;
 do{batch=await api('discover',{...(view==='explore'?{city:filters.city,q:filters.q}:{}),library:view==='library'?Number(sub):null,first_day:view==='explore'||view==='library'||view==='compare'?filters.first_day||today():today(),offset:data.length});data.push(...batch)}while(batch.length===100&&view);
 if(n!==seq)return;rooms=data;
 if(view==='explore')explore();else if(view==='compare')compare();else if(view==='library')detail(rooms[0]);else home()
 }
 images()
 }catch(e){main.innerHTML=box('Could not load this page',esc(e.message)+' '+btn('Try again','retry'))}
}
async function mutate(op,a){
 const result=await api(op,{...a,token:crypto.randomUUID()});
 modal.close();
 toast(op==='request'?'Request pending. Visit after acceptance and pay the owner directly.':op==='save'?'Saved. A plan and approval are required to publish.':'Saved successfully');
 if(op==='save'){sessionStorage.branch=result;go('desk/Plans')}
 else if(op==='request'||op==='trial')go('desk/'+(op==='trial'?'Trials':'Bookings'));
 else route()
}
async function compress(file){
 if(!['image/jpeg','image/webp','image/png'].includes(file.type)||file.size>5000000)throw Error('Choose JPEG, PNG or WebP files under 5 MB.');
 const img=await createImageBitmap(file),c=document.createElement('canvas'),s=Math.min(1,1050/Math.max(img.width,img.height));
 c.width=img.width*s;c.height=img.height*s;c.getContext('2d').drawImage(img,0,0,c.width,c.height);img.close();
 const data=c.toDataURL('image/jpeg',.72);if(data.length>=550000)throw Error('Choose a smaller image.');return data
}
document.addEventListener('submit',async e=>{
 e.preventDefault();const f=e.target,op=f.dataset.op,fd=new FormData(f),a=Object.fromEntries(fd),submit=f.querySelector('button.primary');
 if(submit.disabled)return;submit.disabled=true;
 try{
 if(['find','search'].includes(op)){filters={...a,features:fd.getAll('features')};page=0;return go('explore')}
 if(['signup','login'].includes(op)){
 if(op==='signup'&&a.password!==a.repeat)throw Error('Passwords do not match');
 const s=await send('/auth/v1/'+(op==='signup'?'signup':'token?grant_type=password'),{email:a.email,password:a.password,data:{phone:a.phone,full_name:a.full_name,role:a.role}},false);
 if(!s.access_token){toast('Open the confirmation email, then return here to log in.');return go('login')}
 saveSession(s);me=await api('me');return go('desk')
 }
 a.library=branch;
 if(f.dataset.id)a.id=Number(f.dataset.id);
 if(op==='save'){
 a.library=a.id||null;a.days=fd.getAll('days');a.facilities=fd.getAll('facilities');delete a.files;
 if(f.elements.files.files.length>4)throw Error('Choose up to four photos');
 a.images=await Promise.all([...f.elements.files.files].map(compress))
 }
 if(op==='plan'){a.full_day=!!a.full_day;delete a.id}
 if(op==='decision')a.library=a.id;
 if(!a.last_day)delete a.last_day;if(!a.fee)delete a.fee;
 if(['pay','confirm','walk','renew','decision'].includes(op)&&!confirm('Save this record? Check dates and amounts.'))return;
 await mutate(op,a)
 }catch(err){toast(err.message)}finally{submit.disabled=false}
});
document.addEventListener('click',async e=>{
 const el=e.target.closest('[data-act]');if(!el)return;
 const act=el.dataset.act,id=Number(el.dataset.id),a={library:branch,id,action:el.textContent},b=desk.records?.find(b=>b.id===id);
 el.disabled=true;
 try{
 switch(act){
 case 'retry':return route();
 case 'menu':return $('nav').classList.toggle('open');
 case 'sidebar':return $('aside section').classList.toggle('open');
 case 'close':return modal.close();
 case 'resend':{
 const input=el.form.elements.email;
 if(!input.reportValidity())return;
 await send('/auth/v1/resend',{type:'signup',email:input.value.trim()},false);
 toast('If confirmation is pending, check your inbox and spam folder. Then return here to log in.');
 return;
 }
 case 'show':el.form.querySelectorAll('[name=password],[name=repeat]').forEach(i=>i.type=i.type==='password'?'text':'password');el.textContent=el.textContent==='Show passwords'?'Hide passwords':'Show passwords';return;
 case 'logout':try{await send('/auth/v1/logout',{})}finally{saveSession(null);me=null;desk={};sessionStorage.removeItem('branch');go('home')}return;
 case 'compare':
 if(chosen.includes(id))chosen=chosen.filter(x=>x!==id);else if(chosen.length<3)chosen.push(id);else throw Error('Compare up to three libraries');
 localStorage.compare=JSON.stringify(chosen);nav();if(location.hash==='#compare')compare();else el.textContent=chosen.includes(id)?'✓ Added':'＋ Compare';return;
 case 'page':page=id;explore();images();scrollTo(0,0);return;
 case 'filter':case 'shift':case 'reset':page=0;filters=act==='shift'?{shift:el.dataset.id}:act==='filter'?{features:[el.dataset.id]}:{};return go('explore');
 case 'branch':sessionStorage.branch=id;return go('desk/Edit');
 case 'again':filters.first_day=b.last_day>=today()?nextDay(b.last_day):today();return go('library/'+b.library);
 case 'trial':case 'book':{
 if(!me)return go('login');
 if(me.role!=='student')throw Error('Log in as a student');
 const l=rooms[0],p=l.plans.find(x=>x.id===id),info=esc(me.full_name)+' · '+me.phone+' · '+esc(me.email);
 if(l.sample)throw Error('This sample library does not take real bookings.');
 if(act==='trial')return pop('Free trial',form('trial',info+dateField()+field('slot','Time · '+l.trial_minutes+' minutes between '+l.trial_start+' and '+l.trial_end,'time',l.trial_start.slice(0,5)),'Request visit'));
 return pop(esc(p.name),form('request',info+field('plan','','hidden',id)+field('quoted','','hidden',p.price)+field('first_day','Start','date',filters.first_day||today(),'readonly')+'<p>Until '+p.last_day+' · '+times(p)+' · '+rate(p)+'</p>'+field('message','Message (optional)','text','','')+'<p>Acceptance is a temporary hold. Pay the owner directly at admission.</p>','Request membership'))
 }
 case 'walk':case 'renew':return pop('Admission',admission(b));
 case 'edit':return pop('Member details',form('edit',contact(b)+field('email','Email','email',b.email,''),'Save',b.member));
 case 'review':return pop('Review',accountReview(b));
 case 'pay':case 'confirm':return pop('Balance '+money(balance(b)),form(act,payFields(),el.textContent,id));
 case 'account':a.user=el.dataset.id;delete a.id;break;
 }
 if(confirm(act==='visit'&&a.action==='Accepted'?'Can you accommodate this visitor without disrupting members?':el.textContent+'?'))await mutate(act,a)
 }catch(err){toast(err.message)}finally{el.disabled=false}
});
document.addEventListener('input',e=>{
 const n=e.target.name;
 if(n==='lookup'||n==='status'){
 const q=$('[name=lookup]').value.toLowerCase(),s=$('[name=status]').value;
 for(const item of $('#records').children)item.hidden=!item.textContent.toLowerCase().includes(q)||!(s==='All'||s===item.dataset.state||s==='Expiring'&&item.dataset.exp==='true'||!item.dataset.state&&item.textContent.includes(s))
 }
});
document.addEventListener('change',async e=>{
 const {name,value,files}=e.target;
 if(name==='branch'){sessionStorage.branch=value;route()}
 if((name==='start'||name==='first_day'&&!e.target.form)&&e.target.validity.valid&&value){filters.first_day=value;route()}
 if(name==='files')try{$('#preview').innerHTML=(await Promise.all([...files].slice(0,4).map(compress))).map(s=>'<img class="photo" src="'+s+'" alt="Preview">').join('')}catch(err){toast(err.message)}
});
window.onhashchange=route;
(async()=>{try{if(location.hash.includes("access_token=")||location.hash.includes("error_description=")){history.replaceState(null,"","#login");toast("Log in after email confirmation.")}if(session)me=await api('me')}catch(e){toast(e.message);saveSession(null)}route()})();


