import { supabase, requireLuxAdmin } from './luxwear-supabase.js';
const session = await requireLuxAdmin();
if(session){
 const $=id=>id.startsWith('#')||id.startsWith('[')?document.querySelector(id):document.getElementById(id);
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const msg=(id,s)=>{if($(id))$(id).textContent=s};
 let care=[],editingCare=null,hours=[],contents=[],policy=null,settings=[];
 async function loadCare(){
  msg('careNotice','جارٍ تحميل تعليمات العناية...');
  const {data,error}=await supabase.from('care_guides').select('*').order('code');
  if(error){msg('careNotice','تعذر التحميل. تحقق من صلاحيات RLS لجدول care_guides.');console.error(error);return}
  care=data||[];renderCare();
 }
 function renderCare(){
  const q=($('careSearch')?.value||'').trim().toLowerCase();
  const filtered=care.filter(x=>(String(x.code||'')+' '+String(x.product_name||'')+' '+String(x.material||'')).toLowerCase().includes(q));
  const active=care.filter(x=>x.is_active).length;
  msg('careTotal',care.length.toLocaleString('en-US'));
  msg('careActive',active.toLocaleString('en-US'));
  msg('careInactive',(care.length-active).toLocaleString('en-US'));
  $('careCards').innerHTML=filtered.map(x=>{
   const name=esc(x.product_name||'منتج بدون اسم'),material=esc(x.material||'الخامة غير محددة');
   const summary=esc((x.washing_instructions||'لم تتم إضافة تعليمات الغسيل بعد.').slice(0,125));
   const changed=x.updated_at||x.created_at;
   const changedLabel=changed?new Date(changed).toLocaleString('ar-EG',{dateStyle:'medium',timeStyle:'short'}):'غير متاح';
   return '<article class="care-item"><div class="care-item-top"><span class="care-code">'+esc(x.code)+'</span><span class="care-status '+(x.is_active?'':'off')+'">'+(x.is_active?'منشور':'مسودة / متوقف')+'</span></div><h4>'+name+'</h4><div class="care-material">'+material+'</div><div class="care-item-desc">'+summary+'</div><small class="care-item-updated">آخر تحديث: '+esc(changedLabel)+'</small><div class="care-item-bottom"><span class="care-item-langs">'+'تعليمات بالعربية والإنجليزية'+'</span><div class="care-item-actions"><button type="button" data-care-edit="'+esc(x.id)+'">تعديل</button><button type="button" data-care-preview="'+esc(x.id)+'">معاينة</button><button type="button" class="delete" data-care-delete="'+esc(x.id)+'">حذف</button></div></div></article>';
  }).join('')||'<div class="care-empty">'+(q?'لا توجد أكواد تطابق البحث.':'لا توجد أكواد عناية مسجلة حتى الآن.')+'</div>';
  $('careCards').querySelectorAll('[data-care-edit]').forEach(b=>b.onclick=()=>openCare(care.find(x=>x.id===b.dataset.careEdit)));
  $('careCards').querySelectorAll('[data-care-delete]').forEach(b=>b.onclick=async()=>{
   const row=care.find(x=>x.id===b.dataset.careDelete);if(!row)return;
   const accepted=await confirmCareAction('تأكيد حذف الكود','هل أنت متأكد من حذف كود العناية '+row.code+'؟\nلا يمكن التراجع عن الحذف.','حذف الكود',true);
   if(!accepted)return;
   b.disabled=true;const {error}=await supabase.from('care_guides').delete().eq('id',row.id);
   if(error){msg('careNotice','تعذر حذف الكود: '+error.message);console.error(error);b.disabled=false;return}
   msg('careNotice','تم حذف كود العناية '+row.code+'.');await loadCare();
  });
 }
 let careConfirmResolve=null,careMessageLock=false;
 function confirmCareAction(title,description,confirmLabel='تأكيد',danger=false){
  $('careConfirmTitle').textContent=title;
  $('careConfirmText').textContent=description;
  $('careConfirmOk').textContent=confirmLabel;
  $('careConfirmOk').classList.remove('message-ok');
  $('careConfirmOk').classList.toggle('danger',danger);
  $('careConfirmIcon').textContent=danger?'!':'✓';
  $('careConfirmCancel').style.display='';
  $('careConfirmOk').style.flex='1';
  $('careConfirmModal').style.display='flex';
  return new Promise(resolve=>{careConfirmResolve=resolve;});
 }
 function showCareMessage(title,description,danger=true){
  $('careConfirmTitle').textContent=title;
  $('careConfirmText').textContent=description;
  $('careConfirmIcon').textContent=danger?'!':'i';
  $('careConfirmOk').textContent='حسنًا';
  $('careConfirmOk').classList.remove('danger');
  $('careConfirmOk').classList.add('message-ok');
  $('careConfirmCancel').style.display='none';
  $('careConfirmOk').style.flex='1 1 100%';
  careConfirmResolve=null;
  careMessageLock=true;
  $('careEditor').inert=true;
  const focused=document.activeElement;
  if(focused&&focused!==document.body&&typeof focused.blur==='function')focused.blur();
  $('careConfirmModal').style.display='flex';
 }
 function closeCareConfirm(result){
  $('careConfirmModal').style.display='none';
  if(careMessageLock){careMessageLock=false;$('careEditor').inert=false;}
  if(careConfirmResolve){const resolve=careConfirmResolve;careConfirmResolve=null;resolve(result);}
 }
 $('careConfirmOk').onclick=()=>closeCareConfirm(true);
 $('careConfirmCancel').onclick=()=>closeCareConfirm(false);
 $('careConfirmModal').addEventListener('click',event=>{if(event.target===$('careConfirmModal')&&!careMessageLock)closeCareConfirm(false)});
 const careFields={cgCode:'code',cgName:'product_name',cgMaterial:'material',cgWash:'washing_instructions',cgDry:'drying_instructions',cgIron:'ironing_instructions',cgWarnings:'warnings',cgNameEn:'product_name_en',cgMaterialEn:'material_en',cgWashEn:'washing_instructions_en',cgDryEn:'drying_instructions_en',cgIronEn:'ironing_instructions_en',cgWarningsEn:'warnings_en'};
 function setCareLanguage(language){
  const english=language==='en';
  $('careArabicFields').hidden=english;$('careEnglishFields').hidden=!english;
  $('careArabicTab').classList.toggle('active',!english);$('careEnglishTab').classList.toggle('active',english);
  $('careArabicTab').setAttribute('aria-selected',String(!english));$('careEnglishTab').setAttribute('aria-selected',String(english));
 }
 function validateCareTranslations(){
  const pairs=[
   ['cgName','cgNameEn','اسم المنتج','Product name'],
   ['cgMaterial','cgMaterialEn','الخامة','Material'],
   ['cgWash','cgWashEn','تعليمات الغسيل والتنظيف','Washing & cleaning instructions'],
   ['cgDry','cgDryEn','تعليمات التجفيف','Drying instructions'],
   ['cgIron','cgIronEn','تعليمات الكي','Ironing instructions'],
   ['cgWarnings','cgWarningsEn','التحذيرات والملاحظات','Warnings & notes']
  ];
  const missing=[];
  pairs.forEach(([ar,en,arName,enName])=>{
   const a=$(ar).value.trim(),e=$(en).value.trim();
   if(a&&!e)missing.push('خانة "'+enName+'" بالإنجليزية فارغة، برجاء إدخالها.');
   if(e&&!a)missing.push('خانة "'+arName+'" بالعربية فارغة، برجاء إدخالها.');
  });
  if(!$('cgCode').value.trim())missing.unshift('كود العناية فارغ، برجاء إدخاله.');
  if(!$('cgName').value.trim()&&!$('cgNameEn').value.trim())missing.push('اسم المنتج مطلوب بالعربية والإنجليزية.');
  const box=$('careValidation');
  box.hidden=true;box.textContent='';
  if(missing.length){
   showCareMessage('لا يمكن حفظ التعليمات','يرجى استكمال الخانات التالية قبل الحفظ:\n\n'+missing.map((x,i)=>(i+1)+'. '+x).join('\n'),true);
   return false;
  }
  return true;
 }
 $('careArabicTab').onclick=()=>setCareLanguage('ar');
 $('careEnglishTab').onclick=()=>setCareLanguage('en');
 function openCare(row){
  editingCare=row||null;
  Object.entries(careFields).forEach(([id,key])=>$(id).value=row?.[key]||'');
  $('cgActive').checked=row?.is_active??true;
  $('careValidation').hidden=true;$('careValidation').textContent='';
  setCareLanguage('ar');
  $('careEditor').style.setProperty('display','flex','important');
  $('careEditorTitle').textContent=row?'تعديل تعليمات العناية':'إضافة كود عناية جديد';
  $('careEditor').scrollTop=0;
  if(!window.matchMedia('(pointer: coarse)').matches)$('cgCode').focus();
 }
 function closeCare(){$('careEditor').style.setProperty('display','none','important')}
 $('careNew').addEventListener('click',event=>{event.preventDefault();event.stopPropagation();openCare(null);});
 $('careCancel').onclick=closeCare;
 $('careClose').onclick=closeCare;
 $('careEditor').addEventListener('click',event=>{if(event.target===$('careEditor'))closeCare()});
 $('careSearch').oninput=renderCare;
 $('careSave').onclick=async()=>{
  if(!validateCareTranslations())return;
  const row={};Object.entries(careFields).forEach(([id,key])=>row[key]=$(id).value.trim());
  row.code=row.code.toUpperCase();
  row.is_active=$('cgActive').checked;
  let duplicateQuery=supabase.from('care_guides').select('id').ilike('code',row.code);
  if(editingCare)duplicateQuery=duplicateQuery.neq('id',editingCare.id);
  const {data:duplicates,error:duplicateError}=await duplicateQuery.limit(1);
  if(duplicateError){showCareMessage('تعذر التحقق من الكود','حدثت مشكلة أثناء التأكد من أن الكود غير مستخدم.\nبرجاء المحاولة مرة أخرى.',true);console.error(duplicateError);return;}
  if(duplicates?.length){
   showCareMessage('كود العناية مستخدم بالفعل','الكود "'+row.code+'" مسجل من قبل.\nبرجاء إدخال كود مختلف للمتابعة.',true);
   $('cgCode').focus();return;
  }
  const actionName=editingCare?'تعديل تعليمات العناية':'إضافة كود عناية جديد';
  const publishState=row.is_active?'نشر الكود وإتاحته للعملاء':'حفظ الكود كمسودة دون إظهاره للعملاء';
  const accepted=await confirmCareAction('تأكيد '+(editingCare?'التعديل':'الإضافة'),actionName+' للكود '+row.code+'؟\n'+publishState+'.',row.is_active?'تأكيد النشر':'حفظ كمسودة',false);
  if(!accepted)return;
  const btn=$('careSave');btn.disabled=true;btn.textContent='جارٍ الحفظ...';
  const res=editingCare?await supabase.from('care_guides').update(row).eq('id',editingCare.id):await supabase.from('care_guides').insert(row);
  if(res.error){msg('careNotice','فشل الحفظ: '+res.error.message);console.error(res.error);btn.disabled=false;btn.textContent='حفظ التعليمات';return}
  msg('careNotice','تم حفظ تعليمات العناية بنجاح.');closeCare();await loadCare();
  btn.disabled=false;btn.textContent='حفظ التعليمات';
 };
 let hoursConfig={weekly:[],specials:[],manualClosed:false,closedMessageAr:'نعتذر، المتجر مغلق مؤقتًا.',messages:{ar:{open:'المتجر مفتوح الآن، أهلاً وسهلاً بك ♥️',soon:'يغلق عند',closed:'المتجر مغلق الآن، في انتظارك غداً يا صديقي ♥️'},en:{open:'We are open now. Welcome! ♥️',soon:'Closes at',closed:'We are currently closed. See you tomorrow! ♥️'}}};
 let selectedHourDay=6,hoursEditMode=false,hoursMessageEditMode=false,hoursStatusEditMode=false,hoursConfirmResolve=null;
 let hoursSavedDaySnapshots={},hoursAcknowledgedDaySnapshots={};
 const hoursDaySnapshot=d=>JSON.stringify(hoursConfig.weekly[d]||null);
 function captureSavedHoursDays(){hoursSavedDaySnapshots={};hoursAcknowledgedDaySnapshots={};for(let d=0;d<7;d++)hoursSavedDaySnapshots[d]=hoursDaySnapshot(d)}
 const hoursDayOrder=[6,0,1,2,3,4,5],hoursDayNames=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
 const hoursConfirm=(title,description,confirmLabel='تأكيد',danger=false)=>new Promise(resolve=>{msg('hoursConfirmTitle',title);msg('hoursConfirmText',description);msg('hoursConfirmOk',confirmLabel);$('hoursConfirmIcon').textContent=danger?'!':'✓';$('hoursConfirmOk').classList.toggle('danger',danger);$('hoursConfirmModal').classList.add('open');hoursConfirmResolve=resolve});
 function closeHoursConfirm(result){$('hoursConfirmModal').classList.remove('open');if(hoursConfirmResolve){const r=hoursConfirmResolve;hoursConfirmResolve=null;r(result)}}
 $('hoursConfirmOk').onclick=()=>closeHoursConfirm(true);$('hoursConfirmCancel').onclick=()=>closeHoursConfirm(false);$('hoursConfirmClose').onclick=()=>closeHoursConfirm(false);
 $('hoursConfirmModal').addEventListener('click',e=>{if(e.target===$('hoursConfirmModal'))closeHoursConfirm(false)});
 function hoursTimeLabel(value){if(!value)return'—';const [h,m]=value.split(':').map(Number);const suffix=h<12?'ص':'م';return (h%12||12)+':'+String(m).padStart(2,'0')+' '+suffix}
 function hoursDefaultConfig(rows){const weekly=Array.from({length:7},(_,d)=>({day:d,closed:true,periods:[]}));(rows||[]).forEach(r=>{const d=Number(r.day_of_week);if(d>=0&&d<=6)weekly[d]={day:d,closed:!!r.is_closed,periods:r.is_closed?[]:[{from:String(r.open_time||'12:00').slice(0,5),to:String(r.close_time||'00:30').slice(0,5)}]}});return{weekly,specials:[],manualClosed:false,manualCloseFrom:'',manualCloseTo:'',settings:{autoRefresh:true,handleOvernight:true,highlightToday:true,refreshAfterPublish:true},changeLog:[],closedMessageAr:'نعتذر، المتجر مغلق مؤقتًا.',messages:{ar:{open:'المتجر مفتوح الآن، أهلاً وسهلاً بك ♥️',soon:'يغلق عند',closed:'المتجر مغلق الآن، في انتظارك غداً يا صديقي ♥️'},en:{open:'We are open now. Welcome! ♥️',soon:'Closes at',closed:'We are currently closed. See you tomorrow! ♥️'}}}}
 function renderHoursStats(){const working=hoursConfig.weekly.filter(d=>!d.closed&&d.periods.length).length;msg('hoursWorkingDays',working);msg('hoursHolidayCount',hoursConfig.specials.length);msg('hoursStoreState',hoursConfig.manualClosed?'مغلق مؤقتًا':'وفق الجدول')}
 let hoursDayDraft=null;
 function renderHoursDays(){const grid=$('hoursDayGrid');grid.innerHTML=hoursDayOrder.map(d=>{const x=hoursConfig.weekly[d]||{closed:true,periods:[]},periodText=x.closed?'إجازة':x.periods.map(p=>hoursTimeLabel(p.from)+' – '+hoursTimeLabel(p.to)).join(' / ');return '<article class="hours-day-card '+(d===selectedHourDay?'selected':'')+'" data-hours-day-card="'+d+'"><div class="hours-day-info"><strong>'+esc(hoursDayNames[d])+'</strong><small>'+esc(periodText||'لا توجد فترة')+'</small><span class="hours-day-badge '+(x.closed?'off':'')+'">'+(x.closed?'إجازة':'مفتوح')+'</span></div><button type="button" class="hours-day-edit" data-hours-edit-day="'+d+'">تعديل</button></article>'}).join('');grid.querySelectorAll('[data-hours-edit-day]').forEach(b=>b.onclick=async()=>{const d=Number(b.dataset.hoursEditDay);if(d!==selectedHourDay){const currentSnapshot=hoursDaySnapshot(selectedHourDay),savedSnapshot=hoursSavedDaySnapshots[selectedHourDay],acknowledgedSnapshot=hoursAcknowledgedDaySnapshots[selectedHourDay];const hasUnsavedChanges=currentSnapshot!==savedSnapshot,alreadyConfirmed=hasUnsavedChanges&&currentSnapshot===acknowledgedSnapshot;if(hasUnsavedChanges&&!alreadyConfirmed){const ok=await hoursConfirm('تأكيد الانتقال إلى يوم آخر','يوجد تعديل غير محفوظ في يوم '+hoursDayNames[selectedHourDay]+'. هل تريد الانتقال مع الاحتفاظ بالتعديل لحين الحفظ النهائي؟','متابعة');if(!ok)return;hoursAcknowledgedDaySnapshots[selectedHourDay]=currentSnapshot}selectedHourDay=d}renderHoursDays();openHoursDayEditor()})}
 function openHoursDayEditor(){const day=hoursConfig.weekly[selectedHourDay]||{day:selectedHourDay,closed:true,periods:[]};hoursDayDraft={day:selectedHourDay,closed:!!day.closed,periods:(day.periods||[]).map(p=>({...p}))};msg('hoursDayModalTitle','تعديل مواعيد يوم '+hoursDayNames[selectedHourDay]);renderHoursDayDraft();$('hoursDayModal').classList.add('open')}
 function closeHoursDayEditor(){hoursDayDraft=null;$('hoursDayModal').classList.remove('open')}
 function renderHoursDayDraft(){if(!hoursDayDraft)return;$('hoursDayClosed').checked=hoursDayDraft.closed;$('hoursDayAddPeriod').disabled=hoursDayDraft.closed;const box=$('hoursDayModalPeriods');box.innerHTML=hoursDayDraft.closed?'<div class="hours-hint">هذا اليوم محدد كإجازة، ولن تظهر له فترات عمل.</div>':hoursDayDraft.periods.map((p,i)=>'<div class="hours-period"><div class="hours-period-top"><span>الفترة '+(i+1)+'</span><button type="button" class="btn" data-day-draft-delete="'+i+'">حذف الفترة</button></div><div class="hours-form-grid"><label>من<input type="time" data-day-draft-from="'+i+'" value="'+esc(p.from)+'"></label><label>إلى<input type="time" data-day-draft-to="'+i+'" value="'+esc(p.to)+'"></label></div></div>').join('')||'<div class="hours-hint">لا توجد فترات عمل. أضف فترة جديدة.</div>';
 box.querySelectorAll('[data-day-draft-from]').forEach(input=>input.onchange=()=>{hoursDayDraft.periods[Number(input.dataset.dayDraftFrom)].from=input.value});
 box.querySelectorAll('[data-day-draft-to]').forEach(input=>input.onchange=()=>{hoursDayDraft.periods[Number(input.dataset.dayDraftTo)].to=input.value});
 box.querySelectorAll('[data-day-draft-delete]').forEach(button=>button.onclick=async()=>{const i=Number(button.dataset.dayDraftDelete),ok=await hoursConfirm('تأكيد حذف الفترة','هل تريد حذف فترة العمل رقم '+(i+1)+' من يوم '+hoursDayNames[selectedHourDay]+'؟','حذف الفترة',true);if(!ok)return;hoursDayDraft.periods.splice(i,1);renderHoursDayDraft()});
 }
 $('hoursDayClosed').onchange=async e=>{const checked=e.target.checked;const accepted=await hoursConfirm(checked?'تأكيد تحديد اليوم إجازة':'تأكيد إلغاء إجازة اليوم',checked?'سيتم اعتبار يوم '+hoursDayNames[selectedHourDay]+' إجازة وحذف فترات العمل من مسودة هذا اليوم. هل تريد المتابعة؟':'سيعود يوم '+hoursDayNames[selectedHourDay]+' إلى جدول العمل. هل تريد المتابعة؟',checked?'تحديد إجازة':'إلغاء الإجازة',checked);if(!accepted){e.target.checked=!checked;return}hoursDayDraft.closed=checked;if(checked)hoursDayDraft.periods=[];renderHoursDayDraft()};
 $('hoursDayAddPeriod').onclick=async()=>{if(!hoursDayDraft)return;const ok=await hoursConfirm('تأكيد إضافة فترة','هل تريد إضافة فترة عمل جديدة إلى يوم '+hoursDayNames[selectedHourDay]+'؟','إضافة الفترة');if(!ok)return;hoursDayDraft.closed=false;hoursDayDraft.periods.push({from:'16:00',to:'22:00'});renderHoursDayDraft()};
 $('hoursDaySave').onclick=async()=>{if(!hoursDayDraft)return;if(!hoursDayDraft.closed){if(!hoursDayDraft.periods.length){msg('hoursNotice','أضف فترة عمل واحدة على الأقل أو حدد اليوم إجازة.');return}for(const p of hoursDayDraft.periods){if(!p.from||!p.to||p.from===p.to){msg('hoursNotice','تأكد من صحة أوقات الفتح والإغلاق.');return}}}const ok=await hoursConfirm('تأكيد حفظ اليوم','سيتم حفظ تعديلات يوم '+hoursDayNames[selectedHourDay]+' ضمن التغييرات غير المنشورة. هل تريد المتابعة؟','حفظ اليوم');if(!ok)return;hoursConfig.weekly[selectedHourDay]={day:selectedHourDay,closed:hoursDayDraft.closed,periods:hoursDayDraft.closed?[]:hoursDayDraft.periods.map(p=>({...p}))};hoursAcknowledgedDaySnapshots[selectedHourDay]=hoursDaySnapshot(selectedHourDay);closeHoursDayEditor();renderHoursDays();msg('hoursNotice','تم حفظ تعديلات اليوم مؤقتًا. اضغط «حفظ جميع التعديلات» لتطبيقها على الموقع.')};
 $('hoursDayCancel').onclick=()=>closeHoursDayEditor();$('hoursDayModalClose').onclick=()=>closeHoursDayEditor();
 
 
 function renderHoursEditor(){renderHoursDays()}
 function renderHoursSpecials(){const list=$('hoursHolidayList');list.innerHTML=hoursConfig.specials.length?hoursConfig.specials.map((x,i)=>'<article class="hours-holiday-item"><div><strong>'+esc(x.name)+'</strong><small>'+esc(x.from)+' — '+esc(x.to)+' · '+(x.type==='closed'?'إغلاق كامل':'مواعيد مختلفة')+(x.type==='custom'?' · '+esc(x.open)+' – '+esc(x.close):'')+'</small></div><button type="button" class="btn" data-hours-delete-special="'+i+'">حذف</button></article>').join(''):'<div class="empty">لا توجد مناسبات أو إجازات استثنائية مسجلة.</div>';list.querySelectorAll('[data-hours-delete-special]').forEach(b=>b.onclick=async()=>{const i=Number(b.dataset.hoursDeleteSpecial),x=hoursConfig.specials[i],ok=await hoursConfirm('تأكيد حذف الاستثناء','هل تريد حذف "'+x.name+'" من قائمة الإجازات والمناسبات؟','حذف الاستثناء',true);if(!ok)return;hoursConfig.specials.splice(i,1);renderHoursSpecials();renderHoursStats()})}
 function renderHoursHistory(){const list=$('hoursHistoryList');const entries=Array.isArray(hoursConfig.changeLog)?hoursConfig.changeLog:[];list.innerHTML=entries.length?entries.map(x=>'<article class="hours-history-item"><div><strong>'+esc(x.action||'تحديث مواعيد العمل')+'</strong><small>'+esc(x.details||'تم حفظ إعدادات المتجر.')+'</small></div><time>'+esc(x.at||'')+'</time></article>').join(''):'<div class="empty">لا توجد تعديلات مسجلة حتى الآن.</div>'}
 function renderHoursConfig(){renderHoursStats();renderHoursDays();renderHoursEditor();renderHoursSpecials();$('hoursManualClose').checked=!!hoursConfig.manualClosed;$('hoursManualCloseFrom').value=hoursConfig.manualCloseFrom||'';$('hoursManualCloseTo').value=hoursConfig.manualCloseTo||'';$('hoursClosedMessage').value=hoursConfig.closedMessageAr||'';const settings=hoursConfig.settings||{};$('hoursSettingAutoRefresh').checked=settings.autoRefresh!==false;$('hoursSettingOvernight').checked=settings.handleOvernight!==false;$('hoursSettingHighlightToday').checked=settings.highlightToday!==false;$('hoursSettingRefreshAfterPublish').checked=settings.refreshAfterPublish!==false;const m=hoursConfig.messages||{};const ar=m.ar||{},en=m.en||{};$('hoursMsgOpenAr').value=ar.open||'';$('hoursMsgSoonAr').value=ar.soon||'';$('hoursMsgClosedAr').value=ar.closed||'';$('hoursMsgOpenEn').value=en.open||'';$('hoursMsgSoonEn').value=en.soon||'';$('hoursMsgClosedEn').value=en.closed||'';renderHoursHistory()}
 async function loadHours(){msg('hoursNotice','جارٍ تحميل المواعيد...');const {data,error}=await supabase.from('store_hours').select('*').order('day_of_week');if(error){msg('hoursNotice','تعذر تحميل المواعيد. تحقق من صلاحيات RLS لجدول store_hours.');console.error(error);return}hours=data||[];let configRow=null;try{const result=await supabase.from('site_settings').select('setting_value').eq('setting_key','store_hours_advanced').maybeSingle();if(result.error)console.warn('Advanced hours settings unavailable; using weekly store_hours.',result.error);else configRow=result.data}catch(e){console.warn(e)}if(configRow?.setting_value){try{const parsed=JSON.parse(configRow.setting_value);hoursConfig={...hoursDefaultConfig(hours),...parsed};if(!Array.isArray(hoursConfig.weekly)||hoursConfig.weekly.length!==7)hoursConfig=hoursDefaultConfig(hours)}catch(e){console.error('Invalid advanced hours configuration',e);hoursConfig=hoursDefaultConfig(hours)}}else hoursConfig=hoursDefaultConfig(hours);captureSavedHoursDays();renderHoursConfig();msg('hoursNotice','تم تحميل مواعيد العمل وإعداداتها.') }

 $('hoursCopyDay').onclick=async()=>{const ok=await hoursConfirm('تأكيد نسخ المواعيد','سيتم استبدال مواعيد باقي الأيام بمواعيد يوم '+hoursDayNames[selectedHourDay]+'. هل تريد المتابعة؟','نسخ المواعيد',true);if(!ok)return;const source=hoursConfig.weekly[selectedHourDay];hoursConfig.weekly.forEach((d,i)=>{if(i!==selectedHourDay)hoursConfig.weekly[i]={day:i,closed:source.closed,periods:source.periods.map(p=>({...p}))}});renderHoursConfig();msg('hoursNotice','تم نسخ المواعيد داخل المعاينة الحالية. احفظ لتطبيقها.')};
 $('hoursHolidayType').onchange=()=>{$('hoursHolidayCustom').hidden=$('hoursHolidayType').value!=='custom'};
 $('hoursAddHoliday').onclick=async()=>{const name=$('hoursHolidayName').value.trim(),from=$('hoursHolidayFrom').value,to=$('hoursHolidayTo').value,type=$('hoursHolidayType').value,open=$('hoursHolidayOpen').value,close=$('hoursHolidayClose').value;if(!name||!from||!to||to<from){msg('hoursNotice','أدخل اسم المناسبة وتاريخ بداية ونهاية صحيحين.');return}if(type==='custom'&&(!open||!close||open===close)){msg('hoursNotice','حدد وقت افتتاح وإغلاق صحيحين للمناسبة.');return}const ok=await hoursConfirm('تأكيد إضافة المناسبة','هل تريد إضافة "'+name+'" إلى المواعيد الاستثنائية؟','إضافة المناسبة');if(!ok)return;hoursConfig.specials.push({name,from,to,type,open:type==='custom'?open:null,close:type==='custom'?close:null});$('hoursHolidayName').value='';renderHoursSpecials();renderHoursStats();msg('hoursNotice','أضيف الاستثناء إلى القائمة. احفظ لتطبيقه.')};
 $('hoursManualClose').onchange=async e=>{const checked=e.target.checked,ok=await hoursConfirm(checked?'تأكيد إغلاق المتجر مؤقتًا':'تأكيد إلغاء الإغلاق المؤقت',checked?'سيتم إظهار المتجر كمغلق مؤقتًا على الموقع. هل تريد المتابعة؟':'سيعود الموقع إلى عرض الحالة حسب جدول العمل. هل تريد المتابعة؟',checked?'إغلاق المتجر':'إلغاء الإغلاق',checked);if(!ok){e.target.checked=!checked;return}hoursConfig.manualClosed=checked;renderHoursStats()};
 $('hoursManualCloseFrom').onchange=e=>{hoursConfig.manualCloseFrom=e.target.value};
 $('hoursManualCloseTo').onchange=e=>{hoursConfig.manualCloseTo=e.target.value};
 ['hoursSettingAutoRefresh','hoursSettingOvernight','hoursSettingHighlightToday','hoursSettingRefreshAfterPublish'].forEach(id=>$(id).onchange=()=>{hoursConfig.settings=hoursConfig.settings||{};hoursConfig.settings.autoRefresh=$('hoursSettingAutoRefresh').checked;hoursConfig.settings.handleOvernight=$('hoursSettingOvernight').checked;hoursConfig.settings.highlightToday=$('hoursSettingHighlightToday').checked;hoursConfig.settings.refreshAfterPublish=$('hoursSettingRefreshAfterPublish').checked});
 $('hoursCustomerPreview').onclick=()=>window.open('../business-hours.html','_blank','noopener');
 $('hoursHistoryRefresh').onclick=renderHoursHistory;
 $('hoursEditStatus').onclick=async()=>{const ok=await hoursConfirm('تأكيد تعديل رسالة الإغلاق','هل تريد تفعيل تعديل رسالة الإغلاق المؤقت؟','تعديل الرسالة');if(!ok)return;$('hoursClosedMessage').disabled=false;$('hoursClosedMessage').focus()};
 $('hoursEditMessages').onclick=async()=>{const ok=await hoursConfirm('تأكيد تعديل رسائل الموقع','هل تريد فتح حقول تعديل الرسائل التي تظهر للعملاء؟','فتح التعديل');if(!ok)return;hoursMessageEditMode=true;['hoursMsgOpenAr','hoursMsgSoonAr','hoursMsgClosedAr','hoursMsgOpenEn','hoursMsgSoonEn','hoursMsgClosedEn'].forEach(id=>$(id).disabled=false);$('hoursEditMessages').textContent='تم تفعيل التعديل'};
 $('hoursSaveAll').onclick=async()=>{const ok=await hoursConfirm('تأكيد حفظ جميع التعديلات','سيتم حفظ جدول الأسبوع والإجازات الاستثنائية وحالة المتجر ورسائل الموقع. هل تريد تطبيق التغييرات على الموقع؟','حفظ ونشر التعديلات');if(!ok)return;
  for(const d of hoursConfig.weekly){if(!d.closed){if(!d.periods.length){msg('hoursNotice','لا يمكن حفظ '+hoursDayNames[d.day]+' دون فترة عمل. أضف فترة أو حدد اليوم إجازة.');return}for(const p of d.periods){if(!p.from||!p.to||p.from===p.to){msg('hoursNotice','تأكد من صحة أوقات الفتح والإغلاق في يوم '+hoursDayNames[d.day]+'.');return}}}}
  hoursConfig.closedMessageAr=$('hoursClosedMessage').value.trim();hoursConfig.manualCloseFrom=$('hoursManualCloseFrom').value;hoursConfig.manualCloseTo=$('hoursManualCloseTo').value;hoursConfig.settings={autoRefresh:$('hoursSettingAutoRefresh').checked,handleOvernight:$('hoursSettingOvernight').checked,highlightToday:$('hoursSettingHighlightToday').checked,refreshAfterPublish:$('hoursSettingRefreshAfterPublish').checked};hoursConfig.messages={ar:{open:$('hoursMsgOpenAr').value.trim(),soon:$('hoursMsgSoonAr').value.trim(),closed:$('hoursMsgClosedAr').value.trim()},en:{open:$('hoursMsgOpenEn').value.trim(),soon:$('hoursMsgSoonEn').value.trim(),closed:$('hoursMsgClosedEn').value.trim()}};
  if(hoursConfig.manualClosed&&hoursConfig.manualCloseFrom&&hoursConfig.manualCloseTo&&new Date(hoursConfig.manualCloseTo)<=new Date(hoursConfig.manualCloseFrom)){msg('hoursNotice','تاريخ نهاية الإغلاق المؤقت يجب أن يكون بعد تاريخ البداية.');return}
  hoursConfig.changeLog=Array.isArray(hoursConfig.changeLog)?hoursConfig.changeLog:[];hoursConfig.changeLog.unshift({action:'نشر تحديث مواعيد العمل',details:'تم حفظ الجدول الأسبوعي والإجازات وحالة المتجر ورسائل الموقع والإعدادات.',at:new Date().toLocaleString('ar-EG')});hoursConfig.changeLog=hoursConfig.changeLog.slice(0,50);renderHoursHistory();
  const saveButton=$('hoursSaveAll');saveButton.disabled=true;saveButton.textContent='جارٍ الحفظ...';
  const {error:advancedError}=await supabase.from('site_settings').upsert({setting_key:'store_hours_advanced',setting_value:JSON.stringify(hoursConfig)},{onConflict:'setting_key'});
  if(advancedError){msg('hoursNotice','تعذر حفظ الإعدادات المتقدمة: '+advancedError.message+' — لم يتم تأكيد نشر التغييرات.');console.error(advancedError);saveButton.disabled=false;saveButton.textContent='حفظ جميع التعديلات';return}
  let failed=null;for(const d of hoursConfig.weekly){const first=d.periods[0]||{};const {error}=await supabase.from('store_hours').update({is_closed:d.closed,open_time:d.closed?null:first.from,close_time:d.closed?null:first.to}).eq('day_of_week',Number(d.day));if(error){failed=error;break}}
  if(failed){msg('hoursNotice','تم حفظ الإعدادات المتقدمة، لكن تعذر تحديث جدول المواعيد الأساسي: '+failed.message);console.error(failed)}else{captureSavedHoursDays();msg('hoursNotice','تم حفظ جميع الإعدادات بنجاح. يتم تحديث الموقع من قاعدة البيانات.');}
  saveButton.disabled=false;saveButton.textContent='حفظ جميع التعديلات';hoursEditMode=false;renderHoursEditor();renderHoursStats();
 };
 rootHoursTabs();
 function rootHoursTabs(){document.querySelectorAll('[data-hours-tab]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-hours-tab]').forEach(x=>x.classList.toggle('active',x===b));document.querySelectorAll('[data-hours-panel]').forEach(x=>x.classList.toggle('active',x.dataset.hoursPanel===b.dataset.hoursTab))})}
 $('hoursClosedMessage').disabled=true;
 await loadHours();
 async function loadContent(){const {data,error}=await supabase.from('luxwear_content').select('*').order('content_key');if(error){msg('contentNotice','تعذر تحميل المحتوى. تحقق من RLS.');console.error(error);return}contents=data||[];$('contentSelect').innerHTML='<option value="">اختر الصفحة</option>'+contents.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.content_key)+' — '+esc(x.title)+'</option>').join('');$('contentSelect').onchange=()=>{const x=contents.find(r=>r.id===$('contentSelect').value);if(!x){$('contentEditor').style.display='none';return}$('contentTitle').value=x.title||'';$('contentPayload').value=JSON.stringify(x.payload??{},null,2);$('contentPublished').checked=!!x.is_published;$('contentEditor').style.display='block'};msg('contentNotice','تم تحميل '+contents.length+' سجل محتوى.') }
 $('contentSave').onclick=async()=>{const id=$('contentSelect').value;if(!id)return;let payload;try{payload=JSON.parse($('contentPayload').value)}catch(e){msg('contentNotice','صيغة JSON غير صحيحة.');return}const {error}=await supabase.from('luxwear_content').update({title:$('contentTitle').value,payload,is_published:$('contentPublished').checked}).eq('id',id);msg('contentNotice',error?'فشل الحفظ: '+error.message:'تم حفظ محتوى الصفحة.');if(!error)await loadContent()};
 async function loadPolicy(){const {data,error}=await supabase.from('luxwear_content').select('*').eq('content_key','policy').maybeSingle();if(error){msg('policyNotice','تعذر تحميل السياسة. تحقق من RLS.');console.error(error);return}policy=data;if(!data){msg('policyNotice','لم يتم العثور على سجل policy في luxwear_content.');return}$('policyTitle').value=data.title||'';$('policyPayload').value=JSON.stringify(data.payload??{},null,2);$('policyPublished').checked=!!data.is_published;$('policyEditor').style.display='block';msg('policyNotice','تم تحميل سجل السياسة الحالي.') }
 $('policySave').onclick=async()=>{if(!policy?.id){msg('policyNotice','لا يوجد سجل سياسة متاح للحفظ.');return}let payload;try{payload=JSON.parse($('policyPayload').value)}catch(e){msg('policyNotice','صيغة JSON غير صحيحة.');return}const btn=$('policySave');btn.disabled=true;const {error}=await supabase.from('luxwear_content').update({title:$('policyTitle').value,payload,is_published:$('policyPublished').checked}).eq('id',policy.id);msg('policyNotice',error?'فشل حفظ السياسة: '+error.message:'تم حفظ السياسة.');if(!error)await loadPolicy();btn.disabled=false};
 async function loadSettings(){const {data,error}=await supabase.from('site_settings').select('*').order('setting_key');if(error){msg('settingsNotice','تعذر تحميل إعدادات الموقع: '+error.message);return}settings=data||[];$('settingsRows').innerHTML=settings.map((x,i)=>'<div class="filters"><label>'+esc(x.setting_key)+'</label><input data-setting="'+i+'" value="'+esc(x.setting_value)+'"><button class="btn" data-setting-save="'+i+'">حفظ</button></div>').join('')||'لا توجد إعدادات محفوظة.';$('settingsRows').querySelectorAll('[data-setting-save]').forEach(b=>b.onclick=async()=>{const i=Number(b.dataset.settingSave),x=settings[i],value=$('[data-setting="'+i+'"]').value;const {error}=await supabase.from('site_settings').update({setting_value:value}).eq('setting_key',x.setting_key);msg('settingsNotice',error?'فشل الحفظ: '+error.message:'تم حفظ '+x.setting_key);if(!error)x.setting_value=value})}
 await Promise.all([loadCare(),loadHours(),loadContent(),loadPolicy(),loadSettings()]);
}