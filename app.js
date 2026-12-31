'use strict';
const KEY='feeflow.v2', OLD='feeReminder.v1', $=s=>document.querySelector(s);
const pad=n=>String(n).padStart(2,'0');
const iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const date=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const today=()=>iso(new Date());
const addDays=n=>{const d=new Date();d.setDate(d.getDate()+n);return iso(d)};
/* Month arithmetic keeps the billing day: 31 Jan -> 28 Feb -> 31 Mar */
function addMonths(s,n,day){
  const d=date(s), t=new Date(d.getFullYear(),d.getMonth()+n,1);
  t.setDate(Math.min(day||d.getDate(),new Date(t.getFullYear(),t.getMonth()+1,0).getDate()));
  return iso(t);
}
const nice=s=>date(s).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
const rs=n=>'PKR '+Math.round(n).toLocaleString('en-PK');
const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
function phone(v){
  let p=String(v).replace(/\D/g,'').replace(/^00/,'');
  if(p.startsWith('920'))p='92'+p.slice(3);
  else if(p.startsWith('0'))p='92'+p.slice(1);
  else if(p.length===10&&p[0]==='3')p='92'+p;
  return /^923\d{9}$/.test(p)?p:null;
}

const isDate=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&iso(date(s))===s;
const goodId=x=>/^[\w-]+$/.test(x);
const short=s=>date(s).toLocaleDateString('en-GB',{day:'2-digit',month:'short'});
const monthKey=n=>{const d=new Date();return iso(new Date(d.getFullYear(),d.getMonth()+n,1)).slice(0,7)};
const METHODS=['Cash','Easypaisa','JazzCash','Bank transfer'];

function demo(){
  const d={branches:[{id:'b1',biz:'IronPulse Fitness Club',name:'Rawalpindi Branch'}],current:'b1',members:[],payments:[]};
  [['Bilal Ahmed',3500,'Gym Morning',-3],['Muhammad Hamza',4000,'Evening Cardio',1],['Zainab Fatima',3000,'Female Cardio',20,1],['Ayesha Khan',3500,'Female Cardio',-6],['Usman Ali',3000,'Gym Morning',-11],
   ['Fatima Noor',4000,'Ladies Batch',3],['Hira Sheikh',5000,'Personal Training',5],['Hamza Malik',2500,'Gym Evening',18,1],['Sana Iqbal',3500,'Evening Cardio',23,1],['Zain Abbas',6000,'CrossFit',26,1]]
  .forEach(([name,fee,cat,off,paid],i)=>{
    const due=addDays(off), id='demo'+i;
    d.members.push({id,branch:'b1',name,phone:'92300000000'+i,fee,cat,join:addMonths(due,-6),due,day:date(due).getDate(),status:paid?'Paid':'Unpaid'});
    for(let k=5;k>0;k--)if(i<(k===1?4:6-k))d.payments.push({id:`h${i}-${k}`,mid:id,branch:'b1',amount:fee,method:METHODS[i%4],date:monthKey(-k)+'-10',prevDue:'2000-01-01',newDue:'2000-01-01',prevStatus:'Unpaid'});
    if(paid)d.payments.push({id:'p'+i,mid:id,branch:'b1',amount:fee,method:METHODS[i%4],date:today(),prevDue:addMonths(due,-1),newDue:due,prevStatus:'Unpaid'});
  });
  return d;
}

function clean(d){
  if(!d||!Array.isArray(d.members)||!Array.isArray(d.payments))throw Error('bad file');
  const branches=(Array.isArray(d.branches)&&d.branches.length?d.branches:[{id:'b1',biz:d.biz,name:'Main Branch'}]).map(b=>{
    if(!goodId(b.id))throw Error('bad branch');
    return {id:b.id,biz:String(b.biz||'My Academy').slice(0,50),name:String(b.name||'Main Branch').slice(0,40)};
  });
  const br=x=>branches.some(b=>b.id===x)?x:branches[0].id;
  return {branches,current:br(d.current),
    members:d.members.map(m=>{
      if(!goodId(m.id)||!m.name||!phone(m.phone)||!(+m.fee>0)||!isDate(m.join)||!isDate(m.due))throw Error('bad member');
      return {id:m.id,branch:br(m.branch),name:String(m.name),phone:phone(m.phone),fee:+m.fee,cat:String(m.cat||''),join:m.join,due:m.due,day:+m.day||date(m.due).getDate(),status:m.status==='Paid'?'Paid':'Unpaid',reminded:isDate(m.reminded)?m.reminded:''};
    }),
    payments:d.payments.map(p=>{
      if(!goodId(p.id)||!goodId(p.mid)||!(+p.amount>0)||![p.date,p.prevDue,p.newDue].every(isDate))throw Error('bad payment');
      return {id:p.id,mid:p.mid,branch:br(p.branch),amount:+p.amount,method:METHODS.includes(p.method)?p.method:'Cash',date:p.date,prevDue:p.prevDue,newDue:p.newDue,prevStatus:p.prevStatus==='Paid'?'Paid':'Unpaid'};
    })};
}

