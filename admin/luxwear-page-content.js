import { supabase, requireLuxAdmin } from './luxwear-supabase.js?v=employee-access-20261228b';
const session = await requireLuxAdmin();
if (session && (session.isLuxwearManager || session.luxwearPermissions?.content?.view)) {
 const $ = id => document.getElementById(id);
 const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const settingKey = 'homepage_content_manager';
 const defaults = {
  pages: [
   {key:'home',titleAr:'الصفحة الرئيسية',titleEn:'Home page',headingAr:'أهلاً وسهلاً بك في',headingEn:'WELCOME TO',descriptionAr:'LUX WEAR',descriptionEn:'LUX WEAR',visible:true},
   {key:'about',titleAr:'معلومات عنا',titleEn:'About us',headingAr:'مرحباً بك في عالم الأناقة',headingEn:'WELCOME TO THE WORLD OF ELEGANCE',descriptionAr:'تواصل معنا، تابع أحدث منتجاتنا، واكتشف كل ما نقدمه لك.',descriptionEn:'Get in touch, follow our latest collections, and discover everything we offer.',visible:true},
   {key:'contact',titleAr:'التواصل معنا',titleEn:'Get in touch',headingAr:'يسعدنا تواصلك معنا',headingEn:'GET IN TOUCH',descriptionAr:'',descriptionEn:'',visible:true},
   {key:'follow',titleAr:'تابعنا عبر',titleEn:'Follow us',headingAr:'تابعنا عبر',headingEn:'FOLLOW US',descriptionAr:'',descriptionEn:'',visible:true},
   {key:'services',titleAr:'دليل الخدمات',titleEn:'Services guide',headingAr:'دليل الخدمات',headingEn:'CUSTOMER SERVICES',descriptionAr:'كل الخدمات والروابط التي تحتاجها في مكان واحد.',descriptionEn:'All the services and links you need in one place.',visible:true},
   {key:'hours',titleAr:'مواعيد العمل',titleEn:'Business hours',headingAr:'مواعيد العمل',headingEn:'BUSINESS HOURS',descriptionAr:'ساعات استقبال العملاء.',descriptionEn:'Customer service hours.',visible:true},
   {key:'care',titleAr:'العناية بالمنتجات',titleEn:'Product care',headingAr:'تعليمات العناية',headingEn:'PRODUCT CARE',descriptionAr:'تعليمات العناية بكل قطعة حسب كود العناية.',descriptionEn:'Care instructions for each item using its care code.',visible:true}
  ],
  socialLinks: [
   {key:'messenger',group:'contact',nameAr:'ماسنجر',nameEn:'Messenger',descriptionAr:'تواصل معنا عبر ماسنجر',descriptionEn:'Contact us via Messenger',url:'https://m.me/106213022436745',visible:true},
   {key:'whatsapp',group:'contact',nameAr:'واتساب',nameEn:'WhatsApp',descriptionAr:'تواصل معنا عبر واتساب',descriptionEn:'Contact us via WhatsApp',url:'https://wa.me/201156857736',visible:true},
   {key:'facebook',group:'follow',nameAr:'صفحة فيسبوك',nameEn:'Facebook Page',descriptionAr:'تابعنا على فيسبوك',descriptionEn:'Follow us on Facebook',url:'https://www.facebook.com/share/1FHANBXvYw/',visible:true},
   {key:'whatsappChannel',group:'follow',nameAr:'قناة واتساب',nameEn:'WhatsApp Channel',descriptionAr:'تابع أحدث العروض والتحديثات',descriptionEn:'Follow our latest offers and updates',url:'https://whatsapp.com/channel/0029VbCXzKy2ZjCiD5hnA72Y',visible:true},
   {key:'instagram',group:'follow',nameAr:'إنستجرام',nameEn:'Instagram',descriptionAr:'تابع أحدث الإطلالات',descriptionEn:'Discover our latest looks',url:'https://www.instagram.com/lux_wear.eg1?evlk=NHpyMnRqeDh5ODE4',visible:true},
   {key:'tiktok',group:'follow',nameAr:'تيك توك',nameEn:'TikTok',descriptionAr:'تابعنا على تيك توك',descriptionEn:'Follow us on TikTok',url:'https://www.tiktok.com/@lux_wear.eg1?_r=1&_t=ZS-9BcTWteYGNb',visible:true}
  ],
  serviceLinks: [
   {key:'policy',nameAr:'سياسة الاستبدال والاسترجاع والضمان',nameEn:'Exchange, return & warranty policy',url:'policy.html',visible:true},
   {key:'care',nameAr:'تعليمات الغسيل والعناية',nameEn:'Washing & care instructions',url:'care-guide.html',visible:true},
   {key:'map',nameAr:'موقعنا على الخريطة',nameEn:'Find us on the map',url:'https://maps.app.goo.gl/yrkZdwX5KG5s3kSA8',visible:true},
   {key:'review',nameAr:'تقييمك يهمنا',nameEn:'Your feedback matters',url:'customer-review.html',visible:true},
   {key:'hours',nameAr:'مواعيد العمل',nameEn:'Business hours',url:'business-hours.html',visible:true},
   {key:'terms',nameAr:'شروط الاستخدام',nameEn:'Terms of Service',url:'./terms.html',visible:true},
   {key:'privacy',nameAr:'سياسة الخصوصية',nameEn:'Privacy Policy',url:'./privacy.html',visible:true},
   {key:'extra',nameAr:'رابط إضافي',nameEn:'Additional link',url:'',visible:false}
  ],
  policy:{titleAr:'سياسة الاستبدال والاسترجاع والضمان',titleEn:'Exchange, Returns & Warranty Policy',sections:[]},
  legalPages:{terms:{titleAr:'شروط الاستخدام',titleEn:'Terms of Service',introAr:'',introEn:'',sections:[],visible:true},privacy:{titleAr:'سياسة الخصوصية',titleEn:'Privacy Policy',introAr:'',introEn:'',sections:[],visible:true}},
  footer:{thankYouAr:'شكراً لاختيارك',thankYouEn:'Thank you for choosing us',serviceAr:'نسعد بخدمتك دائماً',serviceEn:'We are always happy to serve you',tagline:'ELEGANCE IN EVERY DETAIL',copyrightAr:'جميع الحقوق محفوظة © 2026 LUX WEAR',copyrightEn:'© 2026 LUX WEAR. All Rights Reserved.'},
  visibility:{contact:true,follow:true,services:true,legal:true}
 };
 let model=JSON.parse(JSON.stringify(defaults)), loaded=false;
 const notice = message => { if ($('pcmNotice')) $('pcmNotice').textContent = message; };
 function validUrl(value){try{return ['http:','https:'].includes(new URL(String(value),window.location.href).protocol)}catch(_){return false}}
 function setPath(path,value){const parts=path.split('.');let target=model;for(let i=0;i<parts.length-1;i++)target=target[parts[i]];target[parts[parts.length-1]]=value;}
 function field(label,path,value,kind='input',full=false){
  const textarea=kind==='textarea',cls='pcm-field'+(full?' full':'');
  return '<div class="'+cls+'"><label>'+label+'</label>'+(textarea
   ?'<textarea data-pcm-field="'+path+'">'+esc(value)+'</textarea>'
   :'<input type="text" data-pcm-field="'+path+'" value="'+esc(value)+'" '+(path.endsWith('.url')?'class="pcm-url"':'')+'>')+'</div>';
 }
 function header(title,path,visible){return '<div class="pcm-record-head"><h4>'+esc(title)+'</h4><label class="pcm-toggle"><input type="checkbox" data-pcm-field="'+path+'" '+(visible?'checked':'')+'> ظاهر على الموقع</label></div>';}
 function renderPages(){
  const independentViews=new Set(['hours','care']);
  $('pcmPages').innerHTML=model.pages.map((x,i)=>({item:x,index:i})).filter(({item})=>!independentViews.has(item.key)).map(({item:x,index:i})=>'<article class="pcm-record">'+header(x.titleAr+' / '+x.titleEn,'pages.'+i+'.visible',x.visible)+'<div class="pcm-fields">'+
   field('العنوان بالعربية','pages.'+i+'.headingAr',x.headingAr)+field('Title in English','pages.'+i+'.headingEn',x.headingEn)+
   field('الوصف بالعربية','pages.'+i+'.descriptionAr',x.descriptionAr,'textarea')+field('Description in English','pages.'+i+'.descriptionEn',x.descriptionEn,'textarea')+
   '</div></article>').join('');
 }
 function renderLinks(target,list,path){
  const addButton=path==='serviceLinks'?'<button type="button" class="btn" data-pcm-add-service>＋ إضافة رابط خدمة</button>':'';
  const independentViews=new Set(['hours','care']);
  const visibleItems=list.map((item,index)=>({item,index})).filter(({item})=>path!=='serviceLinks'||!independentViews.has(item.key));
  $(target).innerHTML=addButton+visibleItems.map(({item:x,index:i})=>'<article class="pcm-record">'+header((x.nameAr||'')+' / '+(x.nameEn||''),path+'.'+i+'.visible',x.visible)+'<div class="pcm-fields">'+
   field('الاسم بالعربية',path+'.'+i+'.nameAr',x.nameAr)+field('Name in English',path+'.'+i+'.nameEn',x.nameEn)+
   field('الوصف بالعربية',path+'.'+i+'.descriptionAr',x.descriptionAr||'','textarea')+field('Description in English',path+'.'+i+'.descriptionEn',x.descriptionEn||'','textarea')+
   field('الرابط URL',path+'.'+i+'.url',x.url,'input',true)+'</div></article>').join('');
 }
 function renderSocialGroup(target,group){
  const list=model.socialLinks.map((item,index)=>({item,index})).filter(x=>x.item.group===group);
  $(target).innerHTML=list.map(({item:x,index:i})=>'<article class="pcm-record">'+header((x.nameAr||'')+' / '+(x.nameEn||''),'socialLinks.'+i+'.visible',x.visible)+'<div class="pcm-fields">'+
   field('الاسم بالعربية','socialLinks.'+i+'.nameAr',x.nameAr)+field('Name in English','socialLinks.'+i+'.nameEn',x.nameEn)+
   field('الوصف بالعربية','socialLinks.'+i+'.descriptionAr',x.descriptionAr||'','textarea')+field('Description in English','socialLinks.'+i+'.descriptionEn',x.descriptionEn||'','textarea')+
   field('الرابط URL','socialLinks.'+i+'.url',x.url,'input',true)+'</div></article>').join('');
 }
 async function readPolicyDefaults(){
  try{
   const response=await fetch('../policy.html',{cache:'no-store'});if(!response.ok)return;
   const doc=new DOMParser().parseFromString(await response.text(),'text/html');
   const title=doc.querySelector('.main-title');
   if(title){model.policy.titleAr=title.dataset.ar||title.textContent;model.policy.titleEn=title.dataset.en||title.textContent;}
   model.policy.sections=[...doc.querySelectorAll('#policy .card')].map(card=>({
    titleAr:card.querySelector('.content h2')?.dataset.ar||'',titleEn:card.querySelector('.content h2')?.dataset.en||'',
    items:[...card.querySelectorAll('.point p')].map(p=>({ar:p.dataset.ar||p.textContent,en:p.dataset.en||p.textContent}))
   }));
  }catch(error){console.warn('Policy defaults could not be loaded',error);}
 }
 async function readLegalDefaults(){
  for(const key of ['terms','privacy']){
   try{const response=await fetch('../'+key+'.html',{cache:'no-store'});if(!response.ok)continue;
    const doc=new DOMParser().parseFromString(await response.text(),'text/html'),page=model.legalPages[key],title=doc.querySelector('.title'),intro=doc.querySelector('.intro');
    if(title){page.titleAr=title.dataset.ar||title.textContent.trim();page.titleEn=title.dataset.en||title.textContent.trim();}
    if(intro){page.introAr=intro.dataset.ar||intro.textContent.trim();page.introEn=intro.dataset.en||intro.textContent.trim();}
    page.sections=[...doc.querySelectorAll('.content .section')].map(section=>{const h=section.querySelector('h2'),p=section.querySelector('p');return {titleAr:h?.dataset.ar||h?.textContent.trim()||'',titleEn:h?.dataset.en||h?.textContent.trim()||'',bodyAr:p?.dataset.ar||p?.textContent.trim()||'',bodyEn:p?.dataset.en||p?.textContent.trim()||''};});
   }catch(error){console.warn('Legal page defaults could not be loaded:',key,error);}
  }
 }
 function renderLegalPages(){
  const labels={terms:['شروط الاستخدام','Terms of Service'],privacy:['سياسة الخصوصية','Privacy Policy']};
  $('pcmLegalPages').innerHTML=Object.entries(labels).map(([key,names])=>{const page=model.legalPages[key]||{sections:[]};
   return '<article class="pcm-record pcm-legal-record"><div class="pcm-record-head"><h4>'+names[0]+' / '+names[1]+'</h4><label class="pcm-toggle"><input type="checkbox" data-pcm-field="legalPages.'+key+'.visible" '+(page.visible!==false?'checked':'')+'> ظاهر على الموقع</label></div>'+
   '<div class="pcm-fields">'+field('عنوان الصفحة بالعربية','legalPages.'+key+'.titleAr',page.titleAr)+field('Page title in English','legalPages.'+key+'.titleEn',page.titleEn)+field('المقدمة بالعربية','legalPages.'+key+'.introAr',page.introAr,'textarea')+field('Introduction in English','legalPages.'+key+'.introEn',page.introEn,'textarea')+'</div>'+
   (page.sections||[]).map((section,i)=>'<section class="pcm-policy-section"><div class="pcm-record-head"><h4>القسم '+(i+1)+'</h4><button type="button" class="btn" data-pcm-remove-legal-section="'+key+':'+i+'">حذف القسم</button></div><div class="pcm-fields">'+
   field('عنوان القسم بالعربية','legalPages.'+key+'.sections.'+i+'.titleAr',section.titleAr)+field('Section title in English','legalPages.'+key+'.sections.'+i+'.titleEn',section.titleEn)+field('النص بالعربية','legalPages.'+key+'.sections.'+i+'.bodyAr',section.bodyAr,'textarea')+field('Text in English','legalPages.'+key+'.sections.'+i+'.bodyEn',section.bodyEn,'textarea')+'</div></section>').join('')+
   '<button type="button" class="btn" data-pcm-add-legal-section="'+key+'">＋ إضافة قسم جديد</button></article>';
  }).join('');
 }
 function renderPolicy(){
  const sections=model.policy.sections||[];
  $('pcmPolicy').innerHTML='<article class="pcm-record"><div class="pcm-fields">'+
   field('عنوان السياسة بالعربية','policy.titleAr',model.policy.titleAr)+field('Policy title in English','policy.titleEn',model.policy.titleEn)+'</div></article>'+
   sections.map((section,i)=>'<section class="pcm-policy-section"><h4>القسم '+(i+1)+'</h4><div class="pcm-fields">'+
    field('عنوان القسم بالعربية','policy.sections.'+i+'.titleAr',section.titleAr)+field('Section title in English','policy.sections.'+i+'.titleEn',section.titleEn)+'</div>'+
    section.items.map((item,j)=>'<div class="pcm-policy-item">'+field('البند '+(j+1)+' بالعربية','policy.sections.'+i+'.items.'+j+'.ar',item.ar,'textarea')+
    field('Item '+(j+1)+' in English','policy.sections.'+i+'.items.'+j+'.en',item.en,'textarea')+'</div>').join('')+
    '<button type="button" class="btn" data-pcm-add-policy-item="'+i+'">＋ إضافة بند للقسم</button></section>').join('');
 }
 function renderFooter(){
  const f=model.footer||{};
  $('pcmFooter').innerHTML='<article class="pcm-record"><div class="pcm-fields">'+
   field('رسالة الشكر بالعربية','footer.thankYouAr',f.thankYouAr||'')+field('Thank-you message in English','footer.thankYouEn',f.thankYouEn||'')+
   field('رسالة الخدمة بالعربية','footer.serviceAr',f.serviceAr||'')+field('Service message in English','footer.serviceEn',f.serviceEn||'')+
   field('العبارة التعريفية','footer.tagline',f.tagline||'','input',true)+
   field('حقوق النشر بالعربية','footer.copyrightAr',f.copyrightAr||'','textarea')+field('Copyright in English','footer.copyrightEn',f.copyrightEn||'','textarea')+
   '</div></article>';
 }
 function renderVisibility(){
  const rows=[['contact','قسم تواصل معنا','Contact section'],['follow','قسم تابعنا عبر','Follow us section'],['services','دليل الخدمات','Services guide'],['legal','روابط الشروط والخصوصية','Legal links']];
  $('pcmVisibility').innerHTML=rows.map(([key,ar,en])=>'<article class="pcm-record"><label class="pcm-toggle"><input type="checkbox" data-pcm-field="visibility.'+key+'" '+(model.visibility[key]?'checked':'')+'> '+ar+' <span style="opacity:.6">/ '+en+'</span></label></article>').join('');
 }
 function validateBilingualFields(){
  const pairs=[];
  (model.pages||[]).forEach((x,i)=>{pairs.push(['pages.'+i+'.headingAr','pages.'+i+'.headingEn','عنوان '+(x.titleAr||'الصفحة')]);pairs.push(['pages.'+i+'.descriptionAr','pages.'+i+'.descriptionEn','وصف '+(x.titleAr||'الصفحة')]);});
  (model.socialLinks||[]).forEach((x,i)=>{pairs.push(['socialLinks.'+i+'.nameAr','socialLinks.'+i+'.nameEn','اسم رابط '+(x.nameAr||x.key)]);pairs.push(['socialLinks.'+i+'.descriptionAr','socialLinks.'+i+'.descriptionEn','وصف رابط '+(x.nameAr||x.key)]);});
  (model.serviceLinks||[]).forEach((x,i)=>pairs.push(['serviceLinks.'+i+'.nameAr','serviceLinks.'+i+'.nameEn','اسم خدمة '+(x.nameAr||x.key)]));
  pairs.push(['policy.titleAr','policy.titleEn','عنوان سياسة الاستبدال']);
  pairs.push(['footer.thankYouAr','footer.thankYouEn','رسالة الشكر في التذييل']);pairs.push(['footer.serviceAr','footer.serviceEn','رسالة الخدمة في التذييل']);pairs.push(['footer.copyrightAr','footer.copyrightEn','حقوق النشر في التذييل']);
  (model.policy.sections||[]).forEach((x,i)=>{pairs.push(['policy.sections.'+i+'.titleAr','policy.sections.'+i+'.titleEn','عنوان قسم السياسة '+(i+1)]);(x.items||[]).forEach((item,j)=>pairs.push(['policy.sections.'+i+'.items.'+j+'.ar','policy.sections.'+i+'.items.'+j+'.en','بند السياسة '+(i+1)+'-'+(j+1)]));});
  for(const key of ['terms','privacy']){
   const x=model.legalPages?.[key];if(!x)continue;
   const label=key==='terms'?'شروط الاستخدام':'سياسة الخصوصية';
   pairs.push(['legalPages.'+key+'.titleAr','legalPages.'+key+'.titleEn','عنوان '+label]);
   pairs.push(['legalPages.'+key+'.introAr','legalPages.'+key+'.introEn','مقدمة '+label]);
   (x.sections||[]).forEach((section,i)=>{pairs.push(['legalPages.'+key+'.sections.'+i+'.titleAr','legalPages.'+key+'.sections.'+i+'.titleEn','عنوان قسم '+label+' '+(i+1)]);pairs.push(['legalPages.'+key+'.sections.'+i+'.bodyAr','legalPages.'+key+'.sections.'+i+'.bodyEn','نص قسم '+label+' '+(i+1)]);});
  }
  for(const [arPath,enPath,label] of pairs){
   const ar=String(arPath.split('.').reduce((o,k)=>o?.[k],model)??'').trim();
   const en=String(enPath.split('.').reduce((o,k)=>o?.[k],model)??'').trim();
   if(Boolean(ar)!==Boolean(en)){
    const missing=ar?'الإنجليزية':'العربية';
    notice('لا يمكن الحفظ: '+label+' يحتاج استكمال اللغة '+missing+'.');
    const target=$('content').querySelector('[data-pcm-field="'+(ar?enPath:arPath)+'"]');
    if(target){target.focus();target.scrollIntoView({behavior:'smooth',block:'center'});}
    return false;
   }
  }
  for(const list of [model.socialLinks,model.serviceLinks])for(const item of list){
   if(item.visible&&(!String(item.nameAr||'').trim()||!String(item.nameEn||'').trim())){
    notice('لا يمكن النشر: يجب كتابة اسم العنصر بالعربية والإنجليزية أو إخفاؤه.');
    return false;
   }
  }
  return true;
 }
 function render(){
  renderPages();renderSocialGroup('pcmContact','contact');renderSocialGroup('pcmSocial','follow');renderLinks('pcmServices',model.serviceLinks,'serviceLinks');renderPolicy();renderLegalPages();renderVisibility();renderFooter();
  $('pcmPagesCount').textContent=model.pages.length;$('pcmSocialCount').textContent=model.socialLinks.length;$('pcmServicesCount').textContent=model.serviceLinks.length;
  $('pcmPolicyCount').textContent=(model.policy.sections||[]).reduce((n,s)=>n+s.items.length,0);
 }
 const subnavConfig={
  content:[['pages','الصفحات والنصوص'],['legal','الشروط والخصوصية']],
  contact:[['text','بيانات التواصل'],['links','وسائل الاتصال'],['visibility','الظهور']],
  follow:[['text','بيانات الحسابات'],['links','روابط الحسابات'],['visibility','الظهور']],
  services:[['text','النصوص والبيانات'],['links','الروابط'],['visibility','الظهور']],
  policy:[['titles','العناوين والأقسام'],['clauses','بنود السياسة']],
  footer:[['messages','الرسائل'],['tagline','العبارة التعريفية'],['copyright','حقوق النشر']],
  visibility:[['visibility','إعدادات الظهور']],
  meta:[['settings','الإعدادات العامة']]
 };
 let activeMain='overview',activeSub='';
 function prepareSubparts(key){
  const panel=$('content').querySelector('[data-pcm-panel="'+key+'"]');
  if(!panel)return;
  panel.querySelectorAll('.pcm-field').forEach(field=>{
   const path=field.querySelector('[data-pcm-field]')?.dataset.pcmField||'';
   let part='text';
   if(/\.url$/.test(path))part='links';
   if(path.startsWith('footer.'))part=path.includes('copyright')?'copyright':path==='footer.tagline'?'tagline':'messages';
   if(path.startsWith('policy.'))part=path.includes('.items.')?'clauses':'titles';
   if(path.startsWith('pages.'))part='pages';
   if(path.startsWith('legalPages.'))part='legal';
   field.dataset.pcmPart=part;field.classList.add('pcm-subpart');
  });
  panel.querySelectorAll('.pcm-record-head .pcm-toggle').forEach(el=>{el.dataset.pcmPart='visibility';el.classList.add('pcm-subpart');});
  if(key==='content'){
   const pages=panel.querySelector('#pcmPages'),legal=panel.querySelector('#pcmLegalPages');
   if(pages){pages.dataset.pcmPart='pages';pages.classList.add('pcm-subsection-item');}
   if(legal){legal.dataset.pcmPart='legal';legal.classList.add('pcm-subsection-item');}
  }
  if(key==='policy'){
   panel.querySelectorAll('.pcm-policy-item,[data-pcm-add-policy-item]').forEach(el=>{el.dataset.pcmPart='clauses';el.classList.add('pcm-subsection-item');});
   panel.querySelectorAll(':scope > #pcmPolicy > .pcm-record,:scope > #pcmPolicy > .pcm-policy-section').forEach(el=>{el.dataset.pcmPart='titles';el.classList.add('pcm-subsection-item');});
  }
  panel.querySelectorAll('[data-pcm-add-service]').forEach(el=>{el.dataset.pcmPart='links';el.classList.add('pcm-subpart');});
  if(key==='visibility')panel.querySelectorAll('#pcmVisibility .pcm-toggle').forEach(el=>{el.dataset.pcmPart='visibility';el.classList.add('pcm-subpart');});
  if(key==='meta'){const settings=panel.querySelector('#settingsRows');if(settings){settings.dataset.pcmPart='settings';settings.classList.add('pcm-subsection-item');}}
 }
 function applySub(key,sub){
  const panel=$('content').querySelector('[data-pcm-panel="'+key+'"]');if(!panel)return;
  panel.querySelectorAll('[data-pcm-part]').forEach(el=>{el.hidden=el.dataset.pcmPart!==sub;});
  panel.querySelectorAll('[data-pcm-tab-sub]').forEach(btn=>btn.classList.toggle('active',btn.dataset.pcmTabSub===sub));
  activeSub=sub;
 }
 function activatePanel(key){
  const root=$('content');let found=false;
  root.querySelectorAll('[data-pcm-panel]').forEach(panel=>{const active=panel.dataset.pcmPanel===key;panel.hidden=!active;panel.classList.toggle('active',active);if(active)found=true;});
  root.querySelectorAll('.pcm-side button').forEach(button=>button.classList.toggle('active',(button.dataset.pcmTabOpen||'')===key));
  activeMain=key;
  const nav=$('pcmSubnav'),items=subnavConfig[key]||[];
  nav.innerHTML=items.map(([id,label])=>'<button type="button" data-pcm-tab-sub="'+id+'">'+label+'</button>').join('');
  if(items.length){prepareSubparts(key);applySub(key,items[0][0]);}
  else nav.innerHTML='';
  return found;
 }
 document.querySelectorAll('#content [data-pcm-tab]').forEach(button=>button.addEventListener('click',()=>activatePanel(button.dataset.pcmTab)));
 $('content').addEventListener('click',event=>{const sub=event.target.closest('[data-pcm-tab-sub]');if(sub)applySub(activeMain,sub.dataset.pcmTabSub);});
 activatePanel('overview');
 $('content').addEventListener('input',event=>{const el=event.target;if(el.matches('[data-pcm-field]')&&el.type!=='checkbox')setPath(el.dataset.pcmField,el.value);});
 $('content').addEventListener('change',event=>{const el=event.target;if(el.matches('[data-pcm-field]'))setPath(el.dataset.pcmField,el.type==='checkbox'?el.checked:el.value);});
 $('content').addEventListener('click',event=>{
  if(event.target.closest('[data-pcm-add-service]')){
   const n=model.serviceLinks.filter(x=>x.key.startsWith('custom_')).length+1;
   model.serviceLinks.push({key:'custom_'+n,nameAr:'رابط إضافي',nameEn:'Additional link',descriptionAr:'',descriptionEn:'',url:'',visible:true});renderLinks('pcmServices',model.serviceLinks,'serviceLinks');$('pcmServicesCount').textContent=model.serviceLinks.length;
  }
  const addPolicy=event.target.closest('[data-pcm-add-policy-item]');
  if(addPolicy){const i=Number(addPolicy.dataset.pcmAddPolicyItem);model.policy.sections[i].items.push({ar:'',en:''});renderPolicy();$('pcmPolicyCount').textContent=(model.policy.sections||[]).reduce((n,s)=>n+s.items.length,0);}
  const addLegal=event.target.closest('[data-pcm-add-legal-section]');
  if(addLegal){const key=addLegal.dataset.pcmAddLegalSection;model.legalPages[key].sections.push({titleAr:'قسم جديد',titleEn:'New section',bodyAr:'',bodyEn:''});renderLegalPages();}
  const removeLegal=event.target.closest('[data-pcm-remove-legal-section]');
  if(removeLegal){const [key,index]=removeLegal.dataset.pcmRemoveLegalSection.split(':');if(window.confirm('هل تريد حذف هذا القسم؟')){model.legalPages[key].sections.splice(Number(index),1);renderLegalPages();}}
 });

 async function load(){
  notice('جارٍ تحميل إعدادات المحتوى...');await readPolicyDefaults();await readLegalDefaults();
  const {data,error}=await supabase.from('site_settings').select('setting_value').eq('setting_key',settingKey).maybeSingle();
  if(error){notice('تعذر قراءة إعدادات المحتوى: '+error.message);console.error(error);render();return;}
  if(data?.setting_value){
   try{const saved=typeof data.setting_value==='string'?JSON.parse(data.setting_value):data.setting_value;
    model={...model,...saved,pages:saved.pages||model.pages,socialLinks:saved.socialLinks||model.socialLinks,serviceLinks:saved.serviceLinks||model.serviceLinks,policy:saved.policy||model.policy,legalPages:{...model.legalPages,...(saved.legalPages||{}),terms:{...model.legalPages.terms,...(saved.legalPages?.terms||{})},privacy:{...model.legalPages.privacy,...(saved.legalPages?.privacy||{})}},visibility:{...model.visibility,...saved.visibility},footer:{...model.footer,...(saved.footer||{})}};
   }catch(error){notice('الإعدادات المحفوظة غير صالحة؛ لم يتم تغييرها.');console.error(error);render();return;}
  }
  loaded=true;render();notice('تم تحميل المحتوى. عدّل الحقول ثم اضغط حفظ ونشر التعديلات.');
 }
 $('content').addEventListener('click',event=>{
  const tabButton=event.target.closest('[data-pcm-tab-open]');
  if(tabButton){activatePanel(tabButton.dataset.pcmTabOpen);return;}
  const viewButton=event.target.closest('[data-pcm-open-view]');
  if(viewButton){document.querySelector('#nav button[data-view="'+viewButton.dataset.pcmOpenView+'"]')?.click();}
 });
 $('pcmSave').addEventListener('click',async()=>{
  if(!loaded){notice('لم يتم تحميل البيانات بعد؛ لم يتم الحفظ.');return;}
  if(!validateBilingualFields())return;
  for(const list of [model.socialLinks,model.serviceLinks])for(const item of list){if(item.visible&&(!String(item.url||'').trim()||!validUrl(item.url))){notice('يوجد رابط ظاهر بدون URL. أضف الرابط أو أخفِ العنصر قبل الحفظ.');return;}}
  if(!window.confirm('هل تريد حفظ ونشر تعديلات محتويات الصفحات والروابط والسياسات على الموقع؟'))return;
  const button=$('pcmSave');button.disabled=true;button.textContent='جارٍ الحفظ...';
  try{
   const value=JSON.stringify(model);
   const {data,error}=await supabase.from('site_settings').select('setting_key').eq('setting_key',settingKey).maybeSingle();if(error)throw error;
   const result=data?await supabase.from('site_settings').update({setting_value:value}).eq('setting_key',settingKey):await supabase.from('site_settings').insert({setting_key:settingKey,setting_value:value});
   if(result.error)throw result.error;notice('تم حفظ ونشر التعديلات. أعد تحميل الموقع العام لمشاهدة التحديثات.');
  }catch(error){console.error(error);notice('تعذر حفظ التعديلات: '+(error.message||'خطأ غير معروف'));}
  finally{button.disabled=false;button.textContent='حفظ ونشر التعديلات';}
 });
 await load();
}