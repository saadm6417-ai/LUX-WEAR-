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
 async function loadContent(){const {data,error}=await supabase.from('luxwear_content').select('*').order('content_key');if(error){msg('contentNotice','تعذر تحميل المحتوى. تحقق من RLS.');console.error(error);return}contents=data||[];$('contentSelect').innerHTML='<option value="">اختر الصفحة</option>'+contents.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.content_key)+' — '+esc(x.title)+'</option>').join('');$('contentSelect').onchange=()=>{const x=contents.find(r=>r.id===$('contentSelect').value);if(!x){$('contentEditor').style.display='none';return}$('contentTitle').value=x.title||'';$('contentPayload').value=JSON.stringify(x.payload??{},null,2);$('contentPublished').checked=!!x.is_published;$('contentEditor').style.display='block'};msg('contentNotice','تم تحميل '+contents.length+' سجل محتوى.') }
 $('contentSave').onclick=async()=>{const id=$('contentSelect').value;if(!id)return;let payload;try{payload=JSON.parse($('contentPayload').value)}catch(e){msg('contentNotice','صيغة JSON غير صحيحة.');return}const {error}=await supabase.from('luxwear_content').update({title:$('contentTitle').value,payload,is_published:$('contentPublished').checked}).eq('id',id);msg('contentNotice',error?'فشل الحفظ: '+error.message:'تم حفظ محتوى الصفحة.');if(!error)await loadContent()};
 async function loadPolicy(){const {data,error}=await supabase.from('luxwear_content').select('*').eq('content_key','policy').maybeSingle();if(error){msg('policyNotice','تعذر تحميل السياسة. تحقق من RLS.');console.error(error);return}policy=data;if(!data){msg('policyNotice','لم يتم العثور على سجل policy في luxwear_content.');return}$('policyTitle').value=data.title||'';$('policyPayload').value=JSON.stringify(data.payload??{},null,2);$('policyPublished').checked=!!data.is_published;$('policyEditor').style.display='block';msg('policyNotice','تم تحميل سجل السياسة الحالي.') }
 $('policySave').onclick=async()=>{if(!policy?.id){msg('policyNotice','لا يوجد سجل سياسة متاح للحفظ.');return}let payload;try{payload=JSON.parse($('policyPayload').value)}catch(e){msg('policyNotice','صيغة JSON غير صحيحة.');return}const btn=$('policySave');btn.disabled=true;const {error}=await supabase.from('luxwear_content').update({title:$('policyTitle').value,payload,is_published:$('policyPublished').checked}).eq('id',policy.id);msg('policyNotice',error?'فشل حفظ السياسة: '+error.message:'تم حفظ السياسة.');if(!error)await loadPolicy();btn.disabled=false};
 async function loadSettings(){const {data,error}=await supabase.from('site_settings').select('*').order('setting_key');if(error){msg('settingsNotice','تعذر تحميل إعدادات الموقع: '+error.message);return}settings=data||[];$('settingsRows').innerHTML=settings.map((x,i)=>'<div class="filters"><label>'+esc(x.setting_key)+'</label><input data-setting="'+i+'" value="'+esc(x.setting_value)+'"><button class="btn" data-setting-save="'+i+'">حفظ</button></div>').join('')||'لا توجد إعدادات محفوظة.';$('settingsRows').querySelectorAll('[data-setting-save]').forEach(b=>b.onclick=async()=>{const i=Number(b.dataset.settingSave),x=settings[i],value=$('[data-setting="'+i+'"]').value;const {error}=await supabase.from('site_settings').update({setting_value:value}).eq('setting_key',x.setting_key);msg('settingsNotice',error?'فشل الحفظ: '+error.message:'تم حفظ '+x.setting_key);if(!error)x.setting_value=value})}

 // Working-hours editor — connected to the same store_hours and site_settings data used by the public page.
 const hDays=[['الأحد',0],['الاثنين',1],['الثلاثاء',2],['الأربعاء',3],['الخميس',4],['الجمعة',5],['السبت',6]];
 const hDefault=()=>({weekly:hDays.map(()=>({closed:false,periods:[{from:'12:00',to:'23:30'}]})),specials:[],manualClosed:false,manualCloseFrom:'',manualCloseTo:'',closedMessageAr:'نعتذر، المتجر مغلق مؤقتًا وسنعود لخدمتكم قريبًا.',closedMessageEn:'We are temporarily closed. We will be back soon.',messages:{ar:{open:'المتجر مفتوح الآن، أهلاً وسهلاً بك ♥️',soon:'يغلق عند',closed:'المتجر مغلق الآن، في انتظارك غداً يا صديقي ♥️'},en:{open:'We are open now. Welcome! ♥️',soon:'Closes at',closed:'We are currently closed. See you tomorrow! ♥️'}},settings:{highlightToday:true,autoRefresh:true,handleOvernight:true},history:[]});
 let hConfig=hDefault(),hDay=null,hPeriods=[],hResolve=null;
 const he=id=>document.getElementById(id), hEsc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const hTime=v=>{if(!v)return'—';let [h,m]=v.split(':').map(Number);return (h%12||12)+':'+String(m).padStart(2,'0')+(h<12?' ص':' م')};
 const hDate=v=>v?new Date(v+'T00:00:00').toLocaleDateString('ar-EG',{day:'numeric',month:'short',year:'numeric'}):'';
 const hNote=t=>{he('hoursNotice').textContent=t};
 function hNormalize(v){const d=hDefault();if(Array.isArray(v?.weekly)&&v.weekly.length===7)d.weekly=v.weekly.map(x=>({closed:!!x.closed,periods:Array.isArray(x.periods)?x.periods.map(p=>({from:String(p.from||'12:00').slice(0,5),to:String(p.to||'23:30').slice(0,5)})):[]}));d.specials=Array.isArray(v?.specials)?v.specials.map(x=>({...x,id:String(x.id||Date.now()),name:String(x.name||'استثناء'),from:String(x.from||''),to:String(x.to||x.from||''),type:x.type==='custom'?'custom':'closed'})):[];for(const k of ['manualClosed','manualCloseFrom','manualCloseTo','closedMessageAr','closedMessageEn'])if(v&&v[k]!==undefined)d[k]=v[k];for(const l of ['ar','en'])for(const k of ['open','soon','closed'])if(v?.messages?.[l]?.[k])d.messages[l][k]=v.messages[l][k];for(const k of Object.keys(d.settings))if(typeof v?.settings?.[k]==='boolean')d.settings[k]=v.settings[k];d.history=Array.isArray(v?.history)?v.history.slice(0,20):[];return d}
 function hFill(){he('hoursManualClosed').checked=hConfig.manualClosed;he('hoursManualFrom').value=hConfig.manualCloseFrom||'';he('hoursManualTo').value=hConfig.manualCloseTo||'';he('hoursClosedMessageAr').value=hConfig.closedMessageAr;he('hoursClosedMessageEn').value=hConfig.closedMessageEn;for(const l of ['ar','en'])for(const k of ['open','soon','closed'])he('hoursMsg'+(l==='ar'?'Ar':'En')+k[0].toUpperCase()+k.slice(1)).value=hConfig.messages[l][k];he('hoursHighlightToday').checked=hConfig.settings.highlightToday;he('hoursAutoRefresh').checked=hConfig.settings.autoRefresh;he('hoursOvernight').checked=hConfig.settings.handleOvernight;hRememberControls()}
 function hRead(){hConfig.manualClosed=he('hoursManualClosed').checked;hConfig.manualCloseFrom=he('hoursManualFrom').value;hConfig.manualCloseTo=he('hoursManualTo').value;hConfig.closedMessageAr=he('hoursClosedMessageAr').value.trim();hConfig.closedMessageEn=he('hoursClosedMessageEn').value.trim();for(const l of ['ar','en'])for(const k of ['open','soon','closed'])hConfig.messages[l][k]=he('hoursMsg'+(l==='ar'?'Ar':'En')+k[0].toUpperCase()+k.slice(1)).value.trim();hConfig.settings={highlightToday:he('hoursHighlightToday').checked,autoRefresh:he('hoursAutoRefresh').checked,handleOvernight:he('hoursOvernight').checked};hRememberControls()}
 const hControlIds=['hoursManualClosed','hoursManualFrom','hoursManualTo','hoursClosedMessageAr','hoursClosedMessageEn','hoursMsgArOpen','hoursMsgArSoon','hoursMsgArClosed','hoursMsgEnOpen','hoursMsgEnSoon','hoursMsgEnClosed','hoursHighlightToday','hoursAutoRefresh','hoursOvernight'];
 let hControlSnapshot={};
 function hRememberControls(){hControlSnapshot={};for(const id of hControlIds){const el=he(id);if(el)hControlSnapshot[id]=el.type==='checkbox'?el.checked:el.value}}
 async function hConfirmControlChange(id){const el=he(id),next=el.type==='checkbox'?el.checked:el.value;if(hControlSnapshot[id]===next)return;const label=el.closest('label')?.textContent?.trim()||el.parentElement?.innerText?.trim()||'الإعداد';const ok=await hConfirm('تأكيد تعديل الإعداد','هل تريد اعتماد التغيير في «'+label+'» ضمن المسودة؟','تأكيد التعديل');if(ok)hRead();else hFill()}
 function hStats(){he('hoursOpenDays').textContent=hConfig.weekly.filter(x=>!x.closed).length+'/7';he('hoursPeriodCount').textContent=hConfig.weekly.reduce((n,x)=>n+(x.closed?0:x.periods.length),0);he('hoursSpecialCount').textContent=hConfig.specials.length}
 function hDaysRender(){he('hoursDayGrid').innerHTML=hDays.map(([name,id])=>{let x=hConfig.weekly[id],summary=x.closed?'إجازة':x.periods.map(p=>hTime(p.from)+' – '+hTime(p.to)).join(' · ')||'لا توجد فترة محددة';return '<button class="hours-day-card" type="button" data-hday="'+id+'"><strong>'+name+'</strong><small>'+hEsc(summary)+'</small><span class="hours-day-badge '+(x.closed?'off':'')+'">'+(x.closed?'مغلق':'مفتوح · '+x.periods.length+' فترة')+'</span></button>'}).join('');he('hoursDayGrid').querySelectorAll('[data-hday]').forEach(b=>b.onclick=()=>hOpenDay(+b.dataset.hday))}
 function hOpenDay(id){hDay=id;hPeriods=hConfig.weekly[id].periods.map(x=>({...x}));he('hoursDayTitle').textContent='مواعيد يوم '+hDays[id][0];he('hoursDaySubtitle').textContent='عدّل فترات العمل الخاصة بيوم '+hDays[id][0]+'.';he('hoursDayClosed').checked=hConfig.weekly[id].closed;hPeriodsRender();he('hoursDayModal').style.display='flex'}
 function hPeriodsRender(){he('hoursPeriods').innerHTML=hPeriods.map((p,i)=>'<div class="hours-period"><div class="hours-period-top"><strong>الفترة '+(i+1)+'</strong><button class="hours-period-remove" type="button" data-hremove="'+i+'">حذف الفترة</button></div><div class="hours-period-fields"><label>من الساعة<input type="time" value="'+hEsc(p.from)+'" data-hfrom="'+i+'"></label><label>إلى الساعة<input type="time" value="'+hEsc(p.to)+'" data-hto="'+i+'"></label></div></div>').join('')||'<p class="hours-hint">لا توجد فترات. أضف فترة أو حدد اليوم كإجازة.</p>';he('hoursPeriods').querySelectorAll('[data-hfrom]').forEach(x=>x.onchange=()=>hPeriods[+x.dataset.hfrom].from=x.value);he('hoursPeriods').querySelectorAll('[data-hto]').forEach(x=>x.onchange=()=>hPeriods[+x.dataset.hto].to=x.value);he('hoursPeriods').querySelectorAll('[data-hremove]').forEach(x=>x.onclick=async()=>{if(!await hConfirm('تأكيد حذف الفترة','سيتم حذف فترة العمل المحددة من هذا اليوم. هل تريد المتابعة؟','حذف الفترة'))return;hPeriods.splice(+x.dataset.hremove,1);hPeriodsRender()})}
 function hSpecialRender(){he('hoursSpecialList').innerHTML=hConfig.specials.length?hConfig.specials.map(x=>'<div class="hours-holiday-item"><div><strong>'+hEsc(x.name)+'</strong><small>'+hDate(x.from)+(x.to!==x.from?' — '+hDate(x.to):'')+' · '+(x.type==='closed'?'إغلاق كامل':'مواعيد خاصة '+hTime(x.open)+' – '+hTime(x.close))+'</small></div><button class="btn" type="button" data-hdel="'+hEsc(x.id)+'">حذف</button></div>').join(''):'<p class="hours-hint">لا توجد إجازات أو استثناءات مسجلة.</p>';he('hoursSpecialList').querySelectorAll('[data-hdel]').forEach(b=>b.onclick=async()=>{const item=hConfig.specials.find(x=>x.id===b.dataset.hdel);if(!await hConfirm('تأكيد حذف الاستثناء','هل تريد حذف «'+(item?.name||'الاستثناء')+'»؟','حذف الاستثناء'))return;hConfig.specials=hConfig.specials.filter(x=>x.id!==b.dataset.hdel);hSpecialRender();hStats()})}
 function hHistoryRender(){he('hoursHistoryList').innerHTML=hConfig.history.length?hConfig.history.map(x=>'<div class="hours-history-item"><div><strong>'+hEsc(x.action)+'</strong><small>'+hEsc(x.by)+'</small></div><time>'+new Date(x.at).toLocaleString('ar-EG')+'</time></div>').join(''):'<p class="hours-hint">لا توجد تعديلات منشورة مسجلة بعد.</p>'}
 function hConfirm(title,body,label){he('hoursConfirmTitle').textContent=title;he('hoursConfirmText').textContent=body;he('hoursConfirmOk').textContent=label;he('hoursConfirmModal').style.display='flex';return new Promise(r=>hResolve=r)}
 function hConfirmClose(v){he('hoursConfirmModal').style.display='none';if(hResolve){let r=hResolve;hResolve=null;r(v)}}
 he('hoursConfirmOk').onclick=()=>hConfirmClose(true);he('hoursConfirmCancel').onclick=()=>hConfirmClose(false);he('hoursConfirmModal').onclick=e=>{if(e.target===he('hoursConfirmModal'))hConfirmClose(false)};
 he('hoursDayClose').onclick=he('hoursDayCancel').onclick=()=>he('hoursDayModal').style.display='none';he('hoursDayModal').onclick=e=>{if(e.target===he('hoursDayModal'))he('hoursDayModal').style.display='none'};
 he('hoursAddPeriod').onclick=async()=>{if(!await hConfirm('تأكيد إضافة فترة','سيتم إضافة فترة عمل جديدة لهذا اليوم. هل تريد المتابعة؟','إضافة الفترة'))return;hPeriods.push({from:'12:00',to:'23:30'});hPeriodsRender()};
 he('hoursDayApply').onclick=async()=>{let closed=he('hoursDayClosed').checked;if(!closed&&(!hPeriods.length||hPeriods.some(p=>!p.from||!p.to||p.from===p.to))){hNote('أدخل فترة صحيحة واحدة على الأقل أو حدد اليوم كإجازة.');return}if(!await hConfirm('تأكيد تعديل مواعيد اليوم','سيتم اعتماد التغييرات على '+hDays[hDay][0]+' داخل المسودة. هل تريد المتابعة؟','حفظ اليوم'))return;hConfig.weekly[hDay]={closed,periods:closed?[]:hPeriods.map(x=>({...x}))};he('hoursDayModal').style.display='none';hDaysRender();hStats();hNote('تم تطبيق التعديل على المسودة فقط.')};
 he('hoursCopySunday').onclick=async()=>{if(!await hConfirm('نسخ مواعيد الأحد','سيتم استبدال مواعيد باقي الأيام بمواعيد الأحد. هل تريد المتابعة؟','نسخ المواعيد'))return;for(let i=1;i<7;i++)hConfig.weekly[i]=JSON.parse(JSON.stringify(hConfig.weekly[0]));hDaysRender();hStats();hNote('تم نسخ مواعيد الأحد إلى باقي الأيام في المسودة.')};
 he('hoursSpecialType').onchange=()=>he('hoursSpecialTimes').hidden=he('hoursSpecialType').value!=='custom';
 he('hoursAddSpecial').onclick=async()=>{let name=he('hoursSpecialName').value.trim(),from=he('hoursSpecialFrom').value,to=he('hoursSpecialTo').value||from,type=he('hoursSpecialType').value,open=he('hoursSpecialOpen').value,close=he('hoursSpecialClose').value;if(!name||!from||!to||to<from||(type==='custom'&&(!open||!close||open===close))){hNote('راجع اسم الاستثناء والتواريخ والأوقات المطلوبة.');return}if(!await hConfirm('تأكيد إضافة الاستثناء','سيتم إضافة «'+name+'» إلى قائمة الإجازات والاستثناءات. هل تريد المتابعة؟','إضافة الاستثناء'))return;hConfig.specials.push({id:'sp-'+Date.now(),name,from,to,type,open,close});he('hoursSpecialName').value='';he('hoursSpecialFrom').value='';he('hoursSpecialTo').value='';hSpecialRender();hStats();hNote('تمت إضافة الاستثناء إلى المسودة.')};
 const hTabButtons=[...document.querySelectorAll('[data-hours-tab]')],hPanels=[...document.querySelectorAll('[data-hours-panel]')];
 function hShowTab(name){hTabButtons.forEach(x=>{const active=x.dataset.hoursTab===name;x.classList.toggle('active',active);x.setAttribute('aria-selected',String(active))});hPanels.forEach(x=>{const active=x.dataset.hoursPanel===name;x.classList.toggle('active',active);x.style.display=active?'block':'none'});}
 hTabButtons.forEach(b=>{b.type='button';b.setAttribute('role','tab');b.onclick=event=>{event.preventDefault();event.stopPropagation();hShowTab(b.dataset.hoursTab)}});hShowTab('weekly');
 for(const id of hControlIds)he(id).addEventListener('change',()=>hConfirmControlChange(id));
 async function hGet(key){let {data,error}=await supabase.from('site_settings').select('setting_value').eq('setting_key',key).maybeSingle();if(error)throw error;return data?.setting_value??''}
 async function hPut(key,value){let {data,error}=await supabase.from('site_settings').select('setting_key').eq('setting_key',key).maybeSingle();if(error)throw error;let result=data?await supabase.from('site_settings').update({setting_value:value}).eq('setting_key',key):await supabase.from('site_settings').insert({setting_key:key,setting_value:value});if(result.error)throw result.error}
 async function hLoad(){
  // Render the seven-day editor immediately; database/settings failures must not hide the day cards.
  hDaysRender();hStats();hNote('جارٍ تحميل المواعيد الحالية من الموقع...');
  try{
   const {data:rows,error}=await supabase.from('store_hours').select('day_of_week,is_closed,open_time,close_time').order('day_of_week');
   if(error)throw error;
   if(!rows||rows.length!==7)throw new Error('سجلات جدول store_hours لا تحتوي على الأيام السبعة.');
   const loaded=hDays.map(([name,id])=>{const r=rows.find(x=>Number(x.day_of_week)===id);if(!r)throw new Error('اليوم '+name+' غير موجود في جدول store_hours.');return {closed:!!r.is_closed,periods:r.is_closed?[]:[{from:String(r.open_time||'12:00').slice(0,5),to:String(r.close_time||'23:30').slice(0,5)}]}});
   hConfig.weekly=loaded;
   // Advanced settings and drafts are optional; failure here must not block the weekly schedule.
   try{
    const raw=await hGet('store_hours_advanced');
    if(raw){const parsed=typeof raw==='string'?JSON.parse(raw):raw;if(parsed?.weekly?.length===7)hConfig=hNormalize(parsed)}
   }catch(e){console.warn('Advanced business-hours settings could not be loaded:',e)}
   try{
    const draftRaw=await hGet('store_hours_draft');
    if(draftRaw){const draft=typeof draftRaw==='string'?JSON.parse(draftRaw):draftRaw;if(draft?.weekly?.length===7)hConfig=hNormalize(draft)}
   }catch(e){console.warn('Business-hours draft could not be loaded:',e)}
   hFill();hDaysRender();hSpecialRender();hHistoryRender();hStats();
   hNote('تم تحميل مواعيد العمل. راجع الجدول قبل إجراء أي تعديل.');
  }catch(e){
   console.error('Business-hours weekly schedule load failed:',e);
   hFill();hDaysRender();hSpecialRender();hHistoryRender();hStats();
   hNote('تعذر تحميل المواعيد المنشورة من قاعدة البيانات: '+e.message+' — يعرض القسم البيانات الافتراضية مؤقتًا، ولا تنشرها قبل مراجعة الاتصال.');
  }
 }
 async function hDraft(){if(!await hConfirm('تأكيد حفظ المسودة','سيتم حفظ جميع التعديلات كمسودة دون تغيير المواعيد المنشورة للعملاء. هل تريد المتابعة؟','حفظ المسودة'))return;hRead();let b=he('hoursSaveDraft');b.disabled=true;b.textContent='جارٍ الحفظ...';try{await hPut('store_hours_draft',JSON.stringify(hConfig));hNote('تم حفظ المسودة في قاعدة البيانات. لم تتغير المواعيد المنشورة.');he('hoursSaveState').textContent='تم حفظ مسودة غير منشورة.'}catch(e){hNote('تعذر حفظ المسودة: '+e.message)}b.disabled=false;b.textContent='حفظ كمسودة'}
 async function hPublish(){hRead();if(hConfig.weekly.some(x=>!x.closed&&(!x.periods.length||x.periods.some(p=>!p.from||!p.to||p.from===p.to)))){hNote('راجع الجدول الأسبوعي؛ كل يوم مفتوح يجب أن يحتوي على فترة صحيحة.');return}if(hConfig.manualCloseFrom&&hConfig.manualCloseTo&&hConfig.manualCloseTo<hConfig.manualCloseFrom){hNote('نهاية الإغلاق المؤقت يجب أن تكون بعد وقت البداية.');return}if(!await hConfirm('تأكيد نشر مواعيد العمل','سيتم تحديث المواعيد والرسائل الظاهرة للعملاء على الموقع الرسمي. هل تريد النشر الآن؟','نشر المواعيد'))return;let b=he('hoursPublish');b.disabled=true;b.textContent='جارٍ النشر...';try{let {data:rows,error}=await supabase.from('store_hours').select('day_of_week');if(error)throw error;if(!rows||rows.length!==7)throw new Error('تعذر التحقق من سجلات الأيام السبعة.');for(let [name,id] of hDays){let v=hConfig.weekly[id],p=v.periods[0]||{from:'12:00',to:'12:00'};let res=await supabase.from('store_hours').update({is_closed:v.closed,open_time:p.from,close_time:p.to}).eq('day_of_week',id);if(res.error)throw res.error}hConfig.history.unshift({action:'نشر مواعيد العمل وتحديث إعدادات الموقع',by:session?.user?.email||'مدير المتجر',at:new Date().toISOString()});hConfig.history=hConfig.history.slice(0,20);await hPut('store_hours_advanced',JSON.stringify(hConfig));try{await hPut('store_hours_draft','')}catch(e){console.warn(e)}hHistoryRender();hNote('تم نشر مواعيد العمل بنجاح. ستظهر التغييرات للعملاء على صفحة الموقع.');he('hoursSaveState').textContent='آخر نشر: '+new Date().toLocaleString('ar-EG')}catch(e){console.error(e);hNote('فشل نشر المواعيد: '+e.message+' — لم يتم تأكيد اكتمال النشر.')}b.disabled=false;b.textContent='نشر المواعيد'}
 he('hoursSaveDraft').onclick=hDraft;he('hoursPublish').onclick=hPublish;he('hoursSpecialType').dispatchEvent(new Event('change'));hDaysRender();hStats();hLoad();

 await Promise.all([loadCare(),loadContent(),loadPolicy(),loadSettings()]);
}