let db, locked=false, view='dashboard', filter='All', batch='', sort='due', editing=null, timer;
function toast(t){
  const el=$('#toast'), host=$('dialog[open]')||document.body;
  if(el.parentElement!==host)host.append(el);
  el.textContent=t; clearTimeout(timer);
  timer=setTimeout(()=>{el.textContent='';if(el.parentElement!==document.body)document.body.append(el)},3500);
}
function save(){
  if(locked)return toast('Not saved: stored data could not be read. Import a backup.');
  try{localStorage.setItem(KEY,JSON.stringify(db))}catch(e){toast('Could not save. Export a backup now.')}
}
function load(){
  try{
    const raw=localStorage.getItem(KEY)||localStorage.getItem(OLD);
    db=raw?clean(JSON.parse(raw)):demo(); locked=false; save();
  }catch(e){locked=true;db={branches:[{id:'b1',biz:'My Academy',name:'Main Branch'}],current:'b1',members:[],payments:[]};setTimeout(()=>toast('Stored data could not be read. It was not overwritten.'),100)}
}

function info(m){
  const t=today(), days=Math.round((date(m.due)-date(t))/864e5);
  const type=days<0?'overdue':days<=5?'soon':m.status==='Paid'?'paid':'unpaid';
  let months=0;
  if(days<0){while(months<120&&addMonths(m.due,months,m.day)<=t)months++;months=months||1}
  else if(type==='unpaid'){months=1}
  return {days,type,months,owed:months*m.fee};
}
const branch=()=>db.branches.find(b=>b.id===db.current)||db.branches[0];
const mine=()=>db.members.filter(m=>m.branch===db.current).map(m=>({m,...info(m)}));
const paysOf=()=>db.payments.filter(p=>p.branch===db.current);
const sum=a=>a.reduce((t,p)=>t+p.amount,0);
const lastPay=m=>{const list=db.payments.filter(p=>p.mid===m.id).sort((a,b)=>a.date.localeCompare(b.date));const p=list.pop();return p&&p.newDue===m.due?p:null};
function message(m){
  const i=info(m);
  return `Assalam-o-Alaikum ${m.name},\n\nThis is a polite reminder from ${branch().biz}. Your fee of ${rs(i.owed||m.fee)}${i.months>1?` (${i.months} months)`:''} ${i.days<0?'was':'is'} due on ${nice(m.due)}.\n\nKindly pay at your convenience. If you have already paid, please ignore this message. Thank you!`;
}
const wa=(m,text)=>`<a class="btn green" data-a="remind" data-id="${m.id}" target="_blank" rel="noopener" href="https://wa.me/${m.phone}?text=${encodeURIComponent(message(m))}">${text}</a>`;

function card({m,days,type,months,owed}){
  const label=days<0?`OVERDUE (${-days} DAY${days<-1?'S':''})`:days===0?'DUE TODAY':days===1?'DUE TOMORROW':type==='soon'?`DUE IN ${days} DAYS`:type==='paid'?'PAID':'UNPAID';
  const p=lastPay(m), more=`<button class="more" data-a="menu" data-id="${m.id}" aria-label="More options">...</button>`;
  return `<article><div class="row"><b>${esc(m.name)}</b><span class="tag ${type}">${label}</span></div>
<small>${esc(m.cat||'No batch')} - ${rs(m.fee)}<br>+92 ${m.phone.slice(2,5)} ${m.phone.slice(5)} - Joined: ${nice(m.join)}</small>
${months>1?`<div class="overdue">${months} months owed: ${rs(owed)}</div>`:''}${view==='reminders'&&m.reminded?`<div class="mut">WhatsApp opened ${short(m.reminded)}</div>`:''}
<div class="row" style="margin-top:10px">${type==='paid'?`<small style="flex:1">${p?`Paid via ${p.method} on ${short(p.date)}`:'Marked as paid'}</small>`:`${wa(m,'Send Reminder')}<button data-a="pay" data-id="${m.id}">Mark Paid</button>`}${more}</div></article>`;
}

