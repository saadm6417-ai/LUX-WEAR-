(async()=>{
 const db=window.luxwearSupabase;if(!db)return;
 const key=location.pathname.toLowerCase().endsWith('/privacy.html')?'privacy':'terms';
 const root=document.getElementById('legal'),content=root?.querySelector('.content');if(!root||!content)return;
 const lang=()=>document.documentElement.lang==='en'?'en':'ar';
 const apply=(node,ar,en)=>{if(node){node.dataset.ar=ar||'';node.dataset.en=en||'';node.textContent=lang()==='en'?(en||ar||''):(ar||en||'');}};
 try{
  const {data,error}=await db.from('site_settings').select('setting_value').eq('setting_key','homepage_content_manager').maybeSingle();
  if(error||!data?.setting_value)return;
  const config=typeof data.setting_value==='string'?JSON.parse(data.setting_value):data.setting_value,page=config.legalPages?.[key];if(!page)return;
  const title=root.querySelector('.title'),intro=content.querySelector('.intro');apply(title,page.titleAr,page.titleEn);apply(intro,page.introAr,page.introEn);
  content.querySelectorAll('.section').forEach(node=>node.remove());
  (page.sections||[]).forEach(section=>{const card=document.createElement('section');card.className='section';const h=document.createElement('h2'),p=document.createElement('p');apply(h,section.titleAr,section.titleEn);apply(p,section.bodyAr,section.bodyEn);card.append(h,p);content.appendChild(card);});
  if(page.visible===false)content.hidden=true;
  const refresh=()=>{document.title='LUX WEAR | '+(lang()==='en'?(key==='terms'?'Terms of Service':'Privacy Policy'):(key==='terms'?'شروط الاستخدام':'سياسة الخصوصية'));};
  document.getElementById('languageToggle')?.addEventListener('click',()=>requestAnimationFrame(refresh));refresh();
 }catch(error){console.warn('LUX WEAR legal page content unavailable:',error);}
})();