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
   return '<article class="care-item"><div class="care-item-top"><span class="care-code">'+esc(x.code)+'</span><span class="care-status '+(x.is_active?'':'off')+'">'+(x.is_active?'منشور':'مسودة / متوقف')+'</span></div><h4>'+name+'</h4><div class="care-material">'+material+'</div><div class="care-item-desc">'+summary+'</div><small class="care-item-updated">آخر تحديث: '+esc(changedLabel)+'</small><div class="care-item-bottom"><span class="care-item-langs">'+'تعليمات بالعربية والإنجليزية'+'</span><div class="care-item-actions"><button type="button" data-care-edit="'+esc(x.id)+'">تعديل</button><button type="button" class="delete" data-care-delete="'+esc(x.id)+'">حذف</button></div></div></article>';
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
 async function loadHours(){
  msg('hoursNotice','جارٍ تحميل المواعيد...');
  const {data,error}=await supabase.from('store_hours').select('*').order('day_of_week');
  if(error){msg('hoursNotice','تعذر تحميل المواعيد. تحقق من صلاحيات RLS لجدول store_hours.');console.error(error);return}
  hours=data||[];
  if(!hours.length){msg('hoursNotice','لا توجد أيام مسجلة في جدول store_hours.');return}
  const names=hours.length?hours.map(x=>x.day_name_ar):[];
  $('hoursRows').innerHTML=hours.map(x=>'<article class="hours-day" data-hour-day="'+esc(x.day_of_week)+'"><div class="hours-day-head"><div><div class="hours-day-name">'+esc(x.day_name_ar)+'</div><div class="hours-day-en">'+esc(x.day_name_en)+'</div><div class="hours-state '+(x.is_closed?'off':'')+'">'+(x.is_closed?'يوم إجازة':'مواعيد العمل مفعّلة')+'</div></div><button type="button" class="hours-switch '+(!x.is_closed?'on':'')+'" data-hours-toggle="'+esc(x.day_of_week)+'" aria-label="تغيير حالة '+esc(x.day_name_ar)+'" aria-pressed="'+(!x.is_closed)+'"></button></div>'+(x.is_closed?'<div class="hours-closed-note">المتجر مغلق في هذا اليوم</div>':'<div class="hours-times"><div><label>وقت الفتح</label><input type="time" data-open="'+esc(x.day_of_week)+'" value="'+esc((x.open_time||'10:00').slice(0,5))+'"></div><div><label>وقت الإغلاق</label><input type="time" data-close="'+esc(x.day_of_week)+'" value="'+esc((x.close_time||'23:00').slice(0,5))+'"></div></div>')+'</article>').join('');
  $('hoursRows').querySelectorAll('[data-hours-toggle]').forEach(btn=>btn.onclick=()=>{const day=Number(btn.dataset.hoursToggle),row=hours.find(x=>Number(x.day_of_week)===day);if(!row)return;const card=btn.closest('.hours-day');if(!row.is_closed){row.open_time=card.querySelector('[data-open]')?.value||row.open_time;row.close_time=card.querySelector('[data-close]')?.value||row.close_time}row.is_closed=!row.is_closed;renderHoursCards()});
  msg('hoursOpenCount',hours.filter(x=>!x.is_closed).length.toLocaleString('en-US'));
  msg('hoursNotice','تم تحميل مواعيد الأسبوع.');
  await loadStoreHoursSettings();
 }
 function renderHoursCards(){
  $('hoursRows').innerHTML=hours.map(x=>'<article class="hours-day" data-hour-day="'+esc(x.day_of_week)+'"><div class="hours-day-head"><div><div class="hours-day-name">'+esc(x.day_name_ar)+'</div><div class="hours-day-en">'+esc(x.day_name_en)+'</div><div class="hours-state '+(x.is_closed?'off':'')+'">'+(x.is_closed?'يوم إجازة':'مواعيد العمل مفعّلة')+'</div></div><button type="button" class="hours-switch '+(!x.is_closed?'on':'')+'" data-hours-toggle="'+esc(x.day_of_week)+'" aria-label="تغيير حالة '+esc(x.day_name_ar)+'" aria-pressed="'+(!x.is_closed)+'"></button></div>'+(x.is_closed?'<div class="hours-closed-note">المتجر مغلق في هذا اليوم</div>':'<div class="hours-times"><div><label>وقت الفتح</label><input type="time" data-open="'+esc(x.day_of_week)+'" value="'+esc((x.open_time||'10:00').slice(0,5))+'"></div><div><label>وقت الإغلاق</label><input type="time" data-close="'+esc(x.day_of_week)+'" value="'+esc((x.close_time||'23:00').slice(0,5))+'"></div></div>')+'</article>').join('');
  $('hoursRows').querySelectorAll('[data-hours-toggle]').forEach(btn=>btn.onclick=()=>{const day=Number(btn.dataset.hoursToggle),row=hours.find(x=>Number(x.day_of_week)===day);if(!row)return;const card=btn.closest('.hours-day');if(!row.is_closed){row.open_time=card.querySelector('[data-open]')?.value||row.open_time;row.close_time=card.querySelector('[data-close]')?.value||row.close_time}row.is_closed=!row.is_closed;renderHoursCards()});
  msg('hoursOpenCount',hours.filter(x=>!x.is_closed).length.toLocaleString('en-US'));
 }
 const storeSettingDefaults={
  store_status_mode:'auto',store_manual_status:'open',store_status_visible:'true',
  store_message_open_ar:'المتجر مفتوح الآن، أهلاً وسهلاً بك ♥️',store_message_open_en:'We are open now. Welcome! ♥️',
  store_message_closed_ar:'المتجر مغلق الآن، ننتظرك خلال مواعيد العمل ♥️',store_message_closed_en:'We are currently closed. See you during our business hours! ♥️',
  store_holiday_enabled:'false',store_holiday_message_ar:'اليوم إجازة، ننتظرك في أقرب يوم عمل.',store_holiday_message_en:'We are closed for the day. See you on our next working day.',
  store_show_next_open:'true',store_show_close_time:'true'
 };
 const storeSettingFields={
  store_manual_status:'storeManualOpen',store_status_visible:'storeStatusVisible',
  store_message_open_ar:'storeOpenMessageAr',store_message_open_en:'storeOpenMessageEn',
  store_message_closed_ar:'storeClosedMessageAr',store_message_closed_en:'storeClosedMessageEn',
  store_holiday_enabled:'storeHolidayEnabled',store_holiday_message_ar:'storeHolidayMessageAr',store_holiday_message_en:'storeHolidayMessageEn',
  store_show_next_open:'storeShowNextOpen',store_show_close_time:'storeShowCloseTime'
 };
 function setSettingControl(id,value){const el=$(id);if(!el)return;if(el.type==='checkbox')el.checked=String(value)==='true';else el.value=value??''}
 async function loadStoreHoursSettings(){
  const {data,error}=await supabase.from('site_settings').select('*');
  if(error){msg('hoursSaveNotice','تعذر تحميل إعدادات الرسائل: '+error.message);console.error(error);return}
  settings=data||[];const values={...storeSettingDefaults};settings.forEach(x=>{if(Object.prototype.hasOwnProperty.call(values,x.setting_key))values[x.setting_key]=x.setting_value});
  $('storeModeAuto').checked=values.store_status_mode!=='manual';$('storeModeManual').checked=values.store_status_mode==='manual';
  $('storeManualStatus').hidden=values.store_status_mode!=='manual';
  Object.entries(storeSettingFields).forEach(([key,id])=>setSettingControl(id,values[key]));
  $('storeHolidayFields').hidden=!$('storeHolidayEnabled').checked;
 }
 $('storeModeAuto').onchange=()=>{$('storeManualStatus').hidden=true};
 $('storeModeManual').onchange=()=>{$('storeManualStatus').hidden=false};
 $('storeHolidayEnabled').onchange=()=>{$('storeHolidayFields').hidden=!$('storeHolidayEnabled').checked};
 function storeHoursSettingsPayload(){
  const mode=$('storeModeManual').checked?'manual':'auto';
  const values={store_status_mode:mode};
  Object.entries(storeSettingFields).forEach(([key,id])=>{const el=$(id);values[key]=el.type==='checkbox'?String(el.checked):el.value});
  return Object.entries(values).map(([setting_key,setting_value])=>({setting_key,setting_value:String(setting_value)}));
 }
 $('hoursSaveAll').onclick=()=>{$('hoursConfirmModal').classList.add('show')};
 $('hoursConfirmCancel').onclick=()=>{$('hoursConfirmModal').classList.remove('show')};
 $('hoursConfirmModal').onclick=e=>{if(e.target===$('hoursConfirmModal'))$('hoursConfirmModal').classList.remove('show')};
 $('hoursConfirmOk').onclick=async()=>{
  $('hoursConfirmModal').classList.remove('show');
  const button=$('hoursConfirmOk');button.disabled=true;button.textContent='جارٍ الحفظ...';
  const updates=[];
  for(const row of hours){
   const card=$('hoursRows').querySelector('[data-hour-day="'+row.day_of_week+'"]');
   if(!row.is_closed&&card){row.open_time=card.querySelector('[data-open]')?.value||row.open_time;row.close_time=card.querySelector('[data-close]')?.value||row.close_time}
   if(!row.is_closed&&(!row.open_time||!row.close_time||row.open_time===row.close_time)){msg('hoursSaveNotice','يرجى تحديد وقت فتح وإغلاق مختلفين لكل يوم عمل.');button.disabled=false;button.textContent='تأكيد الحفظ';return}
   updates.push({day_of_week:Number(row.day_of_week),is_closed:!!row.is_closed,open_time:row.is_closed?null:row.open_time,close_time:row.is_closed?null:row.close_time});
  }
  for(const row of updates){const {error}=await supabase.from('store_hours').update({is_closed:row.is_closed,open_time:row.open_time,close_time:row.close_time}).eq('day_of_week',row.day_of_week);if(error){msg('hoursSaveNotice','تعذر حفظ مواعيد اليوم '+row.day_of_week+': '+error.message);console.error(error);button.disabled=false;button.textContent='تأكيد الحفظ';return}}
  const {error:settingsError}=await supabase.from('site_settings').upsert(storeHoursSettingsPayload(),{onConflict:'setting_key'});
  if(settingsError){msg('hoursSaveNotice','تم حفظ المواعيد، لكن تعذر حفظ إعدادات الرسائل: '+settingsError.message);console.error(settingsError)}else msg('hoursSaveNotice','تم حفظ مواعيد العمل وإعدادات حالة ورسائل المتجر بنجاح.');
  button.disabled=false;button.textContent='تأكيد الحفظ';await loadHours();
 };
 async function loadContent(){const {data,error}=await supabase.from('luxwear_content').select('*').order('content_key');if(error){msg('contentNotice','تعذر تحميل المحتوى. تحقق من RLS.');console.error(error);return}contents=data||[];$('contentSelect').innerHTML='<option value="">اختر الصفحة</option>'+contents.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.content_key)+' — '+esc(x.title)+'</option>').join('');$('contentSelect').onchange=()=>{const x=contents.find(r=>r.id===$('contentSelect').value);if(!x){$('contentEditor').style.display='none';return}$('contentTitle').value=x.title||'';$('contentPayload').value=JSON.stringify(x.payload??{},null,2);$('contentPublished').checked=!!x.is_published;$('contentEditor').style.display='block'};msg('contentNotice','تم تحميل '+contents.length+' سجل محتوى.') }
 $('contentSave').onclick=async()=>{const id=$('contentSelect').value;if(!id)return;let payload;try{payload=JSON.parse($('contentPayload').value)}catch(e){msg('contentNotice','صيغة JSON غير صحيحة.');return}const {error}=await supabase.from('luxwear_content').update({title:$('contentTitle').value,payload,is_published:$('contentPublished').checked}).eq('id',id);msg('contentNotice',error?'فشل الحفظ: '+error.message:'تم حفظ محتوى الصفحة.');if(!error)await loadContent()};
 async function loadPolicy(){const {data,error}=await supabase.from('luxwear_content').select('*').eq('content_key','policy').maybeSingle();if(error){msg('policyNotice','تعذر تحميل السياسة. تحقق من RLS.');console.error(error);return}policy=data;if(!data){msg('policyNotice','لم يتم العثور على سجل policy في luxwear_content.');return}$('policyTitle').value=data.title||'';$('policyPayload').value=JSON.stringify(data.payload??{},null,2);$('policyPublished').checked=!!data.is_published;$('policyEditor').style.display='block';msg('policyNotice','تم تحميل سجل السياسة الحالي.') }
 $('policySave').onclick=async()=>{if(!policy?.id){msg('policyNotice','لا يوجد سجل سياسة متاح للحفظ.');return}let payload;try{payload=JSON.parse($('policyPayload').value)}catch(e){msg('policyNotice','صيغة JSON غير صحيحة.');return}const btn=$('policySave');btn.disabled=true;const {error}=await supabase.from('luxwear_content').update({title:$('policyTitle').value,payload,is_published:$('policyPublished').checked}).eq('id',policy.id);msg('policyNotice',error?'فشل حفظ السياسة: '+error.message:'تم حفظ السياسة.');if(!error)await loadPolicy();btn.disabled=false};
 async function loadSettings(){const {data,error}=await supabase.from('site_settings').select('*').order('setting_key');if(error){msg('settingsNotice','تعذر تحميل إعدادات الموقع: '+error.message);return}settings=data||[];const generalSettings=settings.filter(x=>!String(x.setting_key||'').startsWith('store_'));$('settingsRows').innerHTML=generalSettings.map((x,i)=>'<div class="filters"><label>'+esc(x.setting_key)+'</label><input data-setting="'+i+'" value="'+esc(x.setting_value)+'"><button class="btn" data-setting-save="'+i+'">حفظ</button></div>').join('')||'لا توجد إعدادات عامة محفوظة.';$('settingsRows').querySelectorAll('[data-setting-save]').forEach(b=>b.onclick=async()=>{const i=Number(b.dataset.settingSave),x=generalSettings[i],value=$('[data-setting="'+i+'"]').value;const {error}=await supabase.from('site_settings').update({setting_value:value}).eq('setting_key',x.setting_key);msg('settingsNotice',error?'فشل الحفظ: '+error.message:'تم حفظ '+x.setting_key);if(!error)x.setting_value=value})}
 await Promise.all([loadCare(),loadHours(),loadContent(),loadPolicy(),loadSettings()]);
}