function render(){
  const all=mine(), pays=paysOf(), b=branch();
  const over=all.filter(x=>x.type==='overdue'), soon=all.filter(x=>x.type==='soon');
  const now=sum(pays.filter(p=>p.date.startsWith(monthKey(0)))), prev=sum(pays.filter(p=>p.date.startsWith(monthKey(-1))));
  const due=over.reduce((t,x)=>t+x.owed,0), pct=now+due?Math.round(now/(now+due)*100):0;
  const change=prev?Math.round((now-prev)/prev*100):null;
  const totals=[-5,-4,-3,-2,-1,0].map(n=>[monthKey(n),sum(pays.filter(p=>p.date.startsWith(monthKey(n))))]), max=Math.max(1,...totals.map(t=>t[1]));
  const mName=k=>date(k+'-01').toLocaleDateString('en-GB',{month:'short'});
  $('#branch').innerHTML=db.branches.map(x=>`<option value="${esc(x.id)}">${esc(x.biz)} - ${esc(x.name)}</option>`).join('');
  $('#branch').value=db.current; document.title='FeeFlow - '+b.biz;
  $('#bell').classList.toggle('dot',over.length+soon.length>0);
  $('#title').hidden=view==='dashboard'; $('#title').textContent=view[0].toUpperCase()+view.slice(1);
  $('#stats').hidden=view!=='dashboard';
  $('#finder').hidden=view!=='dashboard'&&view!=='members';
  $('#list').hidden=view==='reports'||view==='settings';
  $('#reports').hidden=view!=='reports'; $('#settings').hidden=view!=='settings';
  $('.fab').hidden=view==='reports'||view==='settings';
  document.querySelectorAll('nav button').forEach(x=>x.setAttribute('aria-current',x.dataset.view===view?'page':'false'));
  const spark=totals.map((t,i)=>`${i*14},${26-t[1]/max*24}`).join(' ');
  $('#stats').innerHTML=`<div class="grid"><div><small>Total Members</small><strong>${all.length} Active</strong></div>
<div><small>Collected (${mName(monthKey(0))})</small><strong>${rs(now)}</strong><small class="${change<0?'overdue':'paid'}">${change===null?'No data last month':`${change>=0?'+':''}${change}% vs last month`}</small>
<svg viewBox="0 0 70 28" style="width:70px;height:28px;display:block" class="paid"><polyline points="${spark}"/></svg></div>
<div><small>Pending Overdue</small><strong>${rs(due)}</strong><small class="overdue">${over.length} Unpaid</small></div>
<div><small>Due Within 5 Days</small><strong class="soon">${soon.length} Member${soon.length===1?'':'s'}</strong></div></div>
<p style="margin-top:12px"><b>Quick Summary:</b> <small>${pct}% Collected - ${over.length} Pending</small></p><div class="bar"><i style="width:${pct}%"></i></div>`;
  const tabs=[['All','All Members',all.length,''],['overdue','Overdue',over.length,'overdue'],['soon','Due Soon',soon.length,'soon'],['paid','Paid',all.filter(x=>x.type==='paid').length,'paid']];
  $('#chips').innerHTML=tabs.map(([k,n,c,cl])=>`<button class="${cl}" data-a="tab" data-id="${k}" aria-pressed="${filter===k}">${n} ${c}</button>`).join('')+`<button data-a="filters">${batch?esc(batch):'Batches / Slots'}</button>`;
  const q=$('#q').value.trim().toLowerCase(), digits=/^[\d+\s-]+$/.test(q)?q.replace(/\D/g,'').replace(/^0/,'92'):'';
  const shown=(view==='reminders'?[...over,...soon]:all.filter(x=>(filter==='All'||x.type===filter)&&(!batch||x.m.cat===batch)&&((x.m.name+' '+x.m.cat).toLowerCase().includes(q)||(digits&&x.m.phone.includes(digits)))))
    .sort((a,c)=>sort==='name'?a.m.name.localeCompare(c.m.name):sort==='fee'?c.m.fee-a.m.fee:a.days-c.days);
  $('#list').innerHTML=shown.map(card).join('')||`<p class="mut">${view==='reminders'?'Nobody needs a reminder right now.':'No members found. Change the search or filter, or add a member.'}</p>`;
  const bars=rows=>{const top=Math.max(1,...rows.map(r=>r[1]));return rows.map(([n,v])=>`<div style="margin-top:10px">${esc(n)}: <b>${rs(v)}</b><div class="bar"><i style="width:${v/top*100}%"></i></div></div>`).join('')||'<p class="mut">No payments yet.</p>'};
  const month=pays.filter(p=>p.date.startsWith(monthKey(0)));
  $('#reports').innerHTML=`<div class="panel"><h2>Last 6 months</h2>${bars(totals.map(([k,v])=>[mName(k),v]))}</div>
<div class="panel"><h2>This month by payment method</h2>${bars(METHODS.map(x=>[x,sum(month.filter(p=>p.method===x))]).filter(r=>r[1]))}</div>`;
  $('#cats').innerHTML=[...new Set(all.map(x=>x.m.cat).filter(Boolean))].map(c=>`<option value="${esc(c)}">`).join('');
  if(document.activeElement!==$('#bizIn')&&document.activeElement!==$('#brIn')){$('#bizIn').value=b.biz;$('#brIn').value=b.name}
}

