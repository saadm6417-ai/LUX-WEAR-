import { supabase, requireLuxAdmin } from './luxwear-supabase.js?v=employee-access-20261228b';
const access=await requireLuxAdmin();
if(!access) throw new Error('Authenticated dashboard session required');
const root=document.getElementById('profile');
if(root){
 const $=id=>document.getElementById(id);
 const firstName=document.getElementById("managerFirstName");
 const lastName=document.getElementById("managerLastName");
 const phone=root.querySelector('input[placeholder="رقم الهاتف"]');
 const email=root.querySelector('input[placeholder="البريد الإلكتروني"]');
 const save=root.querySelector('.profile-actions button.primary');
 const note=$('passwordNotice');
 const photoNotice=$('profilePhotoNotice');
 const photoInput=$('profilePhotoInput');
 const avatarBtn=$('globalProfileAvatar');
 let user=null,avatarUrl='',avatarPath='',pendingPhotoFile=null,pendingPhotoDelete=false,profileBaseline=null,profileSaveInProgress=false;
 const profileValues=()=>({first:firstName?.value.trim()||'',last:lastName?.value.trim()||'',phone:phone?.value.trim()||'',email:email?.value.trim().toLowerCase()||''});
 const profileHasChanges=()=>!!profileBaseline&&(JSON.stringify(profileValues())!==JSON.stringify(profileBaseline)||!!pendingPhotoFile||pendingPhotoDelete);
 const updateSaveState=()=>{if(save){save.disabled=!profileHasChanges();save.setAttribute('aria-disabled',String(save.disabled));save.classList.toggle('is-disabled',save.disabled);}};
 if(save){save.disabled=true;save.setAttribute('aria-disabled','true');}
 [firstName,lastName,phone,email].forEach(field=>{field?.addEventListener('input',updateSaveState);field?.addEventListener('change',updateSaveState);});
 const say=(el,msg)=>{if(el)el.textContent=msg;};
 try{
  const {data,error}=await supabase.auth.getUser();if(error)throw error;
  user=data?.user;
  if(!user){say(note,'انتهت جلسة الحساب. يرجى تسجيل الدخول.');location.replace('./admin-login.html');}
  else{
   // Managers and employees use the same profile screen, backed by their own Auth user.
   // Employee permissions are never read from editable user metadata.
   {
   // Restore the account profile fields from the same Auth user (stable user_id after email change).
   const m=user.user_metadata||{};
   const legacyName=(m.full_name||m.name||m.display_name||'').trim();
   if(firstName)firstName.value=(m.first_name||legacyName.split(/\s+/)[0]||'').trim();
   if(lastName)lastName.value=(m.last_name||legacyName.split(/\s+/).slice(1).join(' ')||'').trim();
   const updateGreeting=()=>{if(typeof window.updateWelcomeGreeting==='function')window.updateWelcomeGreeting();};
   updateGreeting();
   firstName?.addEventListener('input',updateGreeting);
   firstName?.addEventListener('change',updateGreeting);
   if(phone)phone.value=m.phone||m.phone_number||'';
   if(email)email.value=user.email||'';
   profileBaseline=profileValues();updateSaveState();
   avatarUrl=m.avatar_url||m.picture||'';avatarPath=m.avatar_path||'';
   // Normalize older timestamped uploads to one predictable path for the manager view.
   const canonicalAvatarPath=user.id+'/avatar.jpg';
   if(avatarPath && avatarPath!==canonicalAvatarPath){
    try{
     const {data:oldPhoto,error:downloadError}=await supabase.storage.from('profile-avatars').download(avatarPath);
     if(!downloadError&&oldPhoto){
      const {error:uploadError}=await supabase.storage.from('profile-avatars').upload(canonicalAvatarPath,oldPhoto,{upsert:true,contentType:oldPhoto.type||'image/jpeg',cacheControl:'0'});
      if(!uploadError){
       const canonicalUrl=supabase.storage.from('profile-avatars').getPublicUrl(canonicalAvatarPath).data.publicUrl;
       const {data:updatedUser,error:updateError}=await supabase.auth.updateUser({data:{...m,avatar_url:canonicalUrl,avatar_path:canonicalAvatarPath}});
       if(!updateError){
        user=updatedUser.user||user;avatarUrl=canonicalUrl;avatarPath=canonicalAvatarPath;
        await supabase.storage.from('profile-avatars').remove([m.avatar_path]);
       }else await supabase.storage.from('profile-avatars').remove([canonicalAvatarPath]);
      }
     }
    }catch(migrationError){console.warn('Profile photo migration skipped:',migrationError);}
   }
   say(note,'تم تحميل بيانات الملف الشخصي للحساب.');
   }
  }
 }catch(e){say(note,'تعذر تحميل بيانات الحساب المعتمدة: '+(e?.message||'خطأ'));console.error(e);}

 const passkeyEnroll=document.createElement('button');passkeyEnroll.type='button';passkeyEnroll.textContent='تسجيل الدخول بالبصمة أو الوجه لهذا الجهاز';passkeyEnroll.style.cssText='margin:12px 0 0;padding:12px;border:1px solid #c6a36a;border-radius:10px;background:#24211b;color:#e1c38e;width:100%;flex:0 0 100%;order:99;font-weight:700;cursor:pointer';const profileActions=root.querySelector('.profile-actions');if(profileActions)profileActions.appendChild(passkeyEnroll);passkeyEnroll.addEventListener('click',async()=>{passkeyEnroll.disabled=true;try{const {data,error}=await supabase.auth.registerPasskey();if(error)throw error;}catch(e){console.warn('Passkey enrollment failed:',e);}finally{passkeyEnroll.disabled=false;}}); renderAvatar();
 avatarBtn?.addEventListener('click',()=>document.querySelector('#nav button[data-view="profile"]')?.click());
 const fullName=()=>[firstName?.value.trim(),lastName?.value.trim()].filter(Boolean).join(' ');
 const firstNameValue=()=>firstName?.value.trim()||'';
 const confirmOverlay=document.createElement('div');
 confirmOverlay.className='profile-confirm-overlay';
 confirmOverlay.innerHTML='<div class="profile-confirm-card" role="dialog" aria-modal="true" aria-labelledby="profileConfirmTitle"><div class="profile-confirm-icon">✦</div><h3 id="profileConfirmTitle">تأكيد التعديلات</h3><p class="profile-confirm-message">هل أنت متأكد من حفظ التعديلات على بيانات الملف الشخصي؟</p><div class="profile-confirm-actions"><button type="button" class="profile-confirm-yes">نعم، حفظ</button><button type="button" class="profile-confirm-no">إلغاء</button></div></div>';
 const confirmStyle=document.createElement('style');
 confirmStyle.textContent='.profile-confirm-overlay{position:fixed;inset:0;z-index:100000;display:none;place-items:center;padding:18px;background:rgba(0,0,0,.72);backdrop-filter:blur(5px)}.profile-confirm-overlay.open{display:grid}.profile-confirm-card{width:min(390px,100%);padding:25px 21px;border-radius:19px;text-align:center;background:linear-gradient(145deg,#202124,#151619);border:1px solid rgba(212,154,165,.65);box-shadow:0 22px 70px #0009;color:#f1eee8}.profile-confirm-icon{width:54px;height:54px;margin:0 auto 13px;border-radius:50%;display:grid;place-items:center;background:rgba(212,154,165,.12);color:#d8b783;font-size:25px}.profile-confirm-card h3{margin:0 0 10px;color:#e1c38e;font-size:18px}.profile-confirm-message{margin:0;color:#ddd;line-height:1.9;font-size:13px}.profile-confirm-actions{display:flex;gap:10px;margin-top:21px}.profile-confirm-actions button,.profile-confirm-ok{flex:1;padding:11px 14px;border-radius:10px;font:inherit;font-size:13px;font-weight:700;cursor:pointer}.profile-confirm-yes,.profile-confirm-ok{border:1px solid #c6a36a;background:#c6a36a;color:#16120c}.profile-confirm-no{border:1px solid #754f58;background:#292b2e;color:#f1eee8}.profile-confirm-success{width:58px;height:58px;margin:0 auto 14px;border-radius:50%;display:grid;place-items:center;background:rgba(107,183,154,.14);color:#6bb79a;font-size:31px}.profile-confirm-card.success .profile-confirm-actions{justify-content:center}.profile-confirm-card.success .profile-confirm-ok{flex:0 1 150px}';
 document.head.appendChild(confirmStyle);document.body.appendChild(confirmOverlay);
 const confirmCard=confirmOverlay.querySelector('.profile-confirm-card');
 const confirmMessage=confirmOverlay.querySelector('.profile-confirm-message');
 const confirmActions=confirmOverlay.querySelector('.profile-confirm-actions');
 const closeConfirm=()=>{confirmOverlay.classList.remove('open');};
 const showConfirm=()=>{confirmCard.classList.remove('success');const icon=confirmCard.querySelector('.profile-confirm-icon');icon.classList.remove('profile-confirm-success');icon.textContent='✦';icon.style.display='grid';confirmCard.querySelector('h3').textContent='تأكيد التعديلات';confirmMessage.textContent='هل أنت متأكد من حفظ التعديلات على بيانات الملف الشخصي؟';confirmActions.innerHTML='<button type="button" class="profile-confirm-yes">نعم، حفظ</button><button type="button" class="profile-confirm-no">إلغاء</button>';confirmOverlay.classList.add('open');};
 const showResult=(title,message)=>{confirmCard.classList.add('success');const icon=confirmCard.querySelector('.profile-confirm-icon');icon.classList.add('profile-confirm-success');icon.textContent='✓';confirmCard.querySelector('h3').textContent=title;confirmMessage.textContent=message;confirmActions.innerHTML='<button type="button" class="profile-confirm-ok">موافق</button>';confirmActions.querySelector('.profile-confirm-ok').addEventListener('click',closeConfirm);};
 confirmOverlay.addEventListener('click',e=>{if(e.target===confirmOverlay)closeConfirm();});
  confirmActions.addEventListener('click',e=>{const button=e.target instanceof Element?e.target.closest('button'):null;if(!button)return;if(button.classList.contains('profile-confirm-no')){e.preventDefault();closeConfirm();return;}if(button.classList.contains('profile-confirm-yes')){e.preventDefault();e.stopPropagation();saveProfile();}});
 async function saveProfile(){
  if(profileSaveInProgress||!user||!profileHasChanges())return;
  profileSaveInProgress=true;
  const confirmButton=confirmActions.querySelector('.profile-confirm-yes');
  if(confirmButton){confirmButton.disabled=true;confirmButton.textContent='جاري الحفظ...';confirmButton.style.opacity='.65';confirmButton.style.cursor='wait';}
  const nextEmail=email?.value.trim().toLowerCase()||user.email||'';
  const emailChanged=nextEmail!==user.email;
  const first=firstNameValue(),last=lastName?.value.trim()||'',combined=[first,last].filter(Boolean).join(' ');
  if(!first){showResult('بيانات ناقصة','من فضلك اكتب الاسم الأول قبل الحفظ.');return;}
  if(emailChanged&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)){showResult('البريد الإلكتروني غير صحيح','يرجى مراجعة عنوان البريد الإلكتروني والمحاولة مرة أخرى.');return;}
  const metadata={first_name:first,last_name:last,full_name:combined,name:combined,phone:phone?.value.trim()||''};
  let uploadedPath='',nextAvatarUrl=avatarUrl,nextAvatarPath=avatarPath;
  save.disabled=true;
  try{
   if(pendingPhotoFile){
    uploadedPath=user.id+'/avatar.jpg';
    const {error:uploadError}=await supabase.storage.from('profile-avatars').upload(uploadedPath,pendingPhotoFile,{upsert:true,contentType:pendingPhotoFile.type,cacheControl:'0'});
    if(uploadError)throw uploadError;
    nextAvatarPath=uploadedPath;
    nextAvatarUrl=supabase.storage.from('profile-avatars').getPublicUrl(uploadedPath).data.publicUrl;
    metadata.avatar_url=nextAvatarUrl;metadata.avatar_path=nextAvatarPath;
   }else if(pendingPhotoDelete){
    metadata.avatar_url=null;metadata.avatar_path=null;nextAvatarUrl='';nextAvatarPath='';
   }
   const updatePayload={data:metadata};if(emailChanged)updatePayload.email=nextEmail;
   const options=emailChanged?{emailRedirectTo:'https://saadm6417-ai.github.io/LUX-WEAR-/admin/admin-dashboard.html'}:undefined;
   const {data,error}=await supabase.auth.updateUser(updatePayload,options);if(error)throw error;
   user=data.user||user;
   const oldPath=avatarPath;avatarUrl=nextAvatarUrl;avatarPath=nextAvatarPath;
   pendingPhotoFile=null;pendingPhotoDelete=false;if(photoInput)photoInput.value='';
   renderAvatar();syncMenuAvatarPosition();
   if(oldPath&&oldPath!==avatarPath){const {error:removeError}=await supabase.storage.from('profile-avatars').remove([oldPath]);if(removeError)console.warn('Old profile photo cleanup failed:',removeError);}
   if(firstName)firstName.value=first;if(lastName)lastName.value=last;
   if(typeof window.updateWelcomeGreeting==='function')window.updateWelcomeGreeting();
   profileBaseline=profileValues();updateSaveState();
   say(photoNotice,'');say(note,'');
   showResult(emailChanged?'تم إرسال الطلب':'تم بنجاح',emailChanged?'تم إرسال طلب تأكيد تغيير البريد الإلكتروني. افتح رسالة التأكيد لإتمام التغيير.':'تم تحديث البيانات بنجاح.');
  }catch(e){
   if(uploadedPath)await supabase.storage.from('profile-avatars').remove([uploadedPath]);
   showResult('تعذر حفظ البيانات','تعذر تحديث البيانات: '+(e?.message||'خطأ'));console.error(e);
  }finally{profileSaveInProgress=false;updateSaveState();}
}
save?.addEventListener('click',()=>{if(profileHasChanges())showConfirm();});
function syncMenuAvatarPosition(){
  const hasPhoto=!!avatarUrl;
  document.body.classList.toggle('has-profile-avatar',hasPhoto);
  if(avatarBtn)avatarBtn.style.display=hasPhoto?'flex':'none';
 }
 function renderAvatar(){if(!avatarBtn)return;avatarBtn.innerHTML=avatarUrl?'<img src="'+avatarUrl.replace(/&/g,'&amp;').replace(/"/g,'&quot;')+'" alt="صورة الملف الشخصي">':'<span class="avatar-fallback">♙</span>';syncMenuAvatarPosition();}
 photoInput?.addEventListener('change',()=>{
  const file=photoInput.files?.[0];if(!file)return;
  if(!file.type.startsWith('image/')){say(photoNotice,'اختر صورة صالحة.');photoInput.value='';return;}
  if(file.size>5*1024*1024){say(photoNotice,'حجم الصورة لا يزيد عن 5 ميجابايت.');photoInput.value='';return;}
  pendingPhotoFile=file;pendingPhotoDelete=false;updateSaveState();say(photoNotice,'تم اختيار الصورة. اضغط «حفظ البيانات» لتأكيد التعديل وحفظها.');
 });
 $('deleteProfilePhoto')?.addEventListener('click',()=>{
  if(!avatarUrl&&!pendingPhotoFile){say(photoNotice,'لا توجد صورة محفوظة لحذفها.');return;}
  pendingPhotoFile=null;pendingPhotoDelete=!!avatarUrl;if(photoInput)photoInput.value='';
  updateSaveState();
  say(photoNotice,pendingPhotoDelete?'تم تجهيز حذف الصورة المحفوظة. اضغط «حفظ البيانات» لتأكيد الحذف.':'تم إلغاء الصورة المختارة؛ لا توجد تغييرات أخرى للحفظ.');
 });
 const modal=$('passwordModal'),open=$('openPasswordChange'),close=$('closePasswordChange'),change=$('changeProfilePassword'),msg=$('passwordModalNotice'),newPass=$('newProfilePassword'),confirmPass=$('confirmProfilePassword'),match=$('passwordMatchNotice');
 const closeModal=()=>{modal?.classList.remove('open');modal?.setAttribute('aria-hidden','true');};
 open?.addEventListener('click',()=>{say(msg,'');if(modal){modal.classList.add('open');modal.setAttribute('aria-hidden','false');newPass?.focus();}});
 close?.addEventListener('click',closeModal);modal?.addEventListener('click',e=>{if(e.target===modal)closeModal();});
 function resetConfirmState(){if(confirmPass){confirmPass.style.borderColor='';confirmPass.style.boxShadow='';}if(match){match.textContent='';match.style.display='none';}}
 function showPasswordSuccess(){const overlay=document.createElement('div');overlay.style.cssText='position:fixed;inset:0;z-index:99999;display:grid;place-items:center;padding:20px;background:rgba(0,0,0,.72);backdrop-filter:blur(5px);';overlay.innerHTML='<div style="width:min(390px,100%);padding:28px 22px;border-radius:20px;text-align:center;background:linear-gradient(145deg,#202124,#151619);border:1px solid rgba(198,163,106,.55);box-shadow:0 24px 80px #0009;color:#f1eee8"><div style="width:64px;height:64px;margin:0 auto 15px;border-radius:50%;display:grid;place-items:center;background:rgba(107,183,154,.14);color:#6bb79a;font-size:34px">✓</div><h3 style="margin:0 0 10px;color:#e1c38e;font-size:19px">تم بنجاح</h3><p style="margin:0;color:#ddd;line-height:1.8;font-size:14px">تم حفظ كلمة المرور الجديدة بنجاح.</p><button type="button" style="margin-top:22px;padding:10px 28px;border-radius:10px;border:1px solid #c6a36a;background:#c6a36a;color:#16120c;font-weight:bold">حسنًا</button></div>';overlay.querySelector('button').addEventListener('click',()=>overlay.remove());overlay.addEventListener('click',e=>{if(e.target===overlay)overlay.remove();});document.body.appendChild(overlay);}
 newPass?.addEventListener('input',resetConfirmState);confirmPass?.addEventListener('input',resetConfirmState);
 change?.addEventListener('click',async()=>{
  const n=newPass?.value||'',c=confirmPass?.value||'';
  resetConfirmState();
  if(!n||!c){say(msg,'من فضلك املأ الحقلين.');return;}if(n.length<12){say(msg,'كلمة المرور يجب ألا تقل عن 12 حرفًا.');return;}if(n!==c){say(msg,'كلمتا المرور غير متطابقتين.');if(confirmPass){confirmPass.style.borderColor='#ff4545';confirmPass.style.boxShadow='0 0 0 3px rgba(255,69,69,.38)';}if(match){match.textContent='كلمتا المرور غير متطابقتين. يرجى التأكد.';match.style.display='block';match.className='notice password-match-error';}return;}
  change.disabled=true;say(msg,'جارٍ تحديث كلمة المرور...');
  try{const {error}=await supabase.auth.updateUser({password:n});if(error)throw error;say(msg,'');newPass.value='';confirmPass.value='';resetConfirmState();showPasswordSuccess();closeModal();}
  catch(e){say(msg,'تعذر تغيير كلمة المرور: '+(e?.message||'خطأ'));console.error(e);}finally{change.disabled=false;}
 });
 document.querySelectorAll('[data-eye]').forEach(btn=>{const eye='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>';const eyeOff='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/><path d="M3 3l18 18"/></svg>';btn.innerHTML=eye;btn.addEventListener('click',()=>{const f=$(btn.dataset.eye);if(!f)return;f.type=f.type==='password'?'text':'password';btn.innerHTML=f.type==='text'?eyeOff:eye;btn.setAttribute('aria-label',f.type==='text'?'إخفاء كلمة المرور':'إظهار كلمة المرور');});});
 }
