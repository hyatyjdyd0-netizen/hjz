/* «احجز» — صفحة الإدارة الخاصة بفهد.
   لا يُحمَّل هذا الملف إلا بعد تحقق الخادم أن الحساب مشرف، وكل إجراء يمر بدوال Supabase
   التي تتحقق خادمياً من جدول admins. لا مفاتيح سرية هنا ولا بيانات إدارية قبل فتح الصفحة. */
(function(){
"use strict";
if(window.HJZ_ADMIN_LOADED)return;
window.HJZ_ADMIN_LOADED=true;
var SB=null,entry=null,view=null,msgEl=null,loaded=false,loading=false,overview=null,claims=[],owners=[],v2=null,requests=[],reviews=[],audit=[],diamond=null,diamondErr=false,joins=[],joinsErr=false,trustAdmin=null,trustErr=false;
var diamondState={};
var placeState={q:'',city:'all',cat:'all',missing:'all',sort:'missing',shown:40};
var claimState={q:'',status:'all'},ownerState={q:''},requestState={q:'',status:'all'},availState={q:'',status:'all'};
var editorPlace='',editorDirty=false,sessionTimer=null,restoreSectionDone=false;
function adminOpenSaved(){try{return localStorage.getItem('hjz-admin-open')==='1';}catch(e){return false;}}
function saveAdminOpen(on){try{if(on)localStorage.setItem('hjz-admin-open','1');else localStorage.removeItem('hjz-admin-open');}catch(e){}}
function saveAdminSection(id){if(id){try{localStorage.setItem('hjz-admin-section',id);}catch(e){}if(window.HJZ_NAV_SAVE)window.HJZ_NAV_SAVE({view:'admin',section:id});}}
function savedAdminSection(){try{return localStorage.getItem('hjz-admin-section')||'';}catch(e){return '';}}
function restoreAdminSection(){
 if(restoreSectionDone||!view||!view.classList.contains('on'))return;
 var id=savedAdminSection();if(!id)return;
 var t=document.getElementById(id);if(!t)return;
 restoreSectionDone=true;
 setTimeout(function(){t.scrollIntoView({behavior:'auto',block:'start'});},60);
}
function esc(x){return String(x==null?'':x).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function arNum(n){return String(n==null?'—':n).replace(/\d/g,function(d){return '٠١٢٣٤٥٦٧٨٩'[d];});}
function money(n){return n==null||n===''?'—':arNum(Number(n).toLocaleString('en-US'))+' ر.س';}
function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function places(){return (typeof PLACES!=='undefined'&&Array.isArray(PLACES))?PLACES:[];}
function cityOfPlace(p){try{return cityOf(p);}catch(e){return p.city||(((p.area||'')+(p.address||'')).indexOf('حرمة')>-1?'hurmah':'majmaah');}}
function districtOfPlace(p){try{return districtOf(p);}catch(e){return (p.area||'').split(' – ')[0].replace(/^حي /,'');}}
function hasCoords(p){return typeof p.lat==='number'&&typeof p.lng==='number';}
function hasMedia(p){return !!(p.media&&p.media.length);}
function catName(c){return {field:'ملاعب',rest:'استراحات ومزارع',chalet:'شاليهات ومنتجعات',camp:'مخيمات وقاعات'}[c]||c||'—';}
function cityName(c){return {riyadh:'الرياض',majmaah:'المجمعة',hurmah:'حرمة'}[c]||c;}
function ensureClient(cb){
 if(SB)return cb(SB);
 if(window.HJZ_SUPABASE){SB=window.HJZ_SUPABASE;return cb(SB);}
 if(window.HJZ_SB_ENSURE)return window.HJZ_SB_ENSURE(function(sb){SB=sb;cb(sb);});
 cb(null);
}
function rpc(name,args){
 return new Promise(function(resolve){
  ensureClient(function(sb){
   if(!sb)return resolve({data:null,error:new Error('no_client')});
   var done=false,timer=setTimeout(function(){if(!done){done=true;resolve({data:null,error:new Error('timeout')});}},20000);
   try{
    sb.rpc(name,args||{}).then(function(r){if(!done){done=true;clearTimeout(timer);resolve(r||{data:null,error:new Error('empty')});}},
     function(e){if(!done){done=true;clearTimeout(timer);resolve({data:null,error:e});}});
   }catch(e){if(!done){done=true;clearTimeout(timer);resolve({data:null,error:e});}}
  });
 });
}
function msg(t,err){
 if(!msgEl)return;
 msgEl.textContent=t||'';
 msgEl.className='adm-msg'+(err?' err':'');
 if(t)msgEl.scrollIntoView({block:'nearest',behavior:'smooth'});
}
function busy(btn,on,label){
 if(!btn)return;
 if(on){
  if(btn.dataset.busy==='1')return;
  btn.dataset.busy='1';btn.dataset.old=btn.innerHTML;btn.disabled=true;btn.setAttribute('aria-busy','true');
  btn.innerHTML='<span class="adm-spin" aria-hidden="true"></span>'+esc(label||'جارٍ التنفيذ…');
 }else{
  if(btn.dataset.old)btn.innerHTML=btn.dataset.old;
  delete btn.dataset.busy;delete btn.dataset.old;btn.disabled=false;btn.removeAttribute('aria-busy');
 }
}
function confirmBtn(btn,label,fn){
 if(!btn||btn.dataset.busy==='1')return;
 if(btn.dataset.armed!=='1'){
  btn.dataset.armed='1';btn.dataset.oldText=btn.textContent;
  btn.textContent='تأكيد: '+label+'؟ اضغط مرة ثانية';
  btn.classList.add('adm-armed');
  setTimeout(function(){
   if(btn.isConnected&&btn.dataset.armed==='1'){
    delete btn.dataset.armed;btn.textContent=btn.dataset.oldText||label;btn.classList.remove('adm-armed');
   }
  },4500);
  return;
 }
 delete btn.dataset.armed;btn.classList.remove('adm-armed');
 fn();
}
function injectCss(){
 if(document.getElementById('hjz-admin-css'))return;
 var st=document.createElement('style');st.id='hjz-admin-css';
 st.textContent=[
 '.adm-entry{margin-top:16px;padding:12px 16px;border-radius:18px;border:1px solid rgba(201,168,106,.65);background:linear-gradient(150deg,rgba(201,168,106,.20),rgba(201,168,106,.05));box-shadow:0 6px 22px rgba(201,168,106,.18);display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}',
 '.adm-gold-badge{display:inline-block;vertical-align:2px;margin-inline-start:8px;padding:2px 11px;border-radius:99px;font-size:12px;font-weight:800;color:#5c4718;background:linear-gradient(135deg,#e8d5a3,#c9a86a);border:1px solid rgba(160,128,64,.55)}',
 '.adm-entry .btn.primary{background:linear-gradient(150deg,#c9a86a,#a9853f);color:#fff8ea;box-shadow:0 8px 22px rgba(169,133,63,.35)}',
 '.adm-gold-panel{border:1px solid rgba(201,168,106,.55)!important;box-shadow:0 8px 26px rgba(201,168,106,.16)}',
 '.adm-entry h3{margin:0;font-size:17px}.adm-entry .btn{flex:none;min-width:0;padding:10px 18px}',
 '.adm-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:22px 0 14px}',
 '.adm-head h2{font-size:28px;margin:0}.adm-head p{color:var(--muted);line-height:1.75;margin:4px 0 0;max-width:760px}',
 '.adm-actions{display:flex;gap:8px;flex-wrap:wrap}.adm-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:12px 0}',
 '.adm-card{border:1px solid var(--glass-line);border-radius:18px;padding:15px;background:color-mix(in srgb,var(--bg) 18%,#ffffff)}',
 'html[data-theme="dark"] .adm-card{background:color-mix(in srgb,var(--bg) 82%,#ffffff)}',
 '.adm-card b{display:block;font-size:25px;line-height:1.25;color:var(--teal)}.adm-card span{color:var(--muted);font-size:13px}',
 '.adm-section{margin-top:16px;padding:18px;border-radius:22px}.adm-section h3{margin:0 0 5px;font-size:20px}.adm-section .sub{line-height:1.75}',
 '.adm-progress{margin:11px 0}.adm-progress-top{display:flex;justify-content:space-between;gap:10px;font-size:14px;margin-bottom:6px}.adm-progress-top span{color:var(--muted)}',
 '.adm-bar{height:9px;border-radius:99px;background:var(--ind-bg);overflow:hidden}.adm-bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,var(--teal),var(--sand));transition:width .35s ease}',
 '.adm-tools{display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:9px;margin:13px 0}.adm-tools input,.adm-tools select,.adm-field input,.adm-field select,.adm-field textarea{width:100%;min-height:46px;padding:10px 12px;border-radius:13px;border:1px solid var(--glass-line);background:rgba(255,255,255,.65);color:var(--ink);font-family:inherit;font-size:15px}',
 'html[data-theme="dark"] .adm-tools input,html[data-theme="dark"] .adm-tools select,html[data-theme="dark"] .adm-field input,html[data-theme="dark"] .adm-field select,html[data-theme="dark"] .adm-field textarea{background:rgba(16,26,23,.55)}',
 '.adm-row{border:1px solid var(--glass-line);border-radius:16px;padding:13px;margin:9px 0;background:rgba(255,255,255,.34)}',
 'html[data-theme="dark"] .adm-row{background:rgba(16,26,23,.28)}.adm-row-top{display:flex;justify-content:space-between;gap:10px;align-items:flex-start;flex-wrap:wrap}',
 '.adm-meta{color:var(--muted);font-size:13.5px;line-height:1.75}.adm-badges{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}',
 '.adm-badge{font-size:12px;font-weight:800;border-radius:99px;padding:3px 9px;background:var(--ind-bg);color:var(--teal)}.adm-badge.miss{background:rgba(179,84,74,.13);color:#b3544a}.adm-badge.ok{background:rgba(47,111,102,.16)}',
 '.adm-btns{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}.adm-btns .btn{min-height:42px;padding:9px 14px}.adm-armed{outline:2px solid #b3544a!important;color:#b3544a!important}',
 '.adm-alert{border:1px solid rgba(191,160,111,.45);background:rgba(191,160,111,.13);border-radius:16px;padding:13px 15px;line-height:1.8;margin:10px 0}',
 '.adm-alert.err{border-color:rgba(179,84,74,.45);background:rgba(179,84,74,.10)}.adm-msg{min-height:24px;font-weight:800;color:var(--teal);line-height:1.75}.adm-msg.err{color:#b3544a}',
 '.adm-spin{display:inline-block;width:16px;height:16px;border-radius:50%;border:2.5px solid currentColor;border-top-color:transparent;animation:admSpin .7s linear infinite;vertical-align:-3px;margin-inline-end:7px}@keyframes admSpin{to{transform:rotate(360deg)}}',
 '.adm-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:11px}.adm-field label{display:block;font-size:13.5px;font-weight:800;color:var(--muted);margin-bottom:5px}.adm-field textarea{min-height:82px;resize:vertical}',
 '.adm-commission{border:1px solid rgba(47,111,102,.35);background:linear-gradient(150deg,var(--ind-bg),transparent);border-radius:18px;padding:16px;margin:12px 0}',
 '.adm-commission .big{font-size:31px;font-weight:900;color:var(--teal);line-height:1.3}.adm-table{width:100%;border-collapse:collapse;font-size:14px}.adm-table th,.adm-table td{padding:9px 7px;border-bottom:1px solid var(--glass-line);text-align:start;vertical-align:top}.adm-table th{color:var(--muted)}',
 '.adm-scroll{overflow-x:auto}.adm-empty{color:var(--muted);line-height:1.8;padding:12px 0}.adm-priority{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px;margin:12px 0}',
 '.adm-priority div{border:1px solid var(--glass-line);border-radius:16px;padding:13px}.adm-priority b{display:block;margin-bottom:3px}.adm-priority span{color:var(--muted);font-size:13.5px;line-height:1.7}',
 '@media(max-width:560px){.adm-section{padding:15px}.adm-head h2{font-size:24px}.adm-grid{grid-template-columns:1fr 1fr}.adm-card{padding:12px}.adm-card b{font-size:21px}}',
 '.adm-nav{position:sticky;top:8px;z-index:30;display:flex;gap:7px;overflow-x:auto;padding:9px;border-radius:18px;margin:12px 0;scrollbar-width:none;background:color-mix(in srgb,var(--bg) 82%,#ffffff);border:1px solid var(--glass-line);box-shadow:0 8px 26px rgba(30,55,48,.10)}',
 'html[data-theme="dark"] .adm-nav{background:color-mix(in srgb,var(--bg) 86%,#ffffff)}',
 '.adm-nav::-webkit-scrollbar{display:none}.adm-nav button{flex:none;min-height:42px;padding:8px 16px;border-radius:999px;border:1px solid var(--glass-line);background:var(--glass-bg-strong);color:var(--ink);font-family:inherit;font-weight:800;font-size:13.5px;cursor:pointer}',
 '.adm-nav button:active{transform:scale(.96)}.adm-nav button b{color:var(--teal)}',
 '.adm-health{display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin:14px 0;padding:16px;border-radius:20px;border:1px solid rgba(201,168,106,.5);background:linear-gradient(150deg,rgba(201,168,106,.16),transparent)}',
 '.adm-health .score{font-size:42px;font-weight:900;color:var(--teal-deep);line-height:1}.adm-health .grow{flex:1;min-width:200px}',
 '.adm-section{scroll-margin-top:84px;box-shadow:0 5px 22px rgba(30,55,48,.05)}.adm-card{transition:transform .2s ease}.adm-card:hover{transform:translateY(-2px)}',
 '.adm-diamond{border:1px solid rgba(201,168,106,.65)!important;background:linear-gradient(150deg,rgba(201,168,106,.14),rgba(191,219,254,.10),transparent)}',
 '.adm-time{font-variant-numeric:tabular-nums;white-space:nowrap}.adm-timeline{border-inline-start:3px solid rgba(201,168,106,.55);padding-inline-start:14px}',
 '.adm-event{position:relative;margin:10px 0}.adm-event:before{content:"◆";position:absolute;inset-inline-start:-23px;top:12px;color:#c9a86a;font-size:12px}',
 'html.reduce-motion .adm-card{transition:none}',
 'html.reduce-motion .adm-bar i{transition:none}@media(prefers-reduced-motion:reduce){.adm-bar i{transition:none}.adm-spin{animation-duration:1.4s}}'
 ].join('');
 document.head.appendChild(st);
}
function localStats(){
 var ps=places(),cats={},cities={},districts={};
 ps.forEach(function(p){
  cats[p.cat]=(cats[p.cat]||0)+1;
  var c=cityOfPlace(p);cities[c]=(cities[c]||0)+1;
  var d=districtOfPlace(p);if(d)districts[d]=(districts[d]||0)+1;
 });
 return {
  total:ps.length,cats:cats,cities:cities,districtCount:Object.keys(districts).length,
  priced:ps.filter(function(p){return !!p.price;}).length,
  phones:ps.filter(function(p){return !!p.phone;}).length,
  mediaPlaces:ps.filter(hasMedia).length,
  mediaItems:ps.reduce(function(a,p){return a+(p.media?p.media.length:0);},0),
  coords:ps.filter(hasCoords).length,
  riyadh:ps.filter(function(p){return cityOfPlace(p)==='riyadh';}).length,
  riyadhCoords:ps.filter(function(p){return cityOfPlace(p)==='riyadh'&&hasCoords(p);}).length
 };
}
function pct(n,d){return d?Math.round(n*100/d):0;}
function progress(label,n,d,note){
 var p=pct(n,d);
 return '<div class="adm-progress"><div class="adm-progress-top"><b>'+esc(label)+'</b><span>'+arNum(n)+' من '+arNum(d)+' · '+arNum(p)+'٪'+(note?' · '+esc(note):'')+'</span></div><div class="adm-bar" role="progressbar" aria-label="'+esc(label)+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+p+'"><i style="width:'+p+'%"></i></div></div>';
}
function stat(label,value,sub){
 return '<div class="adm-card"><b>'+esc(value)+'</b><span>'+esc(label)+(sub?'<br>'+esc(sub):'')+'</span></div>';
}
function skeleton(){
 view.innerHTML='<div class="adm-head"><div><h2>💎 الإدارة الماسية</h2><p>سجل تاريخي شامل بالثانية: الحسابات والأسماء والأرقام والحجوزات والطلبات والملاك والتقييمات والتعديلات والحظر والتدقيق.</p></div><div class="adm-actions"><button type="button" class="btn glass" id="admBack">رجوع لحسابي</button><button type="button" class="btn primary" id="admRefresh">تحديث البيانات</button><button type="button" class="btn glass" id="admLogout">تسجيل الخروج</button></div></div>'
 +'<p class="adm-msg" id="admMsg" role="status" aria-live="polite"></p><div id="admBody"><div class="adm-section glass"><p class="sub">جارٍ تحميل بيانات الإدارة من الخادم…</p></div></div>';
 msgEl=view.querySelector('#admMsg');
 view.querySelector('#admBack').addEventListener('click',closeAdmin);
 view.querySelector('#admRefresh').addEventListener('click',function(){loadAll(true,this);});
 var lo=view.querySelector('#admLogout');
 if(lo)lo.addEventListener('click',function(){
  saveAdminOpen(false);
  if(window.HJZ_AUTH&&typeof window.HJZ_AUTH.logout==='function')window.HJZ_AUTH.logout();
 });
}
function createEntryAndView(){
 injectCss();
 var account=document.getElementById('view-account');
 if(!account)return false;
 if(!entry){
  entry=document.createElement('div');entry.id='hjzAdminEntry';entry.className='adm-entry glass';
  entry.innerHTML='<h3>الإدارة الماسية<span class="adm-gold-badge">مشرف</span></h3><button type="button" class="btn primary" id="hjzAdminOpen">فتح الإدارة الماسية</button>';
  account.insertBefore(entry,account.firstChild);
  entry.querySelector('#hjzAdminOpen').addEventListener('click',function(){openAdmin(this);});
 }
 var panel=document.getElementById('authAccountPanel');
 if(panel&&!panel.querySelector('.adm-gold-badge')){panel.classList.add('adm-gold-panel');var h=panel.querySelector('h3');if(h){var bd=document.createElement('span');bd.className='adm-gold-badge';bd.textContent='مشرف';h.appendChild(bd);}}
 if(!view){
  view=document.createElement('section');view.className='view';view.id='view-admin';view.setAttribute('aria-label','صفحة الإدارة الخاصة');
  account.parentNode.insertBefore(view,account.nextSibling);
  skeleton();
 }
 return true;
}
function teardown(clearSaved){ if(clearSaved)saveAdminOpen(false);
 if(sessionTimer){clearInterval(sessionTimer);sessionTimer=null;}
 var wasOn=view&&view.classList.contains('on');
 if(entry)entry.remove();entry=null;
 if(view)view.remove();view=null;
 if(wasOn&&typeof showView==='function')showView('account');
 try{window.dispatchEvent(new CustomEvent('hjz-admin-teardown'));}catch(e){}
 overview=null;claims=[];owners=[];v2=null;requests=[];reviews=[];audit=[];diamond=null;joins=[];joinsErr=false;loaded=false;
 window.HJZ_ADMIN_LOADED=false;window.HJZ_ADMIN_UID=null;
}
function watchSession(){
 if(sessionTimer)clearInterval(sessionTimer);
 /* لا نطرد المشرف بسبب غياب لحظي للجلسة المحلية أو خطأ شبكة.
    نتحقق من Supabase ونجدّد عند الحاجة، ولا نفكك الإدارة إلا بخروج صريح أو رفض مؤكد. */
 sessionTimer=setInterval(function(){
  if(window.HJZ_EXPLICIT_SIGNOUT){teardown(true);return;}
  ensureClient(function(sb){
   if(!sb)return;
   sb.auth.getSession().then(function(r){
    var sess=r&&r.data&&r.data.session;
    if(sess&&sess.user){
     if(sess.user.id!==window.HJZ_ADMIN_UID)teardown(true);
     else if(sess.expires_at&&sess.expires_at*1000-Date.now()<5*60*1000)sb.auth.refreshSession().catch(function(){});
     return;
    }
    var local=null;try{local=JSON.parse(localStorage.getItem('hjz-session')||'null');}catch(e){}
    if(local&&local.real&&local.uid===window.HJZ_ADMIN_UID){
     sb.auth.refreshSession().then(function(rr){
      var code=String((rr&&rr.error&&(rr.error.code||rr.error.message))||'').toLowerCase();
      if(/invalid_grant|refresh_token_not_found|session_not_found|invalid refresh token/.test(code))teardown(true);
     }).catch(function(){});
    }
   }).catch(function(){});
  });
 },30000);
 document.addEventListener('visibilitychange',function(){
  if(document.hidden)return;
  ensureClient(function(sb){if(sb)sb.auth.refreshSession().catch(function(){});});
 });
}
function openAdmin(btn){
 busy(btn,true,'جارٍ التحقق…');
 rpc('hjz_is_admin').then(function(r){
  busy(btn,false);
  if(r.error){msg('تعذّر التحقق لحظياً بسبب الاتصال، جلستك محفوظة. جرّب فتح الإدارة مرة ثانية.',true);return;}
  if(r.data!==true){teardown(true);return;}
  saveAdminOpen(true);if(window.HJZ_NAV_SAVE)window.HJZ_NAV_SAVE({view:'admin',section:savedAdminSection()||''});
  if(!createEntryAndView())return;
  document.querySelectorAll('.view').forEach(function(v){v.classList.toggle('on',v===view);});
  document.querySelectorAll('#capsule button[data-view]').forEach(function(b){
   var on=b.dataset.view==='account';b.classList.toggle('on',on);b.setAttribute('aria-selected',on?'true':'false');
  });
  try{currentView='admin';}catch(e){}
  window.scrollTo(0,0);
  var h=view.querySelector('h2');if(h){h.tabIndex=-1;h.focus({preventScroll:true});}
  if(!loaded)loadAll(false);else restoreAdminSection();
 });
}
function closeAdmin(){
 saveAdminOpen(false);if(window.HJZ_NAV_SAVE)window.HJZ_NAV_SAVE({view:'account',section:''});
 if(typeof showView==='function')showView('account');
 else{
  document.querySelectorAll('.view').forEach(function(v){v.classList.toggle('on',v.id==='view-account');});
 }
}
function loadAll(force,btn){
 if(loading)return;
 if(loaded&&!force)return;
 loading=true;busy(btn,true,'جارٍ التحديث…');msg('جارٍ تحديث بيانات الإدارة…');
 var publicData=new Promise(function(resolve){
  ensureClient(function(sb){
   if(!sb)return resolve();
   Promise.all([
    sb.from('place_overrides').select('*'),
    sb.from('place_promos').select('place_name,featured,offer_label'),
    sb.from('availability').select('place_name,day,status').gte('day',iso(new Date()))
   ]).then(function(rows){
    if(rows[0]&&!rows[0].error&&rows[0].data){
     window.HJZ_OVERRIDES={};
     rows[0].data.forEach(function(o){window.HJZ_OVERRIDES[o.place_name]=o;});
    }
    if(rows[1]&&!rows[1].error&&rows[1].data){window.HJZ_PROMOS={};rows[1].data.forEach(function(x){window.HJZ_PROMOS[x.place_name]=x;});}
    if(rows[2]&&!rows[2].error&&rows[2].data){
     window.HJZ_PUBLIC_BOOKED={};
     rows[2].data.forEach(function(r){
      (window.HJZ_PUBLIC_BOOKED[r.place_name]=window.HJZ_PUBLIC_BOOKED[r.place_name]||{})[r.day]=r.status;
     });
    }
    resolve();
   }).catch(resolve);
  });
 });
 Promise.all([rpc('hjz_admin_overview'),rpc('hjz_admin_claims'),rpc('hjz_admin_owners'),rpc('hjz_admin_dashboard_v2'),publicData,rpc('hjz_admin_diamond',{p_limit:500})]).then(function(res){
  if(res[0].error){
   loading=false;busy(btn,false);
   msg('تعذّر تحميل بيانات الإدارة من الخادم. تأكد أنك مسجل دخولك بحساب المشرف ثم حدّث.',true);
   renderAll();
   return;
  }
  overview=res[0].data||{};claims=res[1].data||[];owners=res[2].data||[];
  v2=res[3].error?null:(res[3].data||{});diamond=res[5]&&!res[5].error?(res[5].data||null):null;diamondErr=!!(res[5]&&res[5].error);
  var joinsFetch=new Promise(function(resolve){ensureClient(function(sb){if(!sb)return resolve({error:true});sb.from('owner_join_confirmations').select('*').order('created_at',{ascending:false}).limit(200).then(resolve).catch(function(){resolve({error:true});});});});
  var extra=[v2?rpc('hjz_admin_booking_requests',{p_status:null,p_limit:100}):Promise.resolve({data:[]}),v2?rpc('hjz_admin_reviews',{p_limit:100}):Promise.resolve({data:[]}),v2?rpc('hjz_admin_audit',{p_limit:50}):Promise.resolve({data:[]}),joinsFetch,rpc('hjz_admin_owner_trust',{})];
  return Promise.all(extra).then(function(x){
   requests=x[0]&&!x[0].error?(x[0].data||[]):[];
   reviews=x[1]&&!x[1].error?(x[1].data||[]):[];
   audit=x[2]&&!x[2].error?(x[2].data||[]):[];
   joins=x[3]&&!x[3].error?(x[3].data||[]):[];joinsErr=!!(x[3]&&x[3].error);
   trustAdmin=x[4]&&!x[4].error?(x[4].data||null):null;trustErr=!!(x[4]&&x[4].error);
   loaded=true;loading=false;busy(btn,false);renderAll();restoreAdminSection();
   msg(diamond?'تم تحديث الإدارة الماسية كاملة.':'تم تحديث الأساسيات. السجل الماسي بالأسماء والأرقام والحسابات ينتظر تشغيل SQL الإدارة الماسية v3 مرة واحدة.');
  });
 }).catch(function(){
  loading=false;busy(btn,false);msg('تعذّر تحديث بيانات الإدارة، جرّب مرة ثانية.',true);
 });
}
function missingOf(p){
 var m=[];
 if(!p.price)m.push('سعر');
 if(!p.phone)m.push('رقم');
 if(!hasMedia(p))m.push('صور');
 if(!hasCoords(p))m.push('إحداثيات');
 return m;
}
function filteredPlaces(){
 var ps=places().map(function(p,i){return {p:p,i:i,missing:missingOf(p)};});
 ps=ps.filter(function(x){
  var p=x.p;
  if(placeState.city!=='all'&&cityOfPlace(p)!==placeState.city)return false;
  if(placeState.cat!=='all'&&p.cat!==placeState.cat)return false;
  if(placeState.missing==='price'&&p.price)return false;
  if(placeState.missing==='phone'&&p.phone)return false;
  if(placeState.missing==='media'&&hasMedia(p))return false;
  if(placeState.missing==='coords'&&hasCoords(p))return false;
  if(placeState.missing==='complete'&&x.missing.length)return false;
  if(placeState.q){
   var hay=(p.name+' '+(p.area||'')+' '+(p.address||'')+' '+cityName(cityOfPlace(p))+' '+catName(p.cat)).toLowerCase();
   if(hay.indexOf(placeState.q.toLowerCase())<0)return false;
  }
  return true;
 });
 ps.sort(function(a,b){
  if(placeState.sort==='name')return a.p.name.localeCompare(b.p.name,'ar');
  if(placeState.sort==='priced')return (!!b.p.price)-((!!a.p.price))||a.p.name.localeCompare(b.p.name,'ar');
  if(placeState.sort==='coords')return hasCoords(b.p)-hasCoords(a.p)||a.p.name.localeCompare(b.p.name,'ar');
  return b.missing.length-a.missing.length||a.p.name.localeCompare(b.p.name,'ar');
 });
 return ps;
}
function placeRowsHtml(list){
 return list.slice(0,placeState.shown).map(function(x){
  var p=x.p;
  var badges=[
   p.price?'<span class="adm-badge ok">سعر معروف</span>':'<span class="adm-badge miss">بدون سعر</span>',
   p.phone?'<span class="adm-badge ok">رقم تواصل</span>':'<span class="adm-badge miss">بدون رقم</span>',
   hasMedia(p)?'<span class="adm-badge ok">صور حقيقية '+arNum(p.media.length)+'</span>':'<span class="adm-badge miss">بدون صور</span>',
   hasCoords(p)?'<span class="adm-badge ok">على الخريطة</span>':'<span class="adm-badge miss">بانتظار إحداثيات موثقة</span>'
  ].join('');
  return '<div class="adm-row"><div class="adm-row-top"><div><b>'+esc(p.name)+'</b><div class="adm-meta">'+esc(cityName(cityOfPlace(p)))+' · '+esc(p.area||districtOfPlace(p)||'—')+' · '+esc(catName(p.cat))+(p.price?'<br>'+esc(p.price):'')+'</div></div><span class="adm-badge">'+arNum(x.missing.length)+' نقص</span></div><div class="adm-badges">'+badges+'</div><div class="adm-btns"><button type="button" class="btn glass" data-adm-edit="'+esc(p.name)+'">تحرير</button><button type="button" class="btn glass" data-adm-open-place="'+x.i+'">فتح المكان</button></div></div>';
 }).join('')||'<p class="adm-empty">لا أماكن مطابقة للفلاتر الحالية.</p>';
}
function commissionHtml(){
 var head='<h3>عمولة «احجز» ٣٪</h3><p class="sub">العمولة ٣٪ من سعر الحجز الأساسي للمكان قبل العربون والتأمين المسترد، وتظهر للمستخدم قبل التأكيد ضمن الإجمالي. التأمين المسترد لا تدخل عليه عمولة. الدفع ما زال تجريبياً، فالمبالغ هنا تقديرية وغير محصّلة فعلياً.</p>';
 if(!v2){
  return head+'<div class="adm-alert">حساب العمولة التقديرية من كل الحجوزات المؤكدة يحتاج تشغيل <b>SQL الإدارة v2</b> مرة واحدة في Supabase. قبل تشغيله لن نعرض رقماً ناقصاً أو مخترعاً.</div>';
 }
 var recent=v2.recent_commission||[];
 var rows=recent.map(function(b){
  return '<tr><td>'+esc(b.place_name||'—')+'<br><span class="adm-meta">'+esc(b.booking_code||'')+'</span></td><td>'+esc(b.start_day||'—')+(b.end_day&&b.end_day!==b.start_day?' إلى '+esc(b.end_day):'')+'</td><td>'+money(b.base_total)+'</td><td><b>'+money(b.commission)+'</b></td><td>'+money(b.total)+'</td></tr>';
 }).join('');
 return head+'<div class="adm-commission"><span class="adm-meta">عمولة تقديرية مستحقة من الحجوزات المؤكدة ذات السعر المعروف</span><div class="big">'+money(v2.estimated_commission||0)+'</div><div class="adm-meta">محسوبة من '+arNum(v2.commission_counted||0)+' حجزاً مؤكداً بسعر معروف · غير محسوبة '+arNum(v2.commission_uncounted||0)+' حجزاً مؤكداً بلا سعر/عمولة محفوظة · مجموع أسعار الأماكن المحسوبة '+money(v2.commission_base_total||0)+'<br><b>تقديرية وغير محصّلة</b> ما دام الدفع تجريبياً.</div></div>'
 +(rows?'<div class="adm-scroll"><table class="adm-table"><thead><tr><th>المكان</th><th>التاريخ</th><th>سعر المكان</th><th>العمولة</th><th>الإجمالي</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<p class="adm-empty">لا حجوزات مؤكدة ذات عمولة محفوظة بعد.</p>')
 +trustAdminHtml();
}
function trustAdminHtml(){
 if(trustErr||!trustAdmin)return '<div class="adm-alert">حزمة ثقة المالك (تجربة ٠٪ وإيقاف/انسحاب وطلبات دعم) تنتظر تشغيل <b>SQL حزمة الثقة</b> (supabase-owner-trust.sql) مرة واحدة. قبل تشغيله لا نعرض أرقام تجربة وهمية.</div>';
 var c=trustAdmin.commission||{};
 var ownersT=trustAdmin.owners||[];
 var support=trustAdmin.support||[];
 var kindAr={support:'طلب دعم',pause:'إيقاف إدراج',resume:'استئناف إدراج',withdraw:'انسحاب'};
 var h='<h4 style="margin:18px 0 8px">حزمة ثقة المالك</h4>'
  +'<p class="sub">تجربة مجانية ٠٪ أول ٣٠ يوماً من الاعتماد أو أول ٣ حجوزات مؤكدة أيهما أولاً، بعدها ٣٪ على المؤكد فقط. لا عمولة على ملغي ولا على تأمين مسترد. الدفع تجريبي فالمبالغ تقديرية غير محصلة.</p>'
  +'<div class="adm-grid">'
  +stat('عمولة مؤكدة مسجلة',money(c.confirmed_total||0),arNum(c.confirmed_count||0)+' حجزاً مؤكداً بلقطة عمولة')
  +stat('حجوزات إعفاء تجربة',arNum(c.trial_confirmed||0),'عمولتها ٠٪')
  +stat('ملاك بتجربة سارية',arNum(ownersT.filter(function(t){return t.trial_active;}).length),'من '+arNum(ownersT.length)+' مالكاً معتمداً')
  +stat('طلبات دعم بانتظارك',arNum(support.filter(function(x){return x.status==='pending';}).length))
  +'</div>';
 if(ownersT.length)h+='<div class="adm-scroll"><table class="adm-table"><thead><tr><th>المكان</th><th>الإدراج</th><th>التجربة</th><th>مؤكدة</th><th>عمولة مؤكدة</th></tr></thead><tbody>'
  +ownersT.map(function(t){return '<tr><td>'+esc(t.place_name)+'</td><td>'+(t.listing_status==='active'?'نشط':t.listing_status==='paused'?'موقوف':'منسحب')+'</td><td>'+(t.trial_active?'سارية ٠٪ حتى '+esc(String(t.trial_ends_at).slice(0,10))+' ('+arNum(t.trial_used||0)+'/٣)':'منتهية ٣٪')+'</td><td>'+arNum(t.confirmed_count||0)+'</td><td>'+money(t.commission_confirmed||0)+'</td></tr>';}).join('')
  +'</tbody></table></div>';
 h+='<h4 style="margin:18px 0 8px">طلبات دعم الملاك</h4>';
 h+=support.length?support.map(function(x){
   var phone=(x.owner_phone||'').replace(/[^\d]/g,'');
   return '<div class="adm-row"><div class="adm-row-top"><b>'+esc(x.place_name)+'</b><span class="adm-badge">'+esc(kindAr[x.kind]||x.kind)+'</span><span class="adm-badge">'+(x.status==='pending'?'بانتظارك':'منجز')+'</span></div>'
    +'<div class="adm-meta">'+esc(x.owner_name||'—')+(x.owner_email?' · '+esc(x.owner_email):'')+(x.owner_phone?' · '+esc(x.owner_phone):'')+'<br>'+esc(x.message||'')+'<br>'+esc(String(x.created_at).replace('T',' ').slice(0,19))+'</div>'
    +'<div class="adm-btns">'
    +(phone?'<a class="btn glass" target="_blank" rel="noopener" href="https://wa.me/'+esc(phone.replace(/^0/,'966'))+'">واتساب المالك</a>':'')
    +(x.status==='pending'?'<button type="button" class="btn primary" data-adm-support-done="'+esc(x.id)+'">تم الإنجاز</button>':'')
    +'</div></div>';
  }).join(''):'<p class="adm-empty">لا طلبات دعم من الملاك بعد.</p>';
 return h;
}
function bindSupportButtons(){
 view.querySelectorAll('[data-adm-support-done]').forEach(function(b){
  b.addEventListener('click',function(){
   if(b.dataset.armed!=='1'){b.dataset.armed='1';b.textContent='اضغط مرة ثانية للتأكيد';return;}
   var id=b.getAttribute('data-adm-support-done');b.disabled=true;
   ensureClient(function(sb){
    if(!sb){msg('تعذّر الاتصال بالخادم.',true);b.disabled=false;return;}
    sb.from('owner_support_requests').update({status:'done',updated_at:new Date().toISOString()}).eq('id',id).then(function(r){
     if(r.error){msg('تعذّر تحديث طلب الدعم.',true);b.disabled=false;return;}
     if(trustAdmin&&trustAdmin.support)trustAdmin.support.forEach(function(x){if(x.id===id)x.status='done';});
     renderAll();msg('تم إنجاز طلب دعم المالك.');
    }).catch(function(){msg('تعذّر تحديث طلب الدعم.',true);b.disabled=false;});
   });
  });
 });
}
function claimsHtml(){
 var list=claims.filter(function(c){
  if(claimState.status!=='all'&&c.status!==claimState.status)return false;
  if(claimState.q&&(c.place_name+' '+(c.claimant_name||'')+' '+(c.claimant_email||'')).toLowerCase().indexOf(claimState.q.toLowerCase())<0)return false;
  return true;
 });
 return list.map(function(c){
  var st=c.status==='pending'?'قيد المراجعة':(c.status==='approved'?'معتمد':'مرفوض');
  return '<div class="adm-row"><div class="adm-row-top"><b>'+esc(c.place_name)+'</b><span class="adm-badge">'+esc(st)+'</span></div><div class="adm-meta">'+esc(c.claimant_name||'—')+' · '+esc(c.claimant_email||'—')+(c.phone?' · '+esc(c.phone):'')+(c.created_at?'<br>'+esc(String(c.created_at).slice(0,10)):'')+(c.note?'<br>'+esc(c.note):'')+'</div>'
  +(c.status==='pending'?'<div class="adm-btns"><button type="button" class="btn primary" data-adm-approve="'+esc(c.id)+'">اعتماد المالك</button><button type="button" class="btn glass danger" data-adm-reject="'+esc(c.id)+'">رفض الطلب</button></div>':'')+'</div>';
 }).join('')||'<p class="adm-empty">لا طلبات ملاك مطابقة.</p>';
}

function joinsHtml(){
 if(joinsErr)return '<div class="adm-alert">تأكيدات انضمام الملاك من صفحة الدعوة الخاصة تنتظر تشغيل <b>SQL تأكيدات الملاك</b> (supabase-owner-join.sql) مرة واحدة في Supabase. قبل تشغيله لا يصل أي تأكيد من الصفحة ولا نعرض بيانات وهمية.</div>';
 if(!joins.length)return '<p class="adm-empty">لا تأكيدات انضمام من صفحة الدعوة بعد. أرسل رابط الصفحة الخاصة للمالك ليؤكد رغبته.</p>';
 var typeAr={field:'ملعب',rest:'استراحة',chalet:'شاليه',resort:'منتجع',camp:'مخيم',hall:'قاعة',farm:'مزرعة',other:'أخرى'};
 var stAr={pending:'جديد بانتظارك',contacted:'تم التواصل',approved:'معتمد',rejected:'مرفوض'};
 return joins.map(function(j){
  var wa=j.whatsapp_phone?'https://wa.me/'+j.whatsapp_phone:'';
  return '<div class="adm-row"><div class="adm-row-top"><b>'+esc(j.place_name)+'</b><span class="adm-badge'+(j.status==='pending'?' miss':' ok')+'">'+esc(stAr[j.status]||j.status)+'</span></div>'
  +'<div class="adm-meta">المالك: '+esc(j.owner_name)+' · '+esc(typeAr[j.place_type]||j.place_type)+' · '+esc(j.city_area)
  +'<br>واتساب: <span dir="ltr">'+esc(j.whatsapp_phone||'—')+'</span> · مرجع '+esc(j.reference_code||'—')+' · '+fmtTime(j.created_at)
  +(j.profile_url?'<br><a href="'+esc(j.profile_url)+'" target="_blank" rel="noopener noreferrer">رابط موقع/حساب المكان</a>':'')
  +(j.note?'<br>'+esc(j.note):'')+'</div>'
  +'<div class="adm-btns">'
  +(wa?'<a class="btn primary" href="'+wa+'" target="_blank" rel="noopener noreferrer">واتساب المالك</a>':'')
  +(j.status==='pending'?'<button type="button" class="btn glass" data-adm-join-status="contacted" data-id="'+esc(j.id)+'">تم التواصل</button>':'')
  +(j.status!=='approved'?'<button type="button" class="btn glass" data-adm-join-status="approved" data-id="'+esc(j.id)+'">اعتماد التأكيد</button>':'')
  +(j.status!=='rejected'?'<button type="button" class="btn glass danger" data-adm-join-status="rejected" data-id="'+esc(j.id)+'">رفض</button>':'')
  +'</div></div>';
 }).join('');
}
function bindJoinButtons(){
 view.querySelectorAll('[data-adm-join-status]').forEach(function(b){
  b.addEventListener('click',function(){
   if(b.dataset.armed!=='1'){b.dataset.armed='1';b.textContent='اضغط مرة ثانية للتأكيد';return;}
   var id=b.getAttribute('data-id'),st=b.getAttribute('data-adm-join-status');
   b.disabled=true;
   ensureClient(function(sb){
    if(!sb){msg('تعذّر الاتصال بالخادم.',true);b.disabled=false;return;}
    sb.from('owner_join_confirmations').update({status:st,updated_at:new Date().toISOString()}).eq('id',id).then(function(r){
     if(r.error){msg('تعذّر تحديث حالة التأكيد.',true);b.disabled=false;return;}
     joins.forEach(function(j){if(j.id===id)j.status=st;});
     var box=view.querySelector('#admJoins');if(box){box.innerHTML=joinsHtml();bindJoinButtons();}
     msg('تم تحديث حالة تأكيد الانضمام.');
    }).catch(function(){msg('تعذّر تحديث حالة التأكيد.',true);b.disabled=false;});
   });
  });
 });
}
function ownersHtml(){
 var list=owners.filter(function(o){
  return !ownerState.q||(o.place_name+' '+(o.owner_email||'')).toLowerCase().indexOf(ownerState.q.toLowerCase())>-1;
 });
 var tmap={};((trustAdmin&&trustAdmin.owners)||[]).forEach(function(t){tmap[t.place_name]=t;});
 return list.map(function(o){
  var t=tmap[o.place_name];
  var trustLine=t?'<br>حالة الإدراج: '+(t.listing_status==='active'?'نشط':t.listing_status==='paused'?'موقوف مؤقتاً':'منسحب')
   +' · التجربة: '+(t.trial_active?'سارية بعمولة ٠٪ حتى '+esc(String(t.trial_ends_at).slice(0,10))+' ('+arNum(t.trial_used||0)+'/٣)':'منتهية، عمولة ٣٪')
   +' · حجوزات مؤكدة '+arNum(t.confirmed_count||0)+' · عمولة مؤكدة '+money(t.commission_confirmed||0)
   +(t.trial_confirmed?' · إعفاء تجربة '+arNum(t.trial_confirmed)+' حجزاً':''):'';
  return '<div class="adm-row"><div class="adm-row-top"><b>'+esc(o.place_name)+'</b><span class="adm-badge ok">مالك معتمد</span></div><div class="adm-meta">'+esc(o.owner_email||'—')+(o.created_at?' · منذ '+esc(String(o.created_at).slice(0,10)):'')+trustLine+'</div><div class="adm-btns"><button type="button" class="btn glass danger" data-adm-remove-owner="'+esc(o.place_name)+'">إلغاء الاعتماد</button></div></div>';
 }).join('')||'<p class="adm-empty">لا ملاك معتمدين مطابقين.</p>';
}
function statusAr(s){
 return {pending_owner:'بانتظار المالك',confirmed_by_owner:'مؤكد من المالك',rejected_by_owner:'مرفوض من المالك',cancelled_by_user:'ملغي من المستخدم',confirmed:'مؤكد',cancelled:'ملغي',expired:'منتهي',hold:'حجز مؤقت'}[s]||s||'—';
}
function requestsHtml(){
 if(!v2)return '<div class="adm-alert">مراجعة طلبات الحجز من صفحة الإدارة تحتاج SQL الإدارة v2. طلبات الملاك الحالية ما زالت تعمل من لوحاتهم.</div>';
 var list=requests.filter(function(r){
  if(requestState.status!=='all'&&r.status!==requestState.status)return false;
  if(requestState.q&&(r.place_name+' '+r.booking_code).toLowerCase().indexOf(requestState.q.toLowerCase())<0)return false;
  return true;
 });
 return list.map(function(r){
  return '<div class="adm-row"><div class="adm-row-top"><b>'+esc(r.place_name)+'</b><span class="adm-badge">'+esc(statusAr(r.status))+'</span></div><div class="adm-meta">رقم الحجز '+esc(r.booking_code)+' · '+esc(r.start_day)+(r.end_day!==r.start_day?' إلى '+esc(r.end_day):'')+(r.guests?' · '+arNum(r.guests)+' شخص':'')+(r.total!=null?' · الإجمالي '+money(r.total):' · السعر غير معروف')+'</div>'
  +(r.status==='pending_owner'?'<div class="adm-btns"><button type="button" class="btn primary" data-adm-req-approve data-code="'+esc(r.booking_code)+'" data-place="'+esc(r.place_name)+'">تأكيد الحجز</button><button type="button" class="btn glass danger" data-adm-req-reject data-code="'+esc(r.booking_code)+'" data-place="'+esc(r.place_name)+'">رفض وتحرير الأيام</button></div>':'')+'</div>';
 }).join('')||'<p class="adm-empty">لا طلبات حجز مطابقة.</p>';
}
function reviewsHtml(){
 if(!v2)return '<div class="adm-alert">إدارة التقييمات وحذف المخالف منها يحتاج SQL الإدارة v2. التقييمات العامة الحقيقية ما زالت تظهر في صفحات الأماكن.</div>';
 if(!reviews.length)return '<p class="adm-empty">لا تقييمات منشورة بعد.</p>';
 return reviews.map(function(r){
  return '<div class="adm-row"><div class="adm-row-top"><b>'+esc(r.place_name)+'</b><span class="adm-badge">'+arNum(r.rating)+' من ٥</span></div><div class="adm-meta">'+esc(r.display_name||'مستخدم احجز')+(r.created_at?' · '+esc(String(r.created_at).slice(0,10)):'')+'</div>'+(r.comment?'<p style="line-height:1.8;margin:7px 0 0">'+esc(r.comment)+'</p>':'')+'<div class="adm-btns"><button type="button" class="btn glass danger" data-adm-delete-review="'+esc(r.id)+'">حذف التقييم</button></div></div>';
 }).join('');
}
function availRows(){
 var map=window.HJZ_PUBLIC_BOOKED||{},rows=[];
 Object.keys(map).sort().forEach(function(place){
  Object.keys(map[place]).sort().forEach(function(day){
   if(day>=iso(new Date()))rows.push({place:place,day:day,status:map[place][day]});
  });
 });
 return rows.filter(function(r){
  if(availState.status!=='all'&&r.status!==availState.status)return false;
  if(availState.q&&r.place.toLowerCase().indexOf(availState.q.toLowerCase())<0)return false;
  return true;
 });
}
function availHtml(){
 var rows=availRows();
 return rows.slice(0,80).map(function(r){
  return '<div class="adm-row"><div class="adm-row-top"><b>'+esc(r.place)+'</b><span class="adm-badge">'+(r.status==='blocked'?'مغلق':'محجوز')+'</span></div><div class="adm-meta">'+esc(r.day)+'</div></div>';
 }).join('')+(rows.length>80?'<p class="adm-empty">و'+arNum(rows.length-80)+' يوماً آخر. استخدم البحث لتضييق النتائج.</p>':'')||'<p class="adm-empty">لا أيام مشغولة قادمة مطابقة.</p>';
}
function recentBookingsHtml(){
 var list=(overview&&overview.recent_bookings)||[];
 if(!list.length)return '<p class="adm-empty">لا حجوزات مسجلة بعد.</p>';
 return list.map(function(b){
  return '<div class="adm-row"><div class="adm-row-top"><b>'+esc(b.place_name||'—')+'</b><span class="adm-badge">'+esc(statusAr(b.status))+'</span></div><div class="adm-meta">'+esc(b.booking_code||'')+' · '+esc(b.start_day||'—')+(b.end_day&&b.end_day!==b.start_day?' إلى '+esc(b.end_day):'')+(b.guests?' · '+arNum(b.guests)+' شخص':'')+(b.total?' · الإجمالي '+money(b.total):'')+'</div></div>';
 }).join('');
}
function auditHtml(){
 if(!v2)return '<div class="adm-alert">سجل إجراءات الإدارة يبدأ بعد تشغيل SQL الإدارة v2؛ لا ندّعي وجود سجل قبل ذلك.</div>';
 if(!audit.length)return '<p class="adm-empty">لا إجراءات إدارية مسجلة بعد تشغيل v2.</p>';
 return audit.map(function(a){
  return '<div class="adm-row"><div class="adm-row-top"><b>'+esc(a.action)+'</b><span class="adm-meta">'+esc(String(a.created_at||'').slice(0,16).replace('T',' '))+'</span></div><div class="adm-meta">'+esc(a.place_name||'—')+(a.details?' · '+esc(JSON.stringify(a.details)):'')+'</div></div>';
 }).join('');
}
function editorOptions(q){
 var ps=places().filter(function(p){return !q||p.name.toLowerCase().indexOf(q.toLowerCase())>-1;}).slice(0,100);
 if(editorPlace&&!ps.some(function(p){return p.name===editorPlace;})){
  var cur=places().filter(function(p){return p.name===editorPlace;})[0];if(cur)ps.unshift(cur);
 }
 return ps.map(function(p){return '<option value="'+esc(p.name)+'"'+(p.name===editorPlace?' selected':'')+'>'+esc(p.name)+' — '+esc(cityName(cityOfPlace(p)))+'</option>';}).join('');
}

function fmtTime(v){
 if(!v)return '—';
 var d=new Date(v);if(isNaN(d))return String(v);
 try{
  var parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).formatToParts(d);
  var m={};parts.forEach(function(x){m[x.type]=x.value;});
  return arNum(m.year+'-'+m.month+'-'+m.day+' '+m.hour+':'+m.minute+':'+m.second);
 }catch(e){return arNum(d.toISOString().replace('T',' ').slice(0,19));}
}
function diaRows(key){return diamond&&Array.isArray(diamond[key])?diamond[key]:[];}
function diaState(key){if(!diamondState[key])diamondState[key]={q:'',sort:'new',type:'all'};return diamondState[key];}
function rowText(r){return Object.keys(r).map(function(k){var v=r[k];return v==null?'':(typeof v==='object'?JSON.stringify(v):String(v));}).join(' ').toLowerCase();}
function diaFiltered(key,rows){
 var st=diaState(key),list=rows.slice();
 if(st.type&&st.type!=='all')list=list.filter(function(r){return r._type===st.type||r.status===st.type;});
 if(st.q)list=list.filter(function(r){return rowText(r).indexOf(st.q.toLowerCase())>-1;});
 list.sort(function(a,b){
  var ta=new Date(a._time||a.created_at||a.updated_at||0).getTime(),tb=new Date(b._time||b.created_at||b.updated_at||0).getTime();
  return st.sort==='old'?ta-tb:tb-ta;
 });
 return list;
}
function csvCell(v){if(v==null)return '';if(typeof v==='object')v=JSON.stringify(v);return '"'+String(v).replace(/"/g,'""')+'"';}
function exportCsv(name,rows){
 if(!rows.length){msg('لا بيانات لتصديرها في هذا القسم.',true);return;}
 var keys=[];rows.forEach(function(r){Object.keys(r).forEach(function(k){if(keys.indexOf(k)<0)keys.push(k);});});
 var csv='\ufeff'+keys.map(csvCell).join(',')+'\n'+rows.map(function(r){return keys.map(function(k){return csvCell(r[k]);}).join(',');}).join('\n');
 var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
 a.download='hjz-'+name+'-'+iso(new Date())+'.csv';document.body.appendChild(a);a.click();
 setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},500);
 msg('تم تصدير '+arNum(rows.length)+' صفاً CSV.');
}
function diaSection(key,title,sub,types){
 var st=diaState(key);
 var typeOpts=types?'<select data-dia-type="'+key+'" aria-label="فلترة '+esc(title)+'"><option value="all">كل الأنواع/الحالات</option>'+types.map(function(t){return '<option value="'+esc(t[0])+'"'+(st.type===t[0]?' selected':'')+'>'+esc(t[1])+'</option>';}).join('')+'</select>':'';
 return '<section class="adm-section glass adm-diamond" id="admSecDia-'+key+'"><h3>💎 '+esc(title)+'</h3><p class="sub">'+esc(sub)+'</p>'
 +'<div class="adm-tools"><input data-dia-q="'+key+'" type="search" placeholder="ابحث بالاسم أو الرقم أو البريد أو المكان…" value="'+esc(st.q)+'">'+typeOpts
 +'<select data-dia-sort="'+key+'" aria-label="ترتيب '+esc(title)+'"><option value="new"'+(st.sort==='new'?' selected':'')+'>الأحدث أولاً</option><option value="old"'+(st.sort==='old'?' selected':'')+'>الأقدم أولاً</option></select></div>'
 +'<div class="adm-btns"><button type="button" class="btn glass" data-dia-csv="'+key+'">تصدير CSV</button><span class="adm-meta" data-dia-count="'+key+'"></span></div>'
 +'<div data-dia-rows="'+key+'"></div></section>';
}
function personLine(name,phone,email){
 return [name,phone,email].filter(Boolean).map(esc).join(' · ')||'—';
}
function diaRowHtml(key,r){
 var t=fmtTime(r._time||r.created_at||r.updated_at);
 var head='',meta='';
 if(key==='users'){head=(r.full_name||r.email||'مستخدم')+(r.is_admin?' 💎 مشرف':'');meta=personLine(null,r.phone,r.email)+'<br>أنشئ '+t+' · آخر دخول '+fmtTime(r.last_sign_in_at)+' · تأكيد البريد '+fmtTime(r.email_confirmed_at)+'<br>حجوزات '+arNum(r.bookings_count||0)+' · طلبات '+arNum(r.requests_count||0)+' · طلبات ملكية '+arNum(r.claims_count||0)+' · تقييمات '+arNum(r.reviews_count||0);}
 else if(key==='bookings'){head=(r.place_name||'حجز')+' · '+(r.booking_code||'');meta='الحاجز: '+personLine(r.guest_name,r.guest_phone,r.guest_email)+'<br>'+esc(r.start_day||'—')+' إلى '+esc(r.end_day||'—')+' · ضيوف '+arNum(r.guests==null?'—':r.guests)+' · الحالة '+esc(statusAr(r.status))+'<br>سعر المكان '+money(r.base_total)+' · عمولة ٣٪ '+money(r.commission)+' · الإجمالي '+money(r.total)+' · عربون '+money(r.deposit)+' · متبقٍ '+money(r.remaining)+' · تأمين '+money(r.insurance)+(r.option_label?'<br>'+esc(r.option_label):'')+(r.notes?'<br>ملاحظات: '+esc(r.notes):'')+'<br>أنشئ '+t+' · حدّث '+fmtTime(r.updated_at);}
 else if(key==='booking_requests'){head=(r.place_name||'طلب حجز')+' · '+(r.booking_code||'');meta='الحاجز: '+personLine(r.guest_name,r.guest_phone,r.guest_email)+'<br>'+esc(r.start_day||'—')+' إلى '+esc(r.end_day||'—')+' · ضيوف '+arNum(r.guests==null?'—':r.guests)+' · الإجمالي '+money(r.total)+' · الحالة '+esc(statusAr(r.status))+'<br>أنشئ '+t+' · حدّث '+fmtTime(r.updated_at);}
 else if(key==='claims'){head=r.place_name||'طلب ملكية';meta='الطالب: '+personLine(r.claimant_name,r.claimant_phone,r.claimant_email)+'<br>الحالة '+esc(statusAr(r.status))+(r.note?'<br>'+esc(r.note):'')+'<br>'+t;}
 else if(key==='owners'){head=r.place_name||'مالك';meta='المالك: '+personLine(r.owner_name,r.owner_phone,r.owner_email)+'<br>اعتمد '+t;}
 else if(key==='reviews'){head=(r.place_name||'تقييم')+' · '+arNum(r.rating||'—')+' نجوم';meta=personLine(r.display_name,r.phone,r.email)+(r.comment?'<br>'+esc(r.comment):'')+'<br>حجز '+esc(r.booking_code||'—')+' · '+t+' · حدّث '+fmtTime(r.updated_at);}
 else if(key==='overrides'){head=r.place_name||'تعديل مكان';meta='المحرر: '+personLine(r.editor_name,null,r.editor_email)+'<br>وسط الأسبوع '+money(r.weekday_price)+' · الخميس '+money(r.thursday_price)+' · نهاية الأسبوع '+money(r.weekend_price)+' · عربون '+money(r.deposit)+'<br>صور '+arNum((r.photo_urls||[]).length)+(r.notes?'<br>'+esc(r.notes):'')+'<br>حدّث '+t;}
 else if(key==='availability'){head=(r.place_name||'توفر')+' · '+esc(r.day||'');meta=(r.status==='blocked'?'مغلق':'محجوز')+' · مصدر '+esc(r.source||'—')+(r.booking_code?' · حجز '+esc(r.booking_code):'')+'<br>الفاعل: '+personLine(r.actor_name,null,r.actor_email)+'<br>'+t;}
 else if(key==='audit'){head=r.action||'إجراء إدارة';meta='المشرف: '+personLine(r.admin_name,null,r.admin_email)+(r.place_name?'<br>المكان: '+esc(r.place_name):'')+'<br>'+esc(JSON.stringify(r.details||{}))+'<br>'+t;}
 else if(key==='timeline'){head=r._label||r._type;meta=esc(r._detail||'')+'<br><span class="adm-time">'+t+'</span>';}
 else {head=key;meta=esc(JSON.stringify(r))+'<br>'+t;}
 return '<div class="adm-row'+(key==='timeline'?' adm-event':'')+'"><div class="adm-row-top"><b>'+esc(head)+'</b><span class="adm-badge adm-time">'+t+'</span></div><div class="adm-meta">'+meta+'</div></div>';
}
function timelineRows(){
 var ev=[];
 function add(type,label,detail,time,raw){if(time)ev.push(Object.assign({},raw||{},{_type:type,_label:label,_detail:detail,_time:time}));}
 diaRows('users').forEach(function(r){add('user','حساب جديد: '+(r.full_name||r.email||''),personLine(null,r.phone,r.email).replace(/<[^>]+>/g,''),r.created_at,r);if(r.last_sign_in_at)add('login','آخر دخول: '+(r.full_name||r.email||''),r.email||'',r.last_sign_in_at,r);});
 diaRows('bookings').forEach(function(r){add('booking','حجز '+(r.booking_code||'')+' في '+(r.place_name||''),(r.guest_name||'')+' '+(r.guest_phone||'')+' · '+statusAr(r.status)+' · إجمالي '+(r.total==null?'—':r.total)+' · عمولة '+(r.commission==null?'—':r.commission),r.created_at,r);if(r.updated_at&&r.updated_at!==r.created_at)add('booking_update','تحديث حجز '+(r.booking_code||''),statusAr(r.status),r.updated_at,r);});
 diaRows('booking_requests').forEach(function(r){add('request','طلب حجز '+(r.booking_code||'')+' في '+(r.place_name||''),(r.guest_name||'')+' '+(r.guest_phone||'')+' · '+statusAr(r.status),r.created_at,r);if(r.updated_at&&r.updated_at!==r.created_at)add('request_update','تحديث طلب حجز '+(r.booking_code||''),statusAr(r.status),r.updated_at,r);});
 diaRows('claims').forEach(function(r){add('claim','طلب ملكية '+(r.place_name||''),(r.claimant_name||'')+' '+(r.claimant_phone||'')+' '+(r.claimant_email||'')+' · '+statusAr(r.status),r.created_at,r);});
 diaRows('owners').forEach(function(r){add('owner','اعتماد مالك '+(r.place_name||''),(r.owner_name||'')+' '+(r.owner_email||''),r.created_at,r);});
 diaRows('reviews').forEach(function(r){add('review','تقييم '+(r.place_name||'')+' '+(r.rating||'')+' نجوم',(r.display_name||'')+' '+(r.comment||''),r.created_at,r);});
 diaRows('overrides').forEach(function(r){add('override','تعديل مكان '+(r.place_name||''),(r.editor_name||r.editor_email||''),r.updated_at,r);});
 diaRows('availability').forEach(function(r){add('availability',(r.status==='blocked'?'إغلاق يوم ':'حجز يوم ')+(r.day||'')+' في '+(r.place_name||''),(r.actor_name||r.actor_email||'')+' '+(r.booking_code||''),r.created_at,r);});
 diaRows('audit').forEach(function(r){add('audit','إجراء إدارة: '+(r.action||''),(r.admin_name||r.admin_email||'')+' '+(r.place_name||''),r.created_at,r);});
 if(!diamond){
  claims.forEach(function(r){add('claim','طلب ملكية '+(r.place_name||''),(r.claimant_name||'')+' '+(r.phone||'')+' '+(r.claimant_email||''),r.created_at,r);});
  owners.forEach(function(r){add('owner','مالك معتمد '+(r.place_name||''),r.owner_email||'',r.created_at,r);});
  requests.forEach(function(r){add('request','طلب حجز '+(r.booking_code||'')+' في '+(r.place_name||''),statusAr(r.status),r.created_at,r);});
  reviews.forEach(function(r){add('review','تقييم '+(r.place_name||''),(r.display_name||'')+' '+(r.comment||''),r.created_at,r);});
  audit.forEach(function(r){add('audit','إجراء إدارة: '+(r.action||''),r.place_name||'',r.created_at,r);});
  ((overview&&overview.recent_bookings)||[]).forEach(function(r){add('booking','حجز '+(r.booking_code||'')+' في '+(r.place_name||''),statusAr(r.status),r.created_at,r);});
 }
 return ev;
}
function diaData(key){return key==='timeline'?timelineRows():diaRows(key);}
function paintDiamond(key){
 var box=view.querySelector('[data-dia-rows="'+key+'"]'),count=view.querySelector('[data-dia-count="'+key+'"]');
 if(!box)return;
 var rows=diaFiltered(key,diaData(key));
 box.innerHTML=(key==='timeline'?'<div class="adm-timeline">':'')+(rows.slice(0,200).map(function(r){return diaRowHtml(key,r);}).join('')||'<p class="adm-empty">'+(diamond?'لا بيانات مطابقة.':'ينتظر تشغيل SQL الإدارة الماسية v3 مرة واحدة لعرض هذا القسم بالأسماء والأرقام.')+'</p>')+(key==='timeline'?'</div>':'');
 if(count)count.textContent='المعروض '+arNum(Math.min(200,rows.length))+' من '+arNum(rows.length)+' سجلاً.';
}
function paintAllDiamond(){['timeline','users','bookings','booking_requests','claims','owners','reviews','overrides','availability','audit'].forEach(paintDiamond);}
function diamondHtml(){
 var admins=diamond&&diamond.admins?diamond.admins:[];
 var adminLine=admins.length?admins.map(function(a){return '💎 '+esc(a.full_name||a.email||'مشرف')+' · '+esc(a.email||'')+(a.phone?' · '+esc(a.phone):'')+' · منذ '+fmtTime(a.created_at);}).join('<br>'):'حسابا المشرف الحاليان كما هما دون تغيير، وكلاهما مميز ذهبي/ماسي ودخوله سريع.';
 return '<section class="adm-section glass adm-diamond" id="admSecDiamond"><h3>💎 الإدارة الماسية التاريخية</h3><p class="sub">كل ما هو موجود فعلاً في قاعدة البيانات، مرتباً بالثانية، بالأسماء والأرقام والبريد والحسابات. لا يظهر هذا إلا لك بعد تحقق الخادم أنك مشرف.</p>'
 +'<div class="adm-alert">'+adminLine+'</div>'
 +(diamond?'<p class="adm-meta">آخر توليد للسجل: <span class="adm-time">'+fmtTime(diamond.generated_at)+'</span> · حسابات '+arNum(diaRows('users').length)+' · حجوزات '+arNum(diaRows('bookings').length)+' · طلبات حجز '+arNum(diaRows('booking_requests').length)+' · أحداث خط زمني '+arNum(timelineRows().length)+'</p>'
 :'<div class="adm-alert err"><b>ينتظر تشغيل SQL الإدارة الماسية v3 مرة واحدة</b> لعرض الحسابات والأسماء والأرقام كاملة. الخط الزمني أدناه يعرض الآن ما تسمح به الدوال الحالية فقط، ولا ندّعي اكتماله قبل التشغيل.</div>')
 +'</section>'
 +diaSection('timeline','الخط الزمني الموحد — كل شيء','كل الأحداث مجمعة ومرتبة بالثانية مع نوع الحدث وفاعله وتفاصيله.',[['user','حسابات'],['login','دخول'],['booking','حجوزات'],['request','طلبات حجز'],['claim','طلبات ملكية'],['owner','ملاك'],['review','تقييمات'],['override','تعديلات أماكن'],['availability','حظر/توفر'],['audit','تدقيق']])
 +diaSection('users','الحسابات','الاسم والبريد والجوال والإنشاء وآخر تحديث وآخر دخول وعدادات النشاط.',null)
 +diaSection('bookings','الحجوزات كاملة','اسم الحاجز ورقمه وبريده والمكان والتاريخ والضيوف والمبلغ والعمولة ٣٪ والحالة بالثانية.',[['confirmed','مؤكد'],['cancelled','ملغي'],['expired','منتهٍ'],['hold','حجز مؤقت']])
 +diaSection('booking_requests','طلبات الحجز كاملة','اسم الحاجز ورقمه وبريده والمكان والتاريخ والضيوف والمبلغ والحالة بالثانية.',[['pending_owner','بانتظار المالك'],['confirmed_by_owner','مؤكد'],['rejected_by_owner','مرفوض'],['cancelled_by_user','ملغي']])
 +diaSection('claims','طلبات الملاك كاملة','الاسم والرقم والبريد والمكان والحالة ووقت الطلب بالثانية.',[['pending','قيد المراجعة'],['approved','معتمد'],['rejected','مرفوض']])
 +diaSection('owners','الملاك المعتمدون','الاسم والرقم والبريد والمكان ووقت الاعتماد بالثانية.',null)
 +diaSection('reviews','التقييمات كاملة','الاسم والرقم والبريد والمكان والنجوم والتعليق بالثانية.',null)
 +diaSection('overrides','تعديلات الأماكن','من عدّل ومتى بالثانية والأسعار والعربون والصور والملاحظات.',null)
 +diaSection('availability','الحظر والتوفر','كل يوم محجوز أو مغلق وفاعله ووقته بالثانية.',[['booked','محجوز'],['blocked','مغلق']])
 +diaSection('audit','سجل التدقيق','كل إجراء إدارة وفاعله وتفاصيله بالثانية.',null);
}

function renderAll(){
 if(!view)return;
 var body=view.querySelector('#admBody');if(!body)return;
 var ls=localStats(),ov=overview||{};
 var pendingClaims=ov.claims_pending!=null?ov.claims_pending:claims.filter(function(c){return c.status==='pending';}).length;
 var pendingReq=v2?(v2.requests_pending||0):null;
 var missingPrice=ls.total-ls.priced,missingPhone=ls.total-ls.phones,missingMedia=ls.total-ls.mediaPlaces,missingCoords=ls.total-ls.coords;
 var catText=Object.keys(ls.cats).map(function(k){return catName(k)+' '+arNum(ls.cats[k]);}).join(' · ');
 var cityText=Object.keys(ls.cities).map(function(k){return cityName(k)+' '+arNum(ls.cities[k]);}).join(' · ');
 var filtered=filteredPlaces();
 if(!editorPlace&&places().length)editorPlace=places()[0].name;
 var health=Math.round((pct(ls.priced,ls.total)+pct(ls.phones,ls.total)+pct(ls.mediaPlaces,ls.total)+pct(ls.coords,ls.total))/4);
 body.innerHTML=
 '<nav class="adm-nav" aria-label="أقسام الإدارة">'
 +'<button type="button" data-adm-jump="admSecOverview">النظرة التنفيذية</button>'
 +'<button type="button" data-adm-jump="admSecDiamond">💎 الماسية</button><button type="button" data-adm-jump="admSecDia-timeline">الخط الزمني</button><button type="button" data-adm-jump="admSecDia-users">الحسابات</button><button type="button" data-adm-jump="admSecDia-bookings">الحجوزات كاملة</button>'
 +'<button type="button" data-adm-jump="admSecCommission">العمولة وحزمة الثقة</button>'
 +'<button type="button" data-adm-jump="admSecPlaces">الأماكن والنواقص</button>'
 +'<button type="button" data-adm-jump="admSecClaims">طلبات الملاك <b>'+arNum(pendingClaims)+'</b></button>'
 +'<button type="button" data-adm-jump="admSecJoins">تأكيدات الانضمام <b>'+arNum(joins.filter(function(j){return j.status==='pending';}).length)+'</b></button>'
 +'<button type="button" data-adm-jump="admSecRequests">طلبات الحجز <b>'+(pendingReq==null?'—':arNum(pendingReq))+'</b></button>'
 +'<button type="button" data-adm-jump="admSecEditor">تحرير مكان</button>'
 +'<button type="button" data-adm-jump="admSecBookings">الحجوزات</button>'
 +'<button type="button" data-adm-jump="admSecReviews">التقييمات</button>'
 +'<button type="button" data-adm-jump="admSecAudit">السجل</button></nav>'
 +'<div class="adm-health"><div><div class="score">'+arNum(health)+'٪</div><span class="adm-meta">اكتمال بيانات الأماكن</span></div>'
 +'<div class="grow">'+progress('الأسعار والصور والأرقام والإحداثيات مجتمعة',health,100,'متوسط الاكتمالات الأربعة')
 +'<span class="adm-meta">الناقص الآن: '+arNum(missingPrice)+' سعراً · '+arNum(missingMedia)+' صورة · '+arNum(missingPhone)+' رقماً · '+arNum(missingCoords)+' إحداثياً موثقاً.</span></div></div>'
 +'<section class="adm-section glass" id="admSecOverview"><h3>النظرة التنفيذية</h3><p class="sub">أرقام حقيقية من بيانات الموقع وقاعدة البيانات فقط. لا إحصاءات زيارات موثقة بعد، فلا نعرض زيارات أو إيرادات مخترعة.</p>'
 +'<div class="adm-grid">'
 +stat('مكاناً',arNum(ls.total),cityText)+stat('في الرياض',arNum(ls.riyadh),arNum(ls.riyadhCoords)+' على الخريطة')
 +stat('بسعر معروف',arNum(ls.priced),arNum(missingPrice)+' بانتظار سعر')+stat('برقم تواصل',arNum(ls.phones),arNum(missingPhone)+' بانتظار رقم')
 +stat('بصور حقيقية',arNum(ls.mediaPlaces),arNum(ls.mediaItems)+' صورة وفيديو')+stat('على الخريطة',arNum(ls.coords),arNum(missingCoords)+' بانتظار إحداثيات موثقة')
 +stat('مستخدم مسجل',ov.users!=null?arNum(ov.users):'—')+stat('حجز مسجل',ov.bookings!=null?arNum(ov.bookings):'—',ov.bookings_confirmed!=null?arNum(ov.bookings_confirmed)+' مؤكد':'')
 +stat('طلب مالك بانتظارك',arNum(pendingClaims))+stat('مالك معتمد',ov.owners!=null?arNum(ov.owners):arNum(owners.length))
 +stat('طلب حجز بانتظار المالك',pendingReq==null?'—':arNum(pendingReq),v2?'':'ينتظر SQL v2')
 +stat('تقييم حقيقي',v2?arNum(v2.reviews_count||0):'—',v2&&v2.reviews_avg?'المتوسط '+arNum(Number(v2.reviews_avg).toFixed(1)):'')
 +'</div><p class="sub">'+esc(catText)+' · '+arNum(ls.districtCount)+' حياً ومنطقة في الفلاتر.</p>'
 +progress('اكتمال الأسعار',ls.priced,ls.total,arNum(missingPrice)+' ناقص')
 +progress('اكتمال أرقام التواصل',ls.phones,ls.total,arNum(missingPhone)+' ناقص')
 +progress('اكتمال الصور الحقيقية',ls.mediaPlaces,ls.total,arNum(missingMedia)+' بلا صور')
 +progress('اكتمال إحداثيات الخريطة',ls.coords,ls.total,arNum(missingCoords)+' بانتظار تحقق')
 +progress('إحداثيات الرياض',ls.riyadhCoords,ls.riyadh,arNum(ls.riyadh-ls.riyadhCoords)+' بانتظار تحقق')
 +'<div class="adm-priority">'
 +'<div><b>أولوية الملاك</b><span>'+(pendingClaims?arNum(pendingClaims)+' طلب مالك يحتاج قرارك.':'لا طلبات ملاك معلقة.')+'</span></div>'
 +'<div><b>أولوية الحجوزات</b><span>'+(pendingReq==null?'فعّل SQL v2 لمراجعة طلبات الحجز من هنا.':(pendingReq?arNum(pendingReq)+' طلب حجز بانتظار تأكيد المالك.':'لا طلبات حجز معلقة.'))+'</span></div>'
 +'<div><b>أولوية البيانات</b><span>الصور الناقصة '+arNum(missingMedia)+'، والأسعار الناقصة '+arNum(missingPrice)+'، وإحداثيات الرياض الناقصة '+arNum(ls.riyadh-ls.riyadhCoords)+'.</span></div>'
 +'<div><b>الأيام القادمة</b><span>'+arNum(ov.avail_booked||0)+' يوم محجوز و'+arNum(ov.avail_blocked||0)+' يوم مغلق في التوفر العام.</span></div>'
 +'</div>'+(v2?'':'<div class="adm-alert">الأساسيات تعمل الآن. العمولة التفصيلية وطلبات الحجز وإدارة التقييمات وسجل الإجراءات تحتاج تشغيل <b>SQL الإدارة v2</b> مرة واحدة؛ لا تعمل قبل تشغيله.</div>')
 +'</section>'
 +diamondHtml()
 +'<section class="adm-section glass" id="admSecCommission">'+commissionHtml()+'</section>'
 +'<section class="adm-section glass" id="admSecPlaces"><h3>مستكشف الأماكن ونقص البيانات</h3><p class="sub">ابحث وفلتر ورتّب، وصدّر قائمة النقص الحالية أو انسخها. لا تُضاف إحداثيات أو صور أو أسعار من هنا دون تحقق.</p>'
 +'<div class="adm-tools"><input id="admPlaceQ" type="search" placeholder="ابحث باسم المكان أو الحي…" value="'+esc(placeState.q)+'">'
 +'<select id="admPlaceCity"><option value="all">كل المدن</option><option value="riyadh"'+(placeState.city==='riyadh'?' selected':'')+'>الرياض</option><option value="majmaah"'+(placeState.city==='majmaah'?' selected':'')+'>المجمعة</option><option value="hurmah"'+(placeState.city==='hurmah'?' selected':'')+'>حرمة</option></select>'
 +'<select id="admPlaceCat"><option value="all">كل الفئات</option>'+['field','rest','chalet','camp'].map(function(c){return '<option value="'+c+'"'+(placeState.cat===c?' selected':'')+'>'+catName(c)+'</option>';}).join('')+'</select>'
 +'<select id="admPlaceMissing"><option value="all">كل الأماكن</option><option value="price"'+(placeState.missing==='price'?' selected':'')+'>بدون سعر</option><option value="phone"'+(placeState.missing==='phone'?' selected':'')+'>بدون رقم</option><option value="media"'+(placeState.missing==='media'?' selected':'')+'>بدون صور</option><option value="coords"'+(placeState.missing==='coords'?' selected':'')+'>بدون إحداثيات</option><option value="complete"'+(placeState.missing==='complete'?' selected':'')+'>مكتمل البيانات الأساسية</option></select>'
 +'<select id="admPlaceSort"><option value="missing"'+(placeState.sort==='missing'?' selected':'')+'>الأكثر نقصاً أولاً</option><option value="name"'+(placeState.sort==='name'?' selected':'')+'>الاسم</option><option value="priced"'+(placeState.sort==='priced'?' selected':'')+'>بسعر معروف أولاً</option><option value="coords"'+(placeState.sort==='coords'?' selected':'')+'>على الخريطة أولاً</option></select></div>'
 +'<div class="adm-btns"><button type="button" class="btn glass" id="admCopyMissing">نسخ قائمة النقص</button><button type="button" class="btn glass" id="admExportCsv">تصدير CSV</button><span class="adm-meta" id="admPlaceCount"></span></div>'
 +'<div id="admPlaceRows"></div><div class="adm-btns"><button type="button" class="btn glass" id="admMorePlaces">عرض المزيد</button></div></section>'
 +'<section class="adm-section glass" id="admSecClaims"><h3>طلبات الملاك</h3><p class="sub">لا يعتمد مالك إلا بعد تحققك من اسمه وبريده ورقمه ومكانه. الاعتماد والرفض يمران بالخادم.</p>'
 +'<div class="adm-tools"><input id="admClaimQ" type="search" placeholder="ابحث بمكان أو مالك…" value="'+esc(claimState.q)+'"><select id="admClaimStatus"><option value="all">كل الحالات</option><option value="pending"'+(claimState.status==='pending'?' selected':'')+'>قيد المراجعة</option><option value="approved"'+(claimState.status==='approved'?' selected':'')+'>معتمد</option><option value="rejected"'+(claimState.status==='rejected'?' selected':'')+'>مرفوض</option></select></div><div id="admClaims"></div></section>'
 +'<section class="adm-section glass" id="admSecJoins"><h3>تأكيدات انضمام الملاك — صفحة الدعوة الخاصة</h3><p class="sub">من أكّد رغبته من صفحة الدعوة التي ترسلها بنفسك. تواصل معه واتساب للتحقق، ثم اطلب منه التسجيل في نسخة المالك وطلب إدارة مكانه لاعتماده من طلبات الملاك.</p><div id="admJoins">'+joinsHtml()+'</div></section>'
 +'<section class="adm-section glass" id="admSecOwners"><h3>الملاك المعتمدون</h3><div class="adm-tools"><input id="admOwnerQ" type="search" placeholder="ابحث بمكان أو بريد مالك…" value="'+esc(ownerState.q)+'"></div><div id="admOwners"></div></section>'
 +'<section class="adm-section glass" id="admSecRequests"><h3>طلبات الحجز</h3><p class="sub">التأكيد أو الرفض من الإدارة يمر بالخادم، والرفض يحرر أيام الحجز.</p>'
 +'<div class="adm-tools"><input id="admReqQ" type="search" placeholder="ابحث بمكان أو رقم حجز…" value="'+esc(requestState.q)+'"><select id="admReqStatus"><option value="all">كل الحالات</option><option value="pending_owner"'+(requestState.status==='pending_owner'?' selected':'')+'>بانتظار المالك</option><option value="confirmed_by_owner"'+(requestState.status==='confirmed_by_owner'?' selected':'')+'>مؤكد</option><option value="rejected_by_owner"'+(requestState.status==='rejected_by_owner'?' selected':'')+'>مرفوض</option><option value="cancelled_by_user"'+(requestState.status==='cancelled_by_user'?' selected':'')+'>ملغي</option></select></div><div id="admRequests"></div></section>'
 +'<section class="adm-section glass" id="admSecEditor"><h3>تحرير مكان وإغلاق الأيام</h3><p class="sub">تعديل الأسعار والعربون والملاحظات وروابط الصور HTTPS فقط، مع الحفاظ على المالك المعتمد. الحفظ وإغلاق اليوم يحتاجان تأكيداً ثانياً.</p>'
 +'<div class="adm-tools"><input id="admEditorQ" type="search" placeholder="ابحث عن مكان لتحريره…"><select id="admPlace" aria-label="المكان المراد تحريره">'+editorOptions('')+'</select></div>'
 +'<div class="adm-form">'
 +'<div class="adm-field"><label for="admWeekday">سعر وسط الأسبوع (ر.س)</label><input id="admWeekday" type="number" min="0" max="1000000" inputmode="numeric"></div>'
 +'<div class="adm-field"><label for="admThursday">سعر الخميس (ر.س)</label><input id="admThursday" type="number" min="0" max="1000000" inputmode="numeric"></div>'
 +'<div class="adm-field"><label for="admWeekend">سعر الجمعة والسبت (ر.س)</label><input id="admWeekend" type="number" min="0" max="1000000" inputmode="numeric"></div>'
 +'<div class="adm-field"><label for="admDeposit">العربون (ر.س)</label><input id="admDeposit" type="number" min="0" max="1000000" inputmode="numeric"></div>'
 +'<div class="adm-field"><label for="admNotes">ملاحظات للزوار</label><textarea id="admNotes" maxlength="500"></textarea></div>'
 +'<div class="adm-field"><label for="admPhotos">روابط الصور HTTPS، رابط في كل سطر</label><textarea id="admPhotos" dir="ltr" style="text-align:left"></textarea></div>'
 +'<div class="adm-field"><label><input id="admFeatured" type="checkbox"> مكان مميز في الرئيسية</label></div>'
 +'<div class="adm-field"><label for="admOffer">وسم عرض موثق (اختياري)</label><input id="admOffer" maxlength="60" placeholder="مثال: خصم ٢٠٪ الأحد–الثلاثاء"></div>'
 +'</div><p class="adm-meta" id="admDirty"></p><div class="adm-btns"><button type="button" class="btn primary" id="admSave">حفظ ونشر التعديل</button></div>'
 +'<div class="adm-tools" style="margin-top:16px"><input id="admBlockDay" type="date" min="'+iso(new Date())+'" aria-label="اليوم المراد إغلاقه أو فتحه"><button type="button" class="btn glass danger" id="admBlockBtn">إغلاق اليوم</button><button type="button" class="btn glass" id="admUnblockBtn">فتح اليوم</button></div></section>'
 +'<section class="adm-section glass" id="admSecBookings"><h3>أحدث الحجوزات المسجلة</h3><p class="sub">الأسماء والأرقام الكاملة في قسم الحجوزات الماسي أعلاه بعد تشغيل SQL v3.</p>'+recentBookingsHtml()+'</section>'
 +'<section class="adm-section glass" id="admSecAvail"><h3>الأيام المشغولة القادمة</h3><div class="adm-tools"><input id="admAvailQ" type="search" placeholder="ابحث باسم المكان…" value="'+esc(availState.q)+'"><select id="admAvailStatus"><option value="all">محجوز ومغلق</option><option value="booked"'+(availState.status==='booked'?' selected':'')+'>محجوز</option><option value="blocked"'+(availState.status==='blocked'?' selected':'')+'>مغلق</option></select></div><div id="admAvail"></div></section>'
 +'<section class="adm-section glass" id="admSecReviews"><h3>التقييمات الحقيقية</h3><p class="sub">لا تُقبل إلا بعد حجز مؤكد من المالك. الحذف للإشراف فقط ويحتاج تأكيداً ثانياً.</p><div id="admReviews">'+reviewsHtml()+'</div></section>'
 +'<section class="adm-section glass" id="admSecAudit"><h3>سجل إجراءات الإدارة</h3><div id="admAudit">'+auditHtml()+'</div></section>';
 bindAll(filtered);
}
function renderPlaceRows(){
 var list=filteredPlaces(),box=view.querySelector('#admPlaceRows'),count=view.querySelector('#admPlaceCount'),more=view.querySelector('#admMorePlaces');
 if(box)box.innerHTML=placeRowsHtml(list);
 if(count)count.textContent='المعروض '+arNum(Math.min(placeState.shown,list.length))+' من '+arNum(list.length)+' مكاناً مطابقاً.';
 if(more)more.hidden=list.length<=placeState.shown;
 bindPlaceButtons();
}
function bindPlaceButtons(){
 view.querySelectorAll('[data-adm-edit]').forEach(function(b){
  b.addEventListener('click',function(){
   editorPlace=b.getAttribute('data-adm-edit');
   var sel=view.querySelector('#admPlace');if(sel){sel.innerHTML=editorOptions('');sel.value=editorPlace;}
   fillEditor();
   var sec=view.querySelector('#admEditorQ');if(sec)sec.scrollIntoView({behavior:'smooth',block:'start'});
  });
 });
 view.querySelectorAll('[data-adm-open-place]').forEach(function(b){
  b.addEventListener('click',function(){if(typeof openDetail==='function')openDetail(Number(b.getAttribute('data-adm-open-place')));});
 });
}
function fillEditor(){
 var sel=view.querySelector('#admPlace');if(!sel)return;
 editorPlace=sel.value;
 var ov=(window.HJZ_OVERRIDES||{})[editorPlace]||{};
 function set(id,v){var el=view.querySelector(id);if(el)el.value=(v==null?'':v);}
 set('#admWeekday',ov.weekday_price);set('#admThursday',ov.thursday_price);set('#admWeekend',ov.weekend_price);set('#admDeposit',ov.deposit);
 set('#admNotes',ov.notes||'');set('#admPhotos',(ov.photo_urls||[]).join('\n'));
 var pr=(window.HJZ_PROMOS||{})[editorPlace]||{};
 var fEl=view.querySelector('#admFeatured');if(fEl)fEl.checked=!!pr.featured;
 set('#admOffer',pr.offer_label||'');
 editorDirty=false;paintDirty();
}
function paintDirty(){
 var el=view.querySelector('#admDirty');
 if(el)el.textContent=editorDirty?'عندك تعديلات غير محفوظة على '+editorPlace+'.':'لا تعديلات غير محفوظة.';
}
function num(id){
 var el=view.querySelector(id),v=el?el.value.trim():'';
 if(v==='')return null;
 var n=Number(v);
 return isFinite(n)&&n>=0&&n<=1000000?Math.round(n):NaN;
}
function savePlace(btn){
 var vals=[num('#admWeekday'),num('#admThursday'),num('#admWeekend'),num('#admDeposit')];
 if(vals.some(function(x){return Number.isNaN(x);}))return msg('راجع الأسعار والعربون: أرقام بين صفر ومليون فقط.',true);
 var notes=view.querySelector('#admNotes').value.trim();
 if(notes.length>500)return msg('الملاحظات طويلة؛ الحد ٥٠٠ حرف.',true);
 var rawPhotos=view.querySelector('#admPhotos').value.split('\n').map(function(x){return x.trim();}).filter(Boolean);
 var photos=rawPhotos.filter(function(u){return /^https:\/\//i.test(u);}).slice(0,20);
 if(photos.length!==rawPhotos.length)return msg('روابط الصور لازم تبدأ بـ https:// فقط، وبحد أقصى ٢٠ رابطاً.',true);
 confirmBtn(btn,'حفظ ونشر '+editorPlace,function(){
  busy(btn,true,'جارٍ الحفظ…');
  rpc('hjz_admin_set_override',{p_place:editorPlace,p_weekday:vals[0],p_thursday:vals[1],p_weekend:vals[2],p_deposit:vals[3],p_notes:notes||null,p_photos:photos}).then(function(r){
   busy(btn,false);
   if(r.error)return msg('تعذّر حفظ تعديل '+editorPlace+' من الخادم.',true);
   var fEl=view.querySelector('#admFeatured'),oEl=view.querySelector('#admOffer');
   rpc('hjz_admin_set_promo',{p_place:editorPlace,p_featured:!!(fEl&&fEl.checked),p_offer:(oEl&&oEl.value.trim())||null}).then(function(pr){
    editorDirty=false;paintDirty();
    msg(pr.error?'حُفظت بيانات '+editorPlace+'، لكن المميزة/العرض ينتظران تشغيل SQL العروض مرة واحدة.':'تم حفظ ونشر بيانات '+editorPlace+' مع المميزة/العرض.');
    loadAll(true);
   });
  });
 });
}
function blockDay(blocked,btn){
 var day=view.querySelector('#admBlockDay').value;
 if(!day)return msg('اختر التاريخ أولاً.',true);
 confirmBtn(btn,(blocked?'إغلاق':'فتح')+' يوم '+day+' في '+editorPlace,function(){
  busy(btn,true,blocked?'جارٍ الإغلاق…':'جارٍ الفتح…');
  rpc('hjz_admin_block_day',{p_place:editorPlace,p_day:day,p_blocked:blocked}).then(function(r){
   busy(btn,false);
   if(r.error)return msg('تعذّر تنفيذ '+(blocked?'الإغلاق':'الفتح')+': اليوم قد يكون محجوزاً من زائر.',true);
   msg((blocked?'أُغلق':'فُتح')+' يوم '+day+' في '+editorPlace+'.');loadAll(true);
  });
 });
}
function decideClaim(id,approve,btn){
 confirmBtn(btn,approve?'اعتماد المالك':'رفض طلب المالك',function(){
  busy(btn,true,approve?'جارٍ الاعتماد…':'جارٍ الرفض…');
  rpc('hjz_admin_decide_claim',{p_id:id,p_approve:approve}).then(function(r){
   busy(btn,false);
   if(r.error)return msg('تعذّر تنفيذ قرار طلب المالك من الخادم.',true);
   msg(approve?'اعتُمد المالك وفتحت له لوحته.':'رُفض طلب المالك.');loadAll(true);
  });
 });
}
function bindAll(){
 bindJoinButtons();bindSupportButtons();
 view.querySelectorAll('[data-dia-q]').forEach(function(el){el.addEventListener('input',function(){diaState(el.getAttribute('data-dia-q')).q=el.value;paintDiamond(el.getAttribute('data-dia-q'));});});
 view.querySelectorAll('[data-dia-sort]').forEach(function(el){el.addEventListener('change',function(){diaState(el.getAttribute('data-dia-sort')).sort=el.value;paintDiamond(el.getAttribute('data-dia-sort'));});});
 view.querySelectorAll('[data-dia-type]').forEach(function(el){el.addEventListener('change',function(){diaState(el.getAttribute('data-dia-type')).type=el.value;paintDiamond(el.getAttribute('data-dia-type'));});});
 view.querySelectorAll('[data-dia-csv]').forEach(function(el){el.addEventListener('click',function(){var k=el.getAttribute('data-dia-csv');exportCsv(k,diaFiltered(k,diaData(k)));});});
 paintAllDiamond();
 view.querySelectorAll('[data-adm-jump]').forEach(function(b){b.addEventListener('click',function(){saveAdminSection(b.getAttribute('data-adm-jump'));var t=document.getElementById(b.getAttribute('data-adm-jump'));if(t)t.scrollIntoView({behavior:'smooth',block:'start'});});});

 renderPlaceRows();
 var q=view.querySelector('#admPlaceQ');
 if(q)q.addEventListener('input',function(){placeState.q=q.value.trim();placeState.shown=40;renderPlaceRows();});
 [['#admPlaceCity','city'],['#admPlaceCat','cat'],['#admPlaceMissing','missing'],['#admPlaceSort','sort']].forEach(function(pair){
  var el=view.querySelector(pair[0]);
  if(el)el.addEventListener('change',function(){placeState[pair[1]]=el.value;placeState.shown=40;renderPlaceRows();});
 });
 var more=view.querySelector('#admMorePlaces');
 if(more)more.addEventListener('click',function(){placeState.shown+=40;renderPlaceRows();});
 var copy=view.querySelector('#admCopyMissing');
 if(copy)copy.addEventListener('click',function(){
  var text=filteredPlaces().map(function(x){
   return x.p.name+' — '+cityName(cityOfPlace(x.p))+' — '+(x.p.area||'')+' — الناقص: '+(x.missing.join('، ')||'لا شيء');
  }).join('\n');
  function done(){msg('نُسخت قائمة النقص الحالية ('+arNum(filteredPlaces().length)+' مكاناً).');}
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(done,function(){msg('تعذّر النسخ من المتصفح، جرّب تصدير CSV.',true);});
  else msg('النسخ غير متاح في هذا المتصفح، جرّب تصدير CSV.',true);
 });
 var exp=view.querySelector('#admExportCsv');
 if(exp)exp.addEventListener('click',function(){
  var rows=[['الاسم','المدينة','الحي','الفئة','السعر','الرقم','عدد الصور','إحداثيات','الناقص']];
  filteredPlaces().forEach(function(x){
   var p=x.p;
   rows.push([p.name,cityName(cityOfPlace(p)),p.area||'',catName(p.cat),p.price||'',p.phone||'',p.media?p.media.length:0,hasCoords(p)?p.lat+','+p.lng:'',x.missing.join('، ')]);
  });
  var csv='\ufeff'+rows.map(function(r){return r.map(function(c){return '"'+String(c==null?'':c).replace(/"/g,'""')+'"';}).join(',');}).join('\n');
  var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='hjz-admin-places.csv';a.click();
  setTimeout(function(){URL.revokeObjectURL(a.href);},1500);
  msg('تم تصدير قائمة الأماكن الحالية CSV.');
 });
 var claimsBox=view.querySelector('#admClaims');if(claimsBox)claimsBox.innerHTML=claimsHtml();
 var claimQ=view.querySelector('#admClaimQ'),claimStatus=view.querySelector('#admClaimStatus');
 function paintClaims(){if(claimsBox){claimsBox.innerHTML=claimsHtml();bindClaimButtons();}}
 if(claimQ)claimQ.addEventListener('input',function(){claimState.q=claimQ.value.trim();paintClaims();});
 if(claimStatus)claimStatus.addEventListener('change',function(){claimState.status=claimStatus.value;paintClaims();});
 function bindClaimButtons(){
  view.querySelectorAll('[data-adm-approve]').forEach(function(b){b.addEventListener('click',function(){decideClaim(b.getAttribute('data-adm-approve'),true,b);});});
  view.querySelectorAll('[data-adm-reject]').forEach(function(b){b.addEventListener('click',function(){decideClaim(b.getAttribute('data-adm-reject'),false,b);});});
 }
 bindClaimButtons();
 var ownersBox=view.querySelector('#admOwners');if(ownersBox)ownersBox.innerHTML=ownersHtml();
 var ownerQ=view.querySelector('#admOwnerQ');
 function bindOwnerButtons(){
  view.querySelectorAll('[data-adm-remove-owner]').forEach(function(b){
   b.addEventListener('click',function(){
    var place=b.getAttribute('data-adm-remove-owner');
    confirmBtn(b,'إلغاء اعتماد مالك '+place,function(){
     busy(b,true,'جارٍ الإلغاء…');
     rpc('hjz_admin_remove_owner',{p_place:place}).then(function(r){
      busy(b,false);
      if(r.error)return msg('تعذّر إلغاء اعتماد مالك '+place+'.',true);
      msg('أُلغي اعتماد مالك '+place+'.');loadAll(true);
     });
    });
   });
  });
 }
 if(ownerQ)ownerQ.addEventListener('input',function(){ownerState.q=ownerQ.value.trim();if(ownersBox)ownersBox.innerHTML=ownersHtml();bindOwnerButtons();});
 bindOwnerButtons();
 var reqBox=view.querySelector('#admRequests');if(reqBox)reqBox.innerHTML=requestsHtml();
 var reqQ=view.querySelector('#admReqQ'),reqStatus=view.querySelector('#admReqStatus');
 function bindReqButtons(){
  view.querySelectorAll('[data-adm-req-approve],[data-adm-req-reject]').forEach(function(b){
   b.addEventListener('click',function(){
    var approve=b.hasAttribute('data-adm-req-approve'),code=b.dataset.code,place=b.dataset.place;
    confirmBtn(b,approve?'تأكيد الحجز':'رفض الحجز وتحرير أيامه',function(){
     busy(b,true,approve?'جارٍ التأكيد…':'جارٍ الرفض…');
     rpc('hjz_admin_decide_booking',{p_code:code,p_place:place,p_approve:approve}).then(function(r){
      busy(b,false);
      if(r.error)return msg('تعذّر تنفيذ قرار الحجز من الخادم.',true);
      msg(approve?'تم تأكيد الحجز.':'رُفض الحجز وتحررت أيامه.');loadAll(true);
     });
    });
   });
  });
 }
 function paintReq(){if(reqBox){reqBox.innerHTML=requestsHtml();bindReqButtons();}}
 if(reqQ)reqQ.addEventListener('input',function(){requestState.q=reqQ.value.trim();paintReq();});
 if(reqStatus)reqStatus.addEventListener('change',function(){requestState.status=reqStatus.value;paintReq();});
 bindReqButtons();
 var editorQ=view.querySelector('#admEditorQ'),sel=view.querySelector('#admPlace');
 if(editorQ&&sel)editorQ.addEventListener('input',function(){sel.innerHTML=editorOptions(editorQ.value.trim());if(sel.value){editorPlace=sel.value;fillEditor();}});
 if(sel)sel.addEventListener('change',fillEditor);
 ['#admWeekday','#admThursday','#admWeekend','#admDeposit','#admNotes','#admPhotos'].forEach(function(id){
  var el=view.querySelector(id);
  if(el)el.addEventListener('input',function(){editorDirty=true;paintDirty();});
 });
 fillEditor();
 var save=view.querySelector('#admSave');if(save)save.addEventListener('click',function(){savePlace(save);});
 var block=view.querySelector('#admBlockBtn');if(block)block.addEventListener('click',function(){blockDay(true,block);});
 var unblock=view.querySelector('#admUnblockBtn');if(unblock)unblock.addEventListener('click',function(){blockDay(false,unblock);});
 var availBox=view.querySelector('#admAvail');if(availBox)availBox.innerHTML=availHtml();
 var availQ=view.querySelector('#admAvailQ'),availStatus=view.querySelector('#admAvailStatus');
 function paintAvail(){if(availBox)availBox.innerHTML=availHtml();}
 if(availQ)availQ.addEventListener('input',function(){availState.q=availQ.value.trim();paintAvail();});
 if(availStatus)availStatus.addEventListener('change',function(){availState.status=availStatus.value;paintAvail();});
 view.querySelectorAll('[data-adm-delete-review]').forEach(function(b){
  b.addEventListener('click',function(){
   confirmBtn(b,'حذف التقييم نهائياً',function(){
    busy(b,true,'جارٍ الحذف…');
    rpc('hjz_admin_delete_review',{p_id:b.getAttribute('data-adm-delete-review')}).then(function(r){
     busy(b,false);
     if(r.error)return msg('تعذّر حذف التقييم من الخادم.',true);
     msg('حُذف التقييم.');loadAll(true);
    });
   });
  });
 });
}
if(createEntryAndView()){
 watchSession();
 document.querySelectorAll('#capsule button[data-view="account"]').forEach(function(b){
  b.addEventListener('click',function(){if(adminOpenSaved())setTimeout(function(){openAdmin(null);},90);});
 });
 if(adminOpenSaved())setTimeout(function(){openAdmin(null);},60);
}
})();