const form=$('#mForm'), f=form.elements;
function openForm(m){
  editing=m||null; form.reset(); f.phone.setCustomValidity('');
  $('#mTitle').textContent=m?'Edit member':'Add member';
  const v=m||{join:today(),due:addMonths(today(),1),status:'Unpaid'};
  for(const k of ['name','phone','fee','join','due','cat','status'])f[k].value=v[k]??'';
  $('#mDlg').showModal();
}
f.join.onchange=()=>{if(!editing&&f.join.value)f.due.value=addMonths(f.join.value,1)};
f.phone.oninput=()=>f.phone.setCustomValidity('');
form.onsubmit=e=>{
  e.preventDefault();
  const p=phone(f.phone.value), name=f.name.value.trim();
  if(!p){f.phone.setCustomValidity('Enter a Pakistani mobile number, e.g. 03001234567');return form.reportValidity()}
  if(!name){f.name.value='';return form.reportValidity()}
  const m={id:editing?editing.id:uid(),branch:editing?editing.branch:db.current,name,phone:p,fee:+f.fee.value,cat:f.cat.value.trim(),join:f.join.value,due:f.due.value,status:f.status.value,
    day:editing&&editing.due===f.due.value?editing.day:date(f.due.value).getDate(),reminded:editing?editing.reminded:''};
  if(editing){const i=db.members.findIndex(x=>x.id===m.id);if(i>-1)db.members[i]=m;}else db.members.push(m);
  $('#mDlg').close(); save(); render(); toast('Member saved');
};

