import {COURSES,SK,levelFrom,m} from './content.js';
import {UI} from './i18n.js';
import {makeBackend} from './backend.js';

const $=s=>document.querySelector(s),main=$('#main');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ls={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
let lang=new URLSearchParams(location.search).get('lang')||ls.get('ornek-lang',null)||(navigator.language||'en').slice(0,2);
if(lang==='kk')lang='kz';if(!UI[lang])lang='en';
const t=k=>UI[lang][k]??UI.en[k]??k;
const L=o=>o?.[lang]??o?.en??'';
const S={user:null,progress:{},px:null,cache:{}};
let B=null;

// ---------- progress helpers ----------
const lvl=sid=>S.progress[sid]?.level||0;
const coursePct=c=>{const ids=c.units.flatMap(u=>u.skills);return Math.round(ids.reduce((a,s)=>a+lvl(s),0)/(ids.length*4)*100)};
const chip=(l,small)=>`<span class="lv lv${l}" title="${esc(t('lv')[l])}">${small?'':esc(t('lv')[l])}</span>`;
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`};
const aStatus=(a,prog)=>{const ls_=a.skills.map(s=>prog[s]?.level||0);if(ls_.every(l=>l>=3))return 'done';if(a.due&&a.due<today())return 'overdue';return ls_.some(l=>l>0)?'inProgress':'notStarted'};
async function loadProgress(){S.progress=S.user?await B.progress(S.user.uid):ls.get('ornek-anon',{})}
async function saveRec(sid,rec){S.progress[sid]=rec;if(S.user)await B.saveProgress(S.user.uid,sid,rec);else ls.set('ornek-anon',S.progress)}
async function mergeAnon(){const a=ls.get('ornek-anon',{});const keys=Object.keys(a);if(!keys.length)return;
  for(const k of keys){if((a[k].level||0)>(S.progress[k]?.level||0))await saveRec(k,a[k])}ls.set('ornek-anon',{})}

// ---------- header ----------
function header(){const u=S.user;
  $('#nav').innerHTML=`<a href="#/learn">${t('courses')}</a><a href="lab/">${t('lab')}</a>${u?`<a href="#/dashboard">${t('dash')}</a>`:''}`;
  $('#acct').innerHTML=u?`<span class="who" title="${esc(u.email||'')}">${esc(u.name)} · ${u.role==='teacher'?t('teacher'):t('student')}</span><button class="btn sm ghost" data-act="logout">${t('logout')}</button>`
    :`<a class="btn sm ghost" href="#/login">${t('login')}</a><a class="btn sm go" href="#/register">${t('register')}</a>`;
  document.querySelectorAll('[data-lang]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.lang===lang));
  document.documentElement.lang=lang==='kz'?'kk':lang;
  $('#foot').textContent=t('footer');
  $('#demo').hidden=B.mode!=='demo';$('#demo').textContent=t('demo');
}

// ---------- pages ----------
function pHome(){if(S.user)return pDashboard();
  return `<section class="hero"><div class="wrap heroin"><div><h1>${t('heroH')}</h1><p>${t('heroP')}</p><div class="row"><a class="btn go lg" href="#/learn">${t('start')}</a><a class="btn lg" href="#/register?role=teacher">${t('teacherCta')}</a></div></div>
   <div class="herocards">${COURSES.map(c=>`<a class="ccard" href="#/course/${c.id}" style="--c:${c.color}"><b>${esc(L(c.title))}</b><span>${esc(L(c.desc))}</span><i>${c.units.flatMap(u=>u.skills).length} ${t('skills')} →</i></a>`).join('')}</div></div></section>
   <section class="band"><div class="wrap how">${[1,2,3].map(i=>`<div><span class="hn">${['∑','✓','▦'][i-1]}</span><h3>${t('how'+i+'h')}</h3><p>${t('how'+i+'p')}</p></div>`).join('')}</div></section>
   <section class="band alt"><div class="wrap">${pLearnInner()}</div></section>`}
function pLearnInner(){return COURSES.map(c=>`<div class="cblock"><div class="chead"><h2><a href="#/course/${c.id}">${esc(L(c.title))}</a></h2><div class="bar"><i style="width:${coursePct(c)}%;background:${c.color}"></i></div><b>${coursePct(c)}%</b></div>
  <div class="units">${c.units.map(u=>`<div class="unit"><h4>${t('unit')} ${u.n}. ${esc(L(u.title))}</h4>${u.skills.map(s=>`<a class="srow" href="#/skill/${s}"><span class="sec">${SK[s].sec}</span><span>${esc(L(SK[s].title))}</span>${chip(lvl(s),true)}</a>`).join('')}</div>`).join('')}</div></div>`).join('')+legend()}
const legend=()=>`<div class="legend"><span>${t('legend')}:</span>${[0,1,2,3,4].map(l=>`<span>${chip(l,true)} ${esc(t('lv')[l])}</span>`).join('')}</div>`;
const pLearn=()=>`<section class="band"><div class="wrap"><h1 class="ph">${t('courses')}</h1>${pLearnInner()}</div></section>`;
function pCourse(id){const c=COURSES.find(x=>x.id===id);if(!c)return pLearn();
  return `<section class="band"><div class="wrap"><div class="chead big"><h1 style="color:${c.color}">${esc(L(c.title))}</h1><div class="bar"><i style="width:${coursePct(c)}%;background:${c.color}"></i></div><b>${coursePct(c)}%</b></div><p class="mute">${esc(L(c.desc))}</p>
  ${c.units.map(u=>`<div class="ucard"><h3>${t('unit')} ${u.n}. ${esc(L(u.title))}</h3><div class="sgrid">${u.skills.map(s=>`<a class="scard" href="#/skill/${s}"><span class="sec">${SK[s].sec}</span><b>${esc(L(SK[s].title))}</b>${chip(lvl(s))}</a>`).join('')}</div>${u.lab?`<a class="btn sm" href="lab/">${t('openLab')} →</a>`:''}</div>`).join('')}${legend()}</div></section>`}
function pSkill(id){const s=SK[id];if(!s)return pLearn();const c=COURSES.find(x=>x.id===s.course),u=c.units.find(x=>x.id===s.unit);
  return `<section class="band"><div class="wrap narrow"><p class="crumb"><a href="#/course/${c.id}">${esc(L(c.title))}</a> › ${t('unit')} ${u.n}</p><h1 class="ph"><span class="sec">${s.sec}</span> ${esc(L(s.title))}</h1><p>${chip(lvl(id))}</p>
   <div class="box"><h3>${t('lesson')}</h3><ul class="ideas">${L(s.ideas).map(x=>`<li>${esc(x)}</li>`).join('')}</ul><h3>${t('example')}</h3><p class="ex">${esc(L(s.ex))}</p></div>
   <div class="row"><a class="btn go lg" href="#/practice/${id}">${t('practice')} →</a>${u.lab?`<a class="btn lg" href="lab/">${t('openLab')}</a>`:''}</div></div></section>`}

// ---------- practice ----------
function startPractice(id){S.px={sid:id,qs:Array.from({length:5},()=>SK[id].gen()),i:0,res:[],state:'ask'};}
function pPractice(id){if(!SK[id])return pLearn();if(!S.px||S.px.sid!==id||S.px.state==='new')startPractice(id);const p=S.px,s=SK[id];
  if(p.state==='done')return pResult();
  const q=p.qs[p.i],dots=p.qs.map((_,i)=>`<i class="${i<p.res.length?(p.res[i]?'ok':'no'):i===p.i?'cur':''}"></i>`).join('');
  let inp='';const dis=p.state!=='ask'?'disabled':'';
  if(q.type==='choice')inp=`<div class="opts">${L(q.opts).map((o,i)=>`<label class="opt"><input type="radio" name="ans" value="${i}" ${dis}><span>${esc(o)}</span></label>`).join('')}</div>`;
  else if(q.type==='pair')inp=`<div class="pair">( <input id="a1" inputmode="decimal" autocomplete="off" aria-label="x" ${dis}> ; <input id="a2" inputmode="decimal" autocomplete="off" aria-label="y" ${dis}> )</div>`;
  else if(q.type==='list')inp=`<input id="a1" class="wide" autocomplete="off" placeholder="${t('typeList')}" ${dis}>`;
  else inp=`<div class="pair"><input id="a1" class="wide" inputmode="decimal" autocomplete="off" placeholder="${q.type==='pi'?t('typePi'):t('typeNum')}" ${dis}>${q.type==='pi'?' <b>π</b>':''}</div>`;
  let fb='';if(p.state!=='ask'){const ok=p.res[p.i];fb=`<div class="fb ${ok?'ok':'no'}"><b>${ok?t('correct'):t('wrong')}</b>${ok?'':` ${t('answerWas')}: <b>${esc(ansText(q))}</b>`}<p>${esc(L(q.sol))}</p></div>`}
  return `<section class="band"><div class="wrap narrow"><p class="crumb"><a href="#/skill/${id}">${esc(L(s.title))}</a></p><div class="dots">${dots}</div>
   <form class="qcard" id="qf"><p class="qtext">${esc(L(q.q))}</p>${inp}${fb}
   <div class="row">${p.state==='ask'?`<button class="btn go lg">${t('check')}</button><button type="button" class="btn ghost" data-act="reveal">${t('showSol')}</button>`:`<button class="btn go lg" type="button" data-act="nextq">${p.i<4?t('next'):t('finish')}</button>`}</div></form></div></section>`}
function ansText(q){if(q.type==='choice')return L(q.opts)[q.ans];if(q.type==='pair')return `(${m(q.ans[0])}; ${m(q.ans[1])})`;if(q.type==='list')return q.ans.map(m).join('; ');return q.show||m(Math.round(q.ans*1e4)/1e4)}
function num(s){if(s==null)return NaN;s=String(s).trim().replace(/[−–]/g,'-').replace(/\s+/g,'').replace(/π$/,'');if(!s)return NaN;
  if(/^-?\d+([.,]\d+)?\/-?\d+([.,]\d+)?$/.test(s)){const [a,b]=s.replace(/,/g,'.').split('/');return parseFloat(a)/parseFloat(b)}
  s=s.replace(',','.');return /^-?(\d+\.?\d*|\.\d+)$/.test(s)?parseFloat(s):NaN}
const close=(a,b)=>Math.abs(a-b)<=0.005+1e-9;
function grade(q){
  if(q.type==='choice'){const r=document.querySelector('input[name=ans]:checked');return r?(+r.value===q.ans):null}
  if(q.type==='pair'){const x=num($('#a1').value),y=num($('#a2').value);if(isNaN(x)||isNaN(y))return null;return close(x,q.ans[0])&&close(y,q.ans[1])}
  if(q.type==='list'){const raw=$('#a1').value;const parts=raw.split(raw.includes(';')?';':',').map(num);if(!parts.length||parts.some(isNaN))return null;
    const a=[...parts].sort((x,y)=>x-y),b=[...q.ans].sort((x,y)=>x-y);return a.length===b.length&&a.every((v,i)=>close(v,b[i]))}
  const v=num($('#a1').value);if(isNaN(v))return null;return close(v,q.ans)}
function pResult(){const p=S.px,score=p.res.filter(Boolean).length,l=lvl(p.sid);
  return `<section class="band"><div class="wrap narrow center"><h1 class="ph">${t('result')}</h1><p class="big">${score} ${t('outOf')} 5</p><p>${t('levelNow')}: ${chip(l)}</p><p class="mute">+${score*10} ${t('pointsEarned')}</p>
   ${S.user?'':`<p class="note">${t('saveHint')} <a href="#/register">${t('register')}</a></p>`}
   <div class="row center"><a class="btn go lg" href="#/practice/${p.sid}" data-act="again">${t('practiceAgain')}</a><a class="btn lg" href="#/course/${SK[p.sid].course}">${t('backCourse')}</a></div></div></section>`}
async function finishPractice(){const p=S.px,score=p.res.filter(Boolean).length,prev=S.progress[p.sid]||{};
  const rec={level:levelFrom(score,prev.level||0),best:Math.max(prev.best||0,score),last:score,attempts:(prev.attempts||0)+1,correct:(prev.correct||0)+score,total:(prev.total||0)+5,updatedAt:Date.now()};
  p.state='done';try{await saveRec(p.sid,rec);if(S.user&&score){await B.addPoints(S.user.uid,score*10);S.user.points=(S.user.points||0)+score*10}}catch(e){console.error(e)}}

// ---------- auth pages ----------
function pAuth(kind){const role=new URLSearchParams(location.hash.split('?')[1]||'').get('role')||'student';
  if(kind==='reset')return `<section class="band"><div class="wrap auth"><h1 class="ph">${t('forgot')}</h1><form id="fReset" class="box form"><label>${t('email')}<input type="email" name="email" required autocomplete="email"></label><p class="err" id="err"></p><button class="btn go lg">${t('sendReset')}</button></form></div></section>`;
  const reg=kind==='register';
  return `<section class="band"><div class="wrap auth"><h1 class="ph">${reg?t('register'):t('login')}</h1><form id="${reg?'fReg':'fLog'}" class="box form">
   ${reg?`<label>${t('name')}<input name="name" required maxlength="60" autocomplete="name"></label><fieldset class="roles"><legend>${t('role')}</legend><label><input type="radio" name="role" value="student" ${role!=='teacher'?'checked':''}> ${t('student')}</label><label><input type="radio" name="role" value="teacher" ${role==='teacher'?'checked':''}> ${t('teacher')}</label></fieldset>`:''}
   <label>${t('email')}<input type="email" name="email" required autocomplete="email"></label><label>${t('pass')}<input type="password" name="pass" required minlength="6" autocomplete="${reg?'new-password':'current-password'}"></label>
   <p class="err" id="err"></p><button class="btn go lg">${reg?t('register'):t('login')}</button>
   <p class="mute">${reg?`${t('haveAcc')} <a href="#/login">${t('login')}</a>`:`${t('noAcc')} <a href="#/register">${t('register')}</a> · <a href="#/reset">${t('forgot')}</a>`}</p></form></div></section>`}
const authErr=e=>{const c=e?.code||'';return c.includes('email-already')?t('errEmail'):c.includes('weak-password')?t('errWeak'):(c.includes('invalid')||c.includes('wrong-password')||c.includes('user-not-found'))?t('errCred'):t('errGeneric')};

// ---------- dashboard ----------
async function pDashboard(){if(!S.user)return pAuth('login');const u=S.user;
  if(u.role==='teacher'){const cls=await B.teacherClasses();
    return `<section class="band"><div class="wrap"><h1 class="ph">${t('hello')}, ${esc(u.name)}</h1>
     <div class="grid2"><div class="box"><h3>${t('tClasses')}</h3>${cls.length?cls.map(c=>`<a class="clrow" href="#/class/${c.id}"><b>${esc(c.name)}</b><span class="code">${esc(c.code)}</span><span class="mute">${c.count} ${t('students')}</span></a>`).join(''):`<p class="mute">—</p>`}</div>
     <form class="box form" id="fClass"><h3>${t('newClass')}</h3><input name="name" required maxlength="60" placeholder="${t('className')}"><p class="err" id="err"></p><button class="btn go">${t('create')}</button></form></div>
     <div class="box" style="margin-top:16px"><h3>${t('myCourses')}</h3>${COURSES.map(courseBar).join('')}</div></div></section>`}
  const classes=(await Promise.all((u.classes||[]).map(id=>B.getClass(id).catch(()=>null)))).filter(Boolean);
  const asg=(await Promise.all(classes.map(async c=>(await B.assignments(c.id).catch(()=>[])).map(a=>({...a,cls:c}))))).flat().sort((a,b)=>(a.due||'9').localeCompare(b.due||'9'));
  return `<section class="band"><div class="wrap"><div class="dhead"><h1 class="ph">${t('hello')}, ${esc(u.name)}</h1><span class="pts">${u.points||0} ${t('points')}</span></div>
   <div class="grid2"><div class="box"><h3>${t('assignments')}</h3>${asg.length?asg.map(a=>assignRow(a,S.progress,true)).join(''):`<p class="mute">${t('noAssign')}</p>`}</div>
   <div class="box"><h3>${t('myCourses')}</h3>${COURSES.map(courseBar).join('')}</div></div>
   <div class="grid2" style="margin-top:16px"><div class="box"><h3>${t('myClasses')}</h3>${classes.length?classes.map(c=>`<a class="clrow" href="#/class/${c.id}"><b>${esc(c.name)}</b><span class="mute">${t('teacherOf')}: ${esc(c.teacherName)}</span></a>`).join(''):'<p class="mute">—</p>'}</div>
   <form class="box form" id="fJoin"><h3>${t('joinClass')}</h3><input name="code" required maxlength="8" placeholder="${t('code')}" style="text-transform:uppercase"><p class="err" id="err"></p><button class="btn go">${t('join')}</button></form></div></div></section>`}
const courseBar=c=>`<a class="cbar" href="#/course/${c.id}"><b>${esc(L(c.title))}</b><div class="bar"><i style="width:${coursePct(c)}%;background:${c.color}"></i></div><span>${coursePct(c)}%</span></a>`;
function assignRow(a,prog,student){const st=aStatus(a,prog);return `<div class="arow"><div><b>${esc(a.title)}</b>${student?` <span class="mute">· ${esc(a.cls.name)}</span>`:''}<div class="askills">${a.skills.map(s=>`<a href="#/skill/${s}">${chip(prog[s]?.level||0,true)} ${SK[s]?esc(L(SK[s].title)):s}</a>`).join('')}</div></div><div class="aside">${a.due?`<span class="mute">${t('due')}: ${esc(a.due)}</span>`:''}${student?`<span class="st st-${st}">${t(st)}</span>`:''}</div></div>`}

// ---------- class page ----------
async function pClass(cid){if(!S.user)return pAuth('login');const c=await B.getClass(cid);if(!c)return `<section class="band"><div class="wrap">404</div></section>`;
  const asg=await B.assignments(cid).catch(()=>[]);
  if(c.teacherId!==S.user.uid){return `<section class="band"><div class="wrap"><h1 class="ph">${esc(c.name)}</h1><p class="mute">${t('teacherOf')}: ${esc(c.teacherName)}</p><div class="box"><h3>${t('assignments')}</h3>${asg.length?asg.map(a=>assignRow({...a,cls:c},S.progress,true)).join(''):`<p class="mute">${t('noAssign')}</p>`}</div></div></section>`}
  const mem=await B.members(cid),progs={};await Promise.all(mem.map(async x=>{progs[x.uid]=await B.progress(x.uid).catch(()=>({}))}));
  S.cache.cls={c,mem,progs,asg};const tab=S.cache.tab||'progress',course=S.cache.course||'algebra';
  const cc=COURSES.find(x=>x.id===course),ids=cc.units.flatMap(u=>u.skills);
  const pct=(p,ids_)=>Math.round(ids_.reduce((a,s)=>a+(p[s]?.level||0),0)/(ids_.length*4)*100);
  let body='';
  if(tab==='progress')body=mem.length?`<div class="seg">${COURSES.map(x=>`<button class="chip" data-act="course" data-v="${x.id}" aria-pressed="${x.id===course}">${esc(L(x.title))}</button>`).join('')}</div>
    <div class="scroll"><table class="grid"><thead><tr><th>${t('student1')}</th>${ids.map(s=>`<th title="${esc(L(SK[s].title))}">${SK[s].sec}</th>`).join('')}<th>%</th></tr></thead><tbody>
    ${mem.map(x=>`<tr><td>${esc(x.name)}</td>${ids.map(s=>`<td>${chip(progs[x.uid][s]?.level||0,true)}</td>`).join('')}<td class="n">${pct(progs[x.uid],ids)}%</td></tr>`).join('')}
    <tr class="avg"><td>${t('avg')}</td>${ids.map(s=>`<td class="n">${Math.round(mem.reduce((a,x)=>a+(progs[x.uid][s]?.level||0),0)/mem.length/4*100)}%</td>`).join('')}<td class="n">${Math.round(mem.reduce((a,x)=>a+pct(progs[x.uid],ids),0)/mem.length)}%</td></tr></tbody></table></div>${legend()}
    <p class="mute small">${ids.map(s=>`${SK[s].sec} ${esc(L(SK[s].title))}`).join(' · ')}</p>`:`<p class="mute">${t('noStudents')}</p>`;
  if(tab==='assign')body=`<form class="box form" id="fAssign"><h3>${t('newAssign')}</h3><label>${t('title')}<input name="title" required maxlength="80"></label><label>${t('dueDate')}<input type="date" name="due" min="${today()}"></label>
    <p class="lbl">${t('chooseSkills')}</p>${COURSES.map(x=>`<details ${x.id===course?'open':''}><summary>${esc(L(x.title))}</summary>${x.units.map(u=>`<p class="lbl">${t('unit')} ${u.n}. ${esc(L(u.title))}</p>${u.skills.map(s=>`<label class="ck"><input type="checkbox" name="sk" value="${s}"> ${SK[s].sec} ${esc(L(SK[s].title))}</label>`).join('')}`).join('')}</details>`).join('')}
    <p class="err" id="err"></p><button class="btn go">${t('give')}</button></form>
    ${asg.map(a=>{const done=mem.filter(x=>aStatus(a,progs[x.uid])==='done').length;return `<div class="box arow2"><div class="arow"><div><b>${esc(a.title)}</b>${a.due?` <span class="mute">· ${t('due')}: ${esc(a.due)}</span>`:''}<div class="askills">${a.skills.map(s=>`<span>${SK[s]?SK[s].sec+' '+esc(L(SK[s].title)):s}</span>`).join('')}</div></div><div class="aside"><b>${done}/${mem.length}</b> <span class="mute">${t('completed')}</span><button class="btn sm ghost" data-act="delA" data-v="${a.id}">${t('del')}</button></div></div>
     ${mem.length?`<div class="stlist">${mem.map(x=>{const st=aStatus(a,progs[x.uid]);return `<span class="st st-${st}">${esc(x.name)}: ${t(st)}</span>`}).join('')}</div>`:''}</div>`}).join('')}`;
  if(tab==='students')body=mem.length?`<div class="box">${mem.map(x=>`<div class="clrow"><b>${esc(x.name)}</b><span class="mute">${COURSES.map(cc_=>`${esc(L(cc_.title))}: ${pct(progs[x.uid],cc_.units.flatMap(u=>u.skills))}%`).join(' · ')}</span><button class="btn sm ghost" data-act="rmS" data-v="${x.uid}">${t('remove')}</button></div>`).join('')}</div>`:`<p class="mute">${t('noStudents')}</p>`;
  return `<section class="band"><div class="wrap"><div class="dhead"><h1 class="ph">${esc(c.name)}</h1><div class="codebox"><span class="mute">${t('shareCode')}</span><b class="code big2">${esc(c.code)}</b><button class="btn sm" data-act="copyCode" data-v="${esc(c.code)}">${t('copy')}</button></div></div>
   <div class="tabs">${[['progress','tabProgress'],['assign','tabAssign'],['students','tabStudents']].map(([k,l])=>`<button data-act="tab" data-v="${k}" aria-pressed="${tab===k}">${t(l)}</button>`).join('')}</div>${body}
   <p style="margin-top:24px"><button class="btn sm ghost" data-act="delClass" data-v="${cid}">${t('deleteClass')}</button></p></div></section>`}

// ---------- router ----------
async function route(){const h=location.hash.replace(/^#\/?/,''),[path]=h.split('?'),[pg,arg]=path.split('/');
  main.innerHTML=`<div class="wrap band"><p class="mute">${t('loading')}</p></div>`;
  let html;try{
    if(pg==='learn')html=pLearn();else if(pg==='course')html=pCourse(arg);else if(pg==='skill')html=pSkill(arg);else if(pg==='practice')html=pPractice(arg);
    else if(pg==='login'||pg==='register'||pg==='reset')html=S.user&&pg!=='reset'?await pDashboard():pAuth(pg);
    else if(pg==='dashboard')html=await pDashboard();else if(pg==='class')html=await pClass(arg);else html=await pHome();
  }catch(e){console.error(e);html=`<div class="wrap band"><p class="err">${t('errGeneric')}</p><pre class="small">${esc(e.message)}</pre></div>`}
  main.innerHTML=html;header();
  const first=main.querySelector('#a1,input[name=ans]');if(first&&S.px?.state==='ask')first.focus({preventScroll:true});
  document.title=(main.querySelector('h1')?.textContent||'Ornek')+' · Ornek';
}
const go=h=>{if(location.hash===h)route();else location.hash=h};

// ---------- events ----------
document.addEventListener('click',async e=>{const a=e.target.closest('[data-act]');if(!a)return;const act=a.dataset.act,v=a.dataset.v;
  if(act==='logout'){await B.logout();go('#/')}
  else if(act==='reveal'){S.px.res[S.px.i]=false;S.px.state='shown';route()}
  else if(act==='nextq'){if(S.px.i<4){S.px.i++;S.px.state='ask';route()}else{await finishPractice();route()}}
  else if(act==='again'){e.preventDefault();S.px=null;route()}
  else if(act==='tab'){S.cache.tab=v;route()}
  else if(act==='course'){S.cache.course=v;route()}
  else if(act==='copyCode'){try{await navigator.clipboard.writeText(v);a.textContent=t('copied')}catch(err){}}
  else if(act==='delA'){if(a.dataset.sure){await B.delAssignment(S.cache.cls.c.id,v);route()}else{a.dataset.sure=1;a.textContent=t('confirmDel')}}
  else if(act==='rmS'){if(a.dataset.sure){await B.removeMember(S.cache.cls.c.id,v);route()}else{a.dataset.sure=1;a.textContent=t('confirmDel')}}
  else if(act==='delClass'){if(a.dataset.sure){await B.deleteClass(v);go('#/dashboard')}else{a.dataset.sure=1;a.textContent=t('confirmDel')}}
});
document.addEventListener('submit',async e=>{const f=e.target;e.preventDefault();const fd=new FormData(f),err=f.querySelector('#err'),btn=f.querySelector('button:not([type=button])');const fail=x=>{if(err)err.textContent=x;if(btn)btn.disabled=false};
  if(btn)btn.disabled=true;
  try{
    if(f.id==='qf'){const p=S.px,q=p.qs[p.i],r=grade(q);if(r===null){if(btn)btn.disabled=false;f.querySelector('input')?.focus();return}p.res[p.i]=r;p.state='checked';route();return}
    if(f.id==='fReg'){await B.register({name:fd.get('name').trim(),email:fd.get('email'),pass:fd.get('pass'),role:fd.get('role')});return}
    if(f.id==='fLog'){await B.login(fd.get('email'),fd.get('pass'));return}
    if(f.id==='fReset'){await B.reset(fd.get('email'));fail(t('resetSent'));return}
    if(f.id==='fClass'){if(S.user.role!=='teacher')return fail(t('teacherOnly'));const id=await B.createClass(fd.get('name').trim());go('#/class/'+id);return}
    if(f.id==='fJoin'){const c=await B.findByCode(fd.get('code'));if(!c)return fail(t('badCode'));await B.join(c.id);S.user=await B.me();go('#/class/'+c.id);return}
    if(f.id==='fAssign'){const sk=fd.getAll('sk');if(!sk.length)return fail(t('needSkills'));await B.addAssignment(S.cache.cls.c.id,{title:fd.get('title').trim(),skills:sk,due:fd.get('due')||''});route();return}
  }catch(x){console.error(x);fail(f.id==='fReg'||f.id==='fLog'||f.id==='fReset'?authErr(x):t('errGeneric'))}
});
document.querySelectorAll('[data-lang]').forEach(b=>b.addEventListener('click',()=>{lang=b.dataset.lang;ls.set('ornek-lang',lang);route()}));
addEventListener('hashchange',()=>{const h=location.hash;if(h.startsWith('#/practice/')&&S.px&&S.px.state==='done')S.px.state='new';route()});

// ---------- boot ----------
(async()=>{B=await makeBackend();let first=true;
  B.init(async u=>{const was=S.user;S.user=u;await loadProgress().catch(()=>{});if(u&&!was)await mergeAnon().catch(()=>{});
    if(u&&/^#\/(login|register)/.test(location.hash))location.hash='#/dashboard';else if(!u&&was)location.hash='#/';else route();first=false});
})();
