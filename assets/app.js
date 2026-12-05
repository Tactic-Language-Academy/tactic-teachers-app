(()=>{
'use strict';
const app=document.getElementById('app');
const CONFIG={bridge:'https://script.google.com/macros/s/AKfycbzCXBut4sZwIeFaQGA3AzD435ufIdqZwxq2AZEDKrE4Oxy_EtoIRR1nlhiF2Aqe_Fd2tA/exec?teachersappbridge=1',checkInterval:60000};
const ENDPOINTS={
lesson:'https://script.google.com/macros/s/AKfycbw5Y4Fw_mhqMur3fDc7CKJmguginmatuxLvIVvvdjJ0hEXzlnagjkoT3Bao6dy8vHq0Mg/exec?teacherslessonplans=true',
schedule:'https://script.google.com/macros/s/AKfycbyz5UStKrONH6amXlK7E3UP39rCal-tJSelg1jpxtHzmKrMjIpXfCHtwYQ4MooG-sHl/exec?teacherstermschedule=true',
student:'https://script.google.com/macros/s/AKfycbyz5UStKrONH6amXlK7E3UP39rCal-tJSelg1jpxtHzmKrMjIpXfCHtwYQ4MooG-sHl/exec?studentsattendancebyteachers=true',
teacher:'https://script.google.com/macros/s/AKfycbyz5UStKrONH6amXlK7E3UP39rCal-tJSelg1jpxtHzmKrMjIpXfCHtwYQ4MooG-sHl/exec?teachertrack=true',
scores:'https://script.google.com/macros/s/AKfycbyz5UStKrONH6amXlK7E3UP39rCal-tJSelg1jpxtHzmKrMjIpXfCHtwYQ4MooG-sHl/exec?studentsfinalscorebyteachers=true',
payslip:'https://script.google.com/macros/s/AKfycbyz5UStKrONH6amXlK7E3UP39rCal-tJSelg1jpxtHzmKrMjIpXfCHtwYQ4MooG-sHl/exec?payslipforteachers=true'};
const RULES='https://script.google.com/macros/s/AKfycbyB3BCTBJ8eK07GIft90jObrZf1rK2_39z0rMMc4T1gmUCYKndFL9083_F6oiZQu_8vww/exec?teachersrules=true';
const icons={home:'<path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/>',course:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 4v16M12 9h6M12 13h6"/>',sources:'<path d="M4 5c4-2 6-1 8 1 2-2 5-3 8-1v15c-4-2-6-1-8 1-2-2-5-3-8-1zM12 6v15"/>',reports:'<path d="M4 20V4h16"/><path d="M8 16v-5m5 5V7m5 9v-7"/>',profile:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 16-5 16 0"/>'};
const svg=k=>`<svg viewBox="0 0 24 24">${icons[k]}</svg>`;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
let session=null,mode='login',stage='form',tab='home',category='',archive=false,courseTerm='',reportTerm='',pending=null,slide=0,theme=localStorage.getItem('tta_theme')||'light',photo='',cover='',resources={books:[],audios:[],videos:[]},busy=false,error='';
try{const saved=sessionStorage.getItem('tta_session');if(saved)session=JSON.parse(saved)}catch{}
// A transferable MessagePort connects directly to the Apps Script sandbox frame.
let bridgeReady=false,bridgePort=null,queue=[],seq=0,waiting=new Map();
const bridge=document.createElement('iframe');
bridge.hidden=true;bridge.setAttribute('aria-hidden','true');bridge.src=CONFIG.bridge;
window.addEventListener('message',e=>{
 if(!e.data||e.data.type!=='TACTIC_BRIDGE_READY'||!e.ports||!e.ports[0])return;
 if(e.origin!=='https://script.googleusercontent.com')return;
 if(bridgePort)bridgePort.close();
 bridgePort=e.ports[0];bridgeReady=true;
 bridgePort.onmessage=event=>{
  const d=event.data;if(!d||d.type!=='TACTIC_RESPONSE')return;
  const w=waiting.get(d.id);if(!w)return;
  waiting.delete(d.id);clearTimeout(w.timer);
  d.ok?w.resolve(d.result):w.reject(Error(d.error||'Request failed'));
 };
 bridgePort.start();queue.splice(0).forEach(send=>send());
});
document.body.appendChild(bridge);
function api(action,payload){return new Promise((resolve,reject)=>{
 const id=++seq,timer=setTimeout(()=>{waiting.delete(id);reject(Error('Connection timed out. Please try again.'))},30000);
 waiting.set(id,{resolve,reject,timer});
 const send=()=>bridgePort.postMessage({type:'TACTIC_REQUEST',id,action,payload});
 if(bridgeReady)send();else queue.push(send);
})}
fetch('./assets/resources.json').then(r=>r.json()).then(j=>{resources=j;render()}).catch(()=>{});
function setSession(s){session=s;courseTerm=s.terms.courseCurrent;reportTerm=s.terms.reportsCurrent;sessionStorage.setItem('tta_session',JSON.stringify(s));render()}
function clearSession(){session=null;sessionStorage.removeItem('tta_session');tab='home';category='';stage='form';render()}
function fail(e){error=e.message||String(e);render()}
function showDialog(title,message){
 let layer=document.getElementById('ttaDialog');
 if(!layer){layer=document.createElement('div');layer.id='ttaDialog';document.body.appendChild(layer)}
 layer.className='dialog-overlay';
 layer.innerHTML='<section class="dialog-panel" role="alertdialog" aria-modal="true" aria-labelledby="dialogTitle"><div class="dialog-icon">!</div><h2 id="dialogTitle">'+esc(title)+'</h2><p>'+esc(message)+'</p><button class="primary" id="dialogClose">OK</button></section>';
 const close=()=>{layer.remove();};layer.querySelector('#dialogClose').onclick=close;
 layer.querySelector('#dialogClose').focus();
}
function spinner(label){return busy?`<span class="loading">${esc(label||'Please wait...')}</span>`:''}
function auth(){
return `<div class="auth"><div class="auth-brand"><img src="assets/logo.png" alt="TACTIC"><h1>Tactic Language Academy</h1><p>Teacher Portal</p></div><div class="auth-card"><div class="switch"><button data-auth="login" class="${mode==='login'?'selected':''}">Log In</button><button data-auth="signup" class="${mode==='signup'?'selected':''}">Sign Up</button></div><h2 class="form-title">${mode==='login'?'Welcome back':'Teacher registration'}</h2><p class="form-sub">${mode==='login'?'Enter your registered account details.':'Create your teacher account.'}</p>${error?`<div class="error" role="alert">${esc(error)}</div>`:''}${stage==='code'?`<form id="codeForm"><p class="form-sub">A verification code has been sent to ${esc(pending?.email)}.</p><label class="field">Email verification code<input name="code" inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" required autocomplete="one-time-code"></label><button class="primary" ${busy?'disabled':''}>${busy?'Please wait...':mode==='login'?'Verify & Log In':'Verify & Sign Up'}</button><button type="button" class="outline" id="backAuth">Back</button></form>`:`<form id="authForm">${mode==='signup'?`<label class="field">Persian full name<input name="fullName" required autocomplete="name"></label><label class="field">English full name<input name="englishName" required></label>`:''}<label class="field">Email address<input name="email" type="email" required autocomplete="email"></label>${mode==='login'?`<label class="field">Teacher ID<input name="teacherId" type="text" inputmode="numeric" pattern="[0-9]{5}" minlength="5" maxlength="5" required placeholder="Teacher ID"></label>`:''}${mode==='signup'?`<label class="field">National ID<input name="nationalId" inputmode="numeric" pattern="[0-9]{10}" maxlength="10" required></label><label class="field">Date of birth<input name="birthDate" type="date" required></label><label class="field">Phone<input name="phone" type="tel" required></label><label class="field">IBAN (Shaba)<input name="shaba" required></label><label class="field">Identity document<input type="file" name="idFile" accept=".pdf,image/jpeg,image/png,image/webp" required></label><label class="field">Education document<input type="file" name="eduFile" accept=".pdf,image/jpeg,image/png,image/webp" required></label><label class="field">Language document<input type="file" name="langFile" accept=".pdf,image/jpeg,image/png,image/webp" required></label><label class="agree"><input type="checkbox" required> I have read and agree to the institute's rules.</label><a class="rules" href="${RULES}" target="_blank" rel="noopener noreferrer">Institute rules ↗</a>`:''}<button class="primary" ${busy?'disabled':''}>${busy?'Please wait...':'Continue'}</button></form>`}</div></div>`;
}
function termBar(kind){const t=kind==='course'?courseTerm:reportTerm;const opts=kind==='course'?session.terms.course:session.terms.reports;return `<div class="termbar"><span class="termcurrent"><span class="statusdot"></span> ${t===opts[0]?'Current':'Selected'} term <b>${esc(t)}</b></span><button class="archivebtn" data-archive="1">${archive?'Close':'Previous terms'} ⌄</button></div>${archive?`<label class="field">Select term<select id="termSelect">${opts.map(x=>`<option value="${esc(x)}" ${x===t?'selected':''}>Term ${esc(x)}</option>`).join('')}</select></label>`:''}`}
const modules={lesson:['📚','Lesson Plan','Teaching content and Movie Studio'],schedule:['🗓️','Schedule','Your term timetable'],student:['👥',"Students' Attendance",'Record student attendance'],teacher:['🕒',"Teachers' Attendance",'Record your attendance'],scores:['📝','Final Scores','Submit final assessments'],payslip:['💳','Payslip','Payments and attendance details']};
function moduleItem(k,kind){const m=modules[k];return `<button class="item" data-module="${k}" data-kind="${kind}"><span class="sym">${m[0]}</span><span class="txt"><strong>${m[1]}</strong><small>${m[2]}</small></span><span class="arrow">›</span></button>`}
function body(){
if(category)return `<button class="back" data-back="1">‹ Sources</button><h2 class="section">${({books:'Books',audios:'Audios',videos:'Videos'})[category]}</h2>${resources[category].map(r=>`<a class="reslink" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer"><span>${esc(r.title)}</span><b>↗</b></a>`).join('')}`;
if(tab==='home')return `<div class="home-slides"><div class="slides" aria-label="TACTIC slides">${[1,2,3].map((n,i)=>`<div class="slidepanel ${slide===i?'show':''}"><div class="slideblur" style="background-image:url('assets/Slide${n}.png')"></div><img src="assets/Slide${n}.png" alt="TACTIC slide ${n}" loading="${i===0?'eager':'lazy'}"></div>`).join('')}</div><div class="slide-dots">${[0,1,2].map(i=>`<button data-slide="${i}" class="${i===slide?'active':''}" aria-label="Slide ${i+1}"></button>`).join('')}</div></div><div class="home-shortcut">${moduleItem('student','reports')}</div>`;
if(tab==='course')return `<div class="card">${termBar('course')}</div>${moduleItem('lesson','course')}${moduleItem('schedule','course')}`;
if(tab==='reports')return `<div class="card">${termBar('reports')}</div>${['student','teacher','scores','payslip'].map(k=>moduleItem(k,'reports')).join('')}`;
if(tab==='sources')return `<div class="source-stack">${[['books','📚','Books','Course books and PDFs'],['audios','🎧','Audios','Listening materials'],['videos','▶','Videos','Video collections']].map(([k,i,t,d])=>`<button class="resource" data-cat="${k}"><span class="sym">${i}</span><span><strong>${t}</strong><small>${d}</small></span><span class="arrow">›</span></button>`).join('')}</div>`;
const p=session.profile;
return `<div class="profile-cover" ${cover?`style="background-image:url('${cover}')"`:''}><label class="cover-edit">Edit cover<input type="file" id="coverInput" accept="image/*" hidden></label></div><div class="profile-identity"><label class="photo-edit">${photo?`<img src="${photo}" alt="Profile photo">`:`<span>${esc((p.englishName||p.fullName||p.email).charAt(0).toUpperCase())}</span>`}<span class="camera">✎</span><input type="file" id="photoInput" accept="image/*" hidden></label><h2>${esc(p.englishName||p.fullName)}</h2><p>${esc(p.fullName)}</p><p>Teacher ID · ${esc(p.teacherId)}</p></div><div class="card profilecard">${[['Email',p.email],['Phone',p.phone],['IBAN',p.shaba],['Date of birth',p.birthDate]].map(([k,v])=>`<div class="profileline"><span>${k}</span><b>${esc(v||'—')}</b></div>`).join('')}</div><h2 class="section">My activity</h2><div class="metrics"><div class="metric"><span>Attendance submissions</span><b>—</b><small>Current term</small></div><div class="metric"><span>On-time submissions</span><b>—</b><small>Current term</small></div></div><h2 class="section">Account</h2><div class="feature-list"><a class="feature" href="${RULES}" target="_blank" rel="noopener noreferrer">📋 <span>Institute rules</span> ›</a><button class="feature" data-theme="1">◐ <span>${theme==='dark'?'Light':'Dark'} theme</span> ›</button><a class="feature" href="https://api.whatsapp.com/send/?phone=%2B982165528418" target="_blank" rel="noopener noreferrer">💬 <span>Contact the institute</span> ›</a></div><button class="outline" id="logout">Log Out</button>`;
}
function render(){
document.documentElement.dataset.theme=theme;
if(!session){app.innerHTML=auth();bindAuth();return}
app.innerHTML=`<div class="app"><header class="top"><div class="topbar"><img class="brand-logo" src="assets/logo.png" alt="TACTIC"><div class="brandtitles"><div class="brand-name">Tactic Language Academy</div><div class="brand-sub">Teacher Portal</div></div><span class="topavatar">${esc((session.profile.englishName||session.profile.fullName||'T').charAt(0))}</span></div><h1>${({home:'Home',course:'Course',sources:'Sources',reports:'Reports',profile:'Profile'})[tab]}</h1></header><main class="body ${tab==='home'?'home-body':''}">${body()}</main><nav class="tabs">${[['home','Home'],['course','Course'],['sources','Sources'],['reports','Reports'],['profile','Profile']].map(([k,t])=>`<button data-tab="${k}" class="${tab===k?'active':''}">${svg(k)}<span>${t}</span></button>`).join('')}</nav></div>`;
document.querySelectorAll('[data-tab]').forEach(x=>x.onclick=()=>{tab=x.dataset.tab;category='';archive=false;render()});
document.querySelectorAll('[data-cat]').forEach(x=>x.onclick=()=>{category=x.dataset.cat;render()});
document.querySelectorAll('[data-back]').forEach(x=>x.onclick=()=>{category='';render()});
document.querySelectorAll('[data-archive]').forEach(x=>x.onclick=()=>{archive=!archive;render()});
const select=document.getElementById('termSelect');if(select)select.onchange=()=>{if(tab==='course')courseTerm=select.value;else reportTerm=select.value;render()};
document.querySelectorAll('[data-slide]').forEach(x=>x.onclick=()=>{slide=Number(x.dataset.slide);render()});
document.querySelectorAll('[data-module]').forEach(x=>x.onclick=async()=>{const key=x.dataset.module,kind=x.dataset.kind;const t=kind==='course'?courseTerm:reportTerm;const w=window.open('about:blank','_blank');try{const s=await api('check',{token:session.token});session.profile=s.profile;session.terms=s.terms;if(!s.terms.courseCurrent)throw Error('Your account is no longer active');const allowed=kind==='course'?s.terms.course:s.terms.reports;if(!allowed.includes(t))throw Error('Term is not available');w.location.replace(ENDPOINTS[key]+'&tid='+encodeURIComponent(session.profile.teacherId)+'&term='+encodeURIComponent(t))}catch(e){if(w)w.close();clearSession();showDialog('Access unavailable',e.message)}});
const themeBtn=document.querySelector('[data-theme]');if(themeBtn)themeBtn.onclick=()=>{theme=theme==='dark'?'light':'dark';localStorage.setItem('tta_theme',theme);render()};
for(const [id,set] of [['photoInput','photo'],['coverInput','cover']]){const x=document.getElementById(id);if(x)x.onchange=e=>{const f=e.target.files[0];if(!f||!f.type.startsWith('image/')||f.size>5*1024*1024)return;const reader=new FileReader();reader.onload=()=>{if(set==='photo')photo=reader.result;else cover=reader.result;render()};reader.readAsDataURL(f)}}
const out=document.getElementById('logout');if(out)out.onclick=async()=>{const token=session.token;clearSession();try{await api('logout',{token})}catch{}};
}
async function encodeFiles(form){const files=[];for(const field of ['idFile','eduFile','langFile']){const f=form.querySelector(`[name="${field}"]`).files[0];if(!f)throw Error('Please attach all documents');if(f.size>8*1024*1024)throw Error('Each document must be smaller than 8 MB');const data=await new Promise((res,rej)=>{const reader=new FileReader();reader.onload=()=>res(reader.result.split(',')[1]);reader.onerror=rej;reader.readAsDataURL(f)});files.push({field,name:f.name,mime:f.type,data})}return files}
function bindAuth(){
document.querySelectorAll('[data-auth]').forEach(x=>x.onclick=()=>{mode=x.dataset.auth;stage='form';error='';render()});
const back=document.getElementById('backAuth');if(back)back.onclick=()=>{stage='form';error='';render()};
const form=document.getElementById('authForm');
if(form)form.onsubmit=async e=>{e.preventDefault();if(busy)return;const d=Object.fromEntries(new FormData(form).entries());if(mode==='login'&&!/^\d{5}$/.test(d.teacherId)){showDialog('Invalid Teacher ID','Teacher ID must be exactly five digits.');return}if(mode==='signup'){if(!/^\d{10}$/.test(d.nationalId)){showDialog('Invalid National ID','National ID must be exactly ten digits.');return}d.teacherId=d.nationalId.slice(-5)}
try{busy=true;error='';const p={...d,purpose:mode};if(mode==='signup')p.files=await encodeFiles(form);delete p.idFile;delete p.eduFile;delete p.langFile;pending=p;await api('requestCode',{teacherId:mode==='login'?p.teacherId:undefined,nationalId:mode==='signup'?p.nationalId:undefined,email:p.email,purpose:mode});stage='code';busy=false;render()}catch(err){busy=false;render();showDialog('Unable to continue',err.message||String(err))}};
const codeForm=document.getElementById('codeForm');
if(codeForm)codeForm.onsubmit=async e=>{e.preventDefault();if(busy)return;const code=new FormData(codeForm).get('code');try{busy=true;error='';const result=await api(mode==='login'?'login':'signup',{...pending,code});busy=false;pending=null;if(mode==='signup'){stage='form';mode='login';render();showDialog('Registration submitted','Your email has been verified. Your application is pending institute approval. You can log in once approved and active in the current term.')}else setSession(result)}catch(err){busy=false;render();showDialog('Unable to continue',err.message||String(err))}};
}
render();
if(session)api('check',{token:session.token}).then(s=>{session.profile=s.profile;session.terms=s.terms;courseTerm=s.terms.courseCurrent;reportTerm=s.terms.reportsCurrent;render()}).catch(clearSession);
setInterval(()=>{if(!session)return;api('check',{token:session.token}).then(s=>{session.profile=s.profile;session.terms=s.terms;if(!s.terms.course.includes(courseTerm))courseTerm=s.terms.courseCurrent;if(!s.terms.reports.includes(reportTerm))reportTerm=s.terms.reportsCurrent;if(tab==='profile')render()}).catch(clearSession)},CONFIG.checkInterval);
setInterval(()=>{if(session&&tab==='home'){slide=(slide+1)%3;render()}},5000);
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