function sheet(html){$('#dbody').innerHTML=html+'<button data-a="close">Close</button>';if(!$('#dlg').open)$('#dlg').showModal()}
const actions={
  add:()=>openForm(),
  close:(m,el)=>el.closest('dialog').close(),
  tab:(m,el)=>{filter=el.dataset.id},
  remind:m=>{if(!m)return true;m.reminded=today();save();setTimeout(render,300);return true},
  filters:()=>{
    const cats=[...new Set(mine().map(x=>x.m.cat).filter(Boolean))];
    sheet(`<h2>Sort and filter</h2><label>Batch / slot<select id="fBatch"><option value="">All batches</option>${cats.map(c=>`<option>${esc(c)}</option>`).join('')}</select></label>
<label>Sort by<select id="fSort"><option value="due">Due date</option><option value="name">Name</option><option value="fee">Highest fee</option></select></label><button class="green" data-a="apply">Apply</button>`);
    $('#fBatch').value=batch; $('#fSort').value=sort; return true;
  },
  apply:()=>{batch=$('#fBatch').value;sort=$('#fSort').value;$('#dlg').close()},
  menu:m=>{if(!m)return true;sheet(`<h2>${esc(m.name)}</h2>${wa(m,'Send WhatsApp Reminder')}<button data-a="pay" data-id="${m.id}">Mark Paid</button><button data-a="edit" data-id="${m.id}">Edit</button>
<button data-a="history" data-id="${m.id}">Payment history</button>${lastPay(m)?`<button data-a="undo" data-id="${m.id}">Reset last payment</button>`:''}<button class="overdue" data-a="del" data-id="${m.id}">Delete</button>`);return true},
  edit:m=>{if(!m)return true;$('#dlg').close();openForm(m);return true},
  history:m=>{if(!m)return true;sheet(`<h2>${esc(m.name)}: payments</h2>${db.payments.filter(p=>p.mid===m.id).slice().reverse().map(p=>`<div>${nice(p.date)}: ${rs(p.amount)} (${esc(p.method)})</div>`).join('')||'<p class="mut">No payments recorded.</p>'}`);return true},
  pay:m=>{if(!m)return true;sheet(`<h2>Mark ${esc(m.name)} paid</h2><p>${rs(m.fee)} for one month. Next due date becomes ${nice(addMonths(m.due,1,m.day))}.</p>
<label>Payment method<select id="method">${METHODS.map(x=>`<option>${x}</option>`).join('')}</select></label><button class="green" data-a="confirmPay" data-id="${m.id}">Record payment</button>`);return true},
  confirmPay:m=>{
    if(!m)return true;
    const next=addMonths(m.due,1,m.day);
    db.payments.push({id:uid(),mid:m.id,branch:m.branch,amount:m.fee,method:$('#method').value,date:today(),prevDue:m.due,newDue:next,prevStatus:m.status});
    m.due=next; m.status='Paid'; $('#dlg').close(); save(); toast('Payment recorded');
  },
  undo:m=>{
    if(!m)return true;
    const p=lastPay(m); if(!p||!confirm(`Remove the ${rs(p.amount)} payment of ${nice(p.date)}?`))return true;
    m.due=p.prevDue; m.status=p.prevStatus; db.payments=db.payments.filter(x=>x.id!==p.id); $('#dlg').close(); save(); toast('Payment removed');
  },
  del:m=>{
    if(!m||!confirm(`Delete ${m.name}? Money already collected stays in the totals.`))return true;
    db.members=db.members.filter(x=>x.id!==m.id); $('#dlg').close(); save(); toast('Member deleted');
  },
  saveNames:()=>{const biz=$('#bizIn').value.trim(),name=$('#brIn').value.trim();if(!biz||!name){toast('Enter both names');return true}Object.assign(branch(),{biz,name});save();toast('Names saved')},
  addBranch:()=>{
    const biz=$('#bizIn').value.trim(), name=$('#brIn').value.trim();
    if(!biz||!name){toast('Enter both names');return true}
    if(db.branches.some(x=>x.biz.toLowerCase()===biz.toLowerCase()&&x.name.toLowerCase()===name.toLowerCase())){toast('This branch already exists. Type a different branch name.');$('#brIn').focus();return true}
    const id=uid(); db.branches.push({id,biz,name}); db.current=id; batch=''; filter='All'; $('#q').value=''; view='dashboard';
    document.activeElement?.blur?.(); save(); scrollTo(0,0); toast(`${name} added. Add its first member.`);
  },
  delBranch:()=>{
    if(db.branches.length<2){toast('You need at least one branch');return true}
    if(!confirm(`Delete ${branch().name} with its members and payments?`))return true;
    const id=db.current; for(const k of ['members','payments'])db[k]=db[k].filter(x=>x.branch!==id);
    db.branches=db.branches.filter(b=>b.id!==id); db.current=db.branches[0].id; batch=''; save();
  },
  export:()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(db,null,2)],{type:'application/json'}));
    a.download=`feeflow-backup-${today()}.json`; document.body.append(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),10000); toast('Backup download started'); return true;
  },
  import:()=>{$('#file').click();return true},
  demo:()=>{if(!confirm('Replace ALL current records with demo data?'))return true;db=demo();locked=false;batch='';filter='All';save();toast('Demo data loaded')},
  clear:()=>{if(!confirm('Delete ALL members and payments in every branch? Export a backup first.'))return true;db.members=[];db.payments=[];locked=false;batch='';save()}
};
document.addEventListener('click',e=>{
  const nav=e.target.closest('[data-view]');
  if(nav){view=nav.dataset.view;render();return scrollTo(0,0)}
  const el=e.target.closest('[data-a]'); if(!el)return;
  const m=db.members.find(x=>x.id===el.dataset.id);
  const fn=actions[el.dataset.a];
  if(fn&&!fn(m,el))render();
});
$('#file').onchange=async e=>{
  const file=e.target.files[0]; e.target.value=''; if(!file)return;
  try{
    const next=clean(JSON.parse(await file.text()));
    if(!confirm(`Replace current records with ${next.members.length} members from this backup?`))return;
    db=next; locked=false; batch=''; save(); render(); toast('Backup imported');
  }catch(err){toast('Import failed: choose a backup exported from this app.')}
};
$('#q').oninput=render;
$('#branch').onchange=e=>{db.current=e.target.value;batch='';save();render()};
load(); render();
document.addEventListener('visibilitychange',()=>{if(!document.hidden)render()});
window.addEventListener('storage',e=>{if(e.key===KEY){load();render()}});
if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();
if('serviceWorker' in navigator&&location.protocol.startsWith('http')){
  navigator.serviceWorker.register('sw.js').catch(()=>{});
}
