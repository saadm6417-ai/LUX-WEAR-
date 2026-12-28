import { supabase, requireLuxAdmin } from './luxwear-supabase.js?v=employee-access-20261228b';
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
 $('careConfirmClose').onclick=()=>closeCareConfirm(false);
 $('careConfirmModal').addEventListener('click',event=>{if(event.target===$('careConfirmModal')&&!careMessageLock)closeCareConfirm(false)});
 const careFields={cgCode:'code',cgName:'product_name',cgMaterial:'material',cgWash:'washing_instructions',cgDry:'drying_instructions',cgIron:'ironing_instructions',cgWarnings:'warnings',cgNameEn:'product_name_en',cgMaterialEn:'material_en',cgWashEn:'washing_instructions_en',cgDryEn:'drying_instructions_en',cgIronEn:'ironing_instructions_en',cgWarningsEn:'warnings_en'};
 function setCareLanguage(language){
  const english=language==='en';
  $('careArabicFields').hidden=english;$('careEnglishFields').hidden=!english;
  $('careArabicTab').classList.toggle('active',!english);$('careEnglishTab').classList.toggle('active',english);
  $('careArabicTab').setAttribute('aria-selected',String(!english));$('careEnglishTab').setAttribute('aria-selected',String(english));
 }
 function careItemLines(id){
  return $(id).value.split(/\r?\n/).map(line=>line.trim()).filter(Boolean).map(line=>line.replace(/^[0-9٠-٩]+\s*[-–—.)、:]\s*/,'').trim()).filter(Boolean);
 }
 function validateCareItemCounts(){
  const groups=[
   ['cgWash','cgWashEn','الغسيل والتنظيف','Washing & cleaning'],
   ['cgDry','cgDryEn','التجفيف','Drying'],
   ['cgIron','cgIronEn','الكي','Ironing'],
   ['cgWarnings','cgWarningsEn','الملاحظات والتحذيرات','Warnings & notes']
  ];
  const mismatches=[];
  groups.forEach(([arId,enId,arLabel,enLabel])=>{
   const ar=careItemLines(arId),en=careItemLines(enId);
   if(ar.length===en.length)return;
   const details=[];
   if(ar.length>en.length){
    for(let i=en.length;i<ar.length;i++)details.push('البند '+(i+1)+' بالعربي: '+ar[i]+' — أضف ترجمته بالإنجليزي.');
   }else{
    for(let i=ar.length;i<en.length;i++)details.push('البند '+(i+1)+' بالإنجليزي يحتاج بندًا مقابلًا بالعربي: '+en[i]);
   }
   mismatches.push(arLabel+' / '+enLabel+' ('+ar.length+' عربي، '+en.length+' إنجليزي)\\n'+details.join('\\n'));
  });
  if(!mismatches.length)return true;
  showCareMessage('عدد البنود غير متساوٍ بين اللغتين','لا يمكن حفظ كود العناية قبل توحيد عدد البنود في كل لغة.\\n\\n'+mismatches.join('\\n\\n')+'\\n\\nانتقل إلى اللغة الإنجليزية وأضف ترجمة كل بند عربي ناقص، ثم أعد الحفظ.',true);
  return false;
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
  if(!validateCareItemCounts())return;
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
 async function loadSettings(){const {data,error}=await supabase.from('site_settings').select('*').order('setting_key');if(error){msg('settingsNotice','تعذر تحميل إعدادات الموقع: '+error.message);return}settings=(data||[]).filter(x=>x.setting_key!=='homepage_content_manager');$('settingsRows').innerHTML=settings.map((x,i)=>'<div class="filters"><label>'+esc(x.setting_key)+'</label><input data-setting="'+i+'" value="'+esc(x.setting_value)+'"><button class="btn" data-setting-save="'+i+'">حفظ</button></div>').join('')||'لا توجد إعدادات محفوظة.';$('settingsRows').querySelectorAll('[data-setting-save]').forEach(b=>b.onclick=async()=>{const i=Number(b.dataset.settingSave),x=settings[i],value=$('[data-setting="'+i+'"]').value;if(!window.confirm('هل تريد حفظ إعداد الموقع '+x.setting_key+'؟'))return;const {error}=await supabase.from('site_settings').update({setting_value:value}).eq('setting_key',x.setting_key);msg('settingsNotice',error?'فشل الحفظ: '+error.message:'تم حفظ '+x.setting_key);if(!error)x.setting_value=value})}

 // Working-hours management is handled by luxwear-hours.js.
 await Promise.all([
  (session.isLuxwearManager || session.luxwearPermissions?.care?.view) ? loadCare() : Promise.resolve(),
  (session.isLuxwearManager || session.luxwearPermissions?.hours?.view) ? loadSettings() : Promise.resolve()
 ]);
}