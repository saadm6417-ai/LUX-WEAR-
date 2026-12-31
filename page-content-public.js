(async()=>{
 const db=window.luxwearSupabase;if(!db)return;
 const settingKey='homepage_content_manager';
 const applyText=(node,ar,en)=>{if(!node)return;node.dataset.ar=ar||'';node.dataset.en=en||'';node.textContent=document.documentElement.lang==='en'?(en||ar||''):(ar||en||'');};
 const applyLink=(node,item,social)=>{
  if(!node||!item)return;node.href=item.url||'#';node.hidden=item.visible===false;node.style.display=item.visible===false?'none':'';
  if(social){applyText(node.querySelector('.social-name'),item.nameAr,item.nameEn);applyText(node.querySelector('.social-desc'),item.descriptionAr,item.descriptionEn);node.setAttribute('aria-label',item.nameEn||item.nameAr||'LUX WEAR');}
  else{
   const label=node.querySelector('.action-text');
   if(label){
    const textTarget=label.matches('[data-ar][data-en]')?label:(label.querySelector('[data-ar][data-en]')||label);
    applyText(textTarget,item.nameAr,item.nameEn);
   }else applyText(node,item.nameAr,item.nameEn);
  }
 };
 try{
  const {data,error}=await db.from('site_settings').select('setting_value').eq('setting_key',settingKey).maybeSingle();if(error||!data?.setting_value)return;
  const config=typeof data.setting_value==='string'?JSON.parse(data.setting_value):data.setting_value;
  const pages=config.pages||[],home=pages.find(x=>x.key==='home'),about=pages.find(x=>x.key==='about');
  if(home){const topTitle=document.querySelector('.top .title'),topSubtitle=document.querySelector('.top .subtitle');applyText(topTitle,home.headingAr,home.headingEn);applyText(topSubtitle,home.descriptionAr,home.descriptionEn);if(topTitle)topTitle.hidden=home.visible===false;if(topSubtitle)topSubtitle.hidden=home.visible===false;}
  if(about){const intro=document.querySelector('.welcome');if(intro)intro.hidden=about.visible===false;applyText(document.querySelector('.welcome-kicker'),about.headingAr,about.headingEn);applyText(document.querySelector('.welcome-note'),about.descriptionAr,about.descriptionEn);}
  const contactTitle=pages.find(x=>x.key==='contact'),followTitle=pages.find(x=>x.key==='follow'),servicesTitle=pages.find(x=>x.key==='services');
  if(contactTitle){applyText(document.querySelector('#contactTitle span'),contactTitle.headingAr,contactTitle.headingEn);const n=document.querySelector('[data-cms-section="contact"]');if(n)n.hidden=contactTitle.visible===false;}
  if(followTitle){applyText(document.querySelector('#followTitle span'),followTitle.headingAr,followTitle.headingEn);const n=document.querySelector('[data-cms-section="follow"]');if(n)n.hidden=followTitle.visible===false;}
  if(servicesTitle){applyText(document.querySelector('#servicesTitle span'),servicesTitle.headingAr,servicesTitle.headingEn);const n=document.querySelector('[data-cms-section="services"]');if(n)n.hidden=servicesTitle.visible===false;}
  (config.socialLinks||[]).forEach(item=>applyLink(document.querySelector('[data-cms-link="'+item.key+'"]'),item,true));
  (config.serviceLinks||[]).forEach(item=>{
   const page=pages.find(x=>x.key===item.key);if(page)item.visible=item.visible!==false&&page.visible!==false;
   let node=document.querySelector('[data-cms-link="'+item.key+'"]');
   if(!node&&(item.key==='extra'||item.key.startsWith('custom_'))&&item.visible!==false){
    const grid=document.querySelector('[data-cms-section="services"] .grid');
    if(grid){node=document.createElement('a');node.className='action-card';node.dataset.cmsLink=item.key;node.innerHTML='<span class="action-icon" aria-hidden="true">↗</span><span class="action-text"></span><span class="action-arrow" aria-hidden="true">›</span>';grid.appendChild(node);}
   }
   if(item.key==='hours'&&node){
    node.href=item.url||'#';
    node.hidden=item.visible===false;
    node.style.display=item.visible===false?'none':'';
    applyText(node.querySelector('.hours-title'),item.nameAr,item.nameEn);
    applyText(node.querySelector('.hours-info small'),page?.descriptionAr||'ساعات استقبال العملاء',page?.descriptionEn||'Customer service hours');
   }else{
    applyLink(node,item,false);
   }
  });
  const v=config.visibility||{};
  for(const [key,selector] of Object.entries({contact:'[data-cms-section="contact"]',follow:'[data-cms-section="follow"]',services:'[data-cms-section="services"]',legal:'[data-cms-section="legal"]'})){const node=document.querySelector(selector);if(node)node.hidden=v[key]===false;}
  const footer=config.footer||{},footerRoot=document.querySelector('footer.footer');
  if(footerRoot){
   const thank=footerRoot.querySelector('p span:first-child'),service=footerRoot.querySelector('p span:nth-child(2)'),tagline=footerRoot.querySelector('.small'),copyright=footerRoot.querySelector('.copyright');
   if(footer.thankYouAr||footer.thankYouEn)applyText(thank,footer.thankYouAr,footer.thankYouEn);
   if(footer.serviceAr||footer.serviceEn)applyText(service,footer.serviceAr,footer.serviceEn);
   if(footer.tagline&&tagline)tagline.textContent=footer.tagline;
   if(footer.copyrightAr||footer.copyrightEn)applyText(copyright,footer.copyrightAr,footer.copyrightEn);if(copyright){const year=String(new Date().getFullYear());copyright.dataset.ar=(copyright.dataset.ar||'').replace(/20\\d{2}/g,year);copyright.dataset.en=(copyright.dataset.en||'').replace(/20\\d{2}/g,year);copyright.textContent=document.documentElement.lang==='en'?(copyright.dataset.en||copyright.dataset.ar):(copyright.dataset.ar||copyright.dataset.en);}
  }
  const root=document.getElementById('policy');
  if(root&&config.policy){
   applyText(root.querySelector('.main-title'),config.policy.titleAr,config.policy.titleEn);
   (config.policy.sections||[]).forEach((section,i)=>{
    const card=root.querySelectorAll('.card')[i];if(!card)return;
    applyText(card.querySelector('.content h2'),section.titleAr,section.titleEn);
    const content=card.querySelector('.content'),existing=[...card.querySelectorAll('.point')],items=section.items||[];
    items.forEach((item,j)=>{
     let point=existing[j];
     if(!point&&existing.length){point=existing[existing.length-1].cloneNode(true);card.querySelector('.content').appendChild(point);}
     if(point){point.hidden=false;point.style.display='';const number=point.querySelector('.number');if(number)number.textContent=String(j+1);applyText(point.querySelector('p'),item.ar,item.en);}
    });
    card.querySelectorAll('.point').forEach((point,j)=>{if(j>=items.length){point.hidden=true;point.style.display='none';}else{point.hidden=false;point.style.display='grid';}});
    if(content)content.style.gridTemplateRows='16% 9% repeat('+Math.max(1,items.length)+',1fr)';
   });
  }
 }catch(error){console.warn('LUX WEAR page content settings unavailable:',error);}
})();