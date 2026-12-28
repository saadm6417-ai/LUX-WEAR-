import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.117.2';
export const supabase = createClient('https://hxyxwvpipnlxjyyoptyb.supabase.co','sb_publishable__jpC6S1gt3PYgGa-CLn_FA_1WdtqakK',{auth:{persistSession:true,storage:sessionStorage,autoRefreshToken:true,detectSessionInUrl:true,experimental:{passkey:true}}});
let luxAdminSessionCheck=null;
export function requireLuxAdmin(){
 if(!luxAdminSessionCheck){
  luxAdminSessionCheck=(async()=>{
   const {data:{session},error}=await supabase.auth.getSession();
   if(error||!session){location.replace('admin-login.html');return null;}
   const {data:manager,error:managerError}=await supabase.from('admin_users').select('user_id').eq('user_id',session.user.id).maybeSingle();
   if(!managerError&&manager){session.luxwearRole='manager';session.luxwearPermissions=null;session.isLuxwearManager=true;return session;}
   const {data:employee,error:employeeError}=await supabase.from('luxwear_employee_accounts').select('user_id,employee_id,permissions,is_active').eq('user_id',session.user.id).eq('is_active',true).maybeSingle();
   if(employeeError||!employee){await supabase.auth.signOut();location.replace('admin-login.html?access=denied');return null;}
   session.luxwearRole='employee';session.luxwearPermissions=employee.permissions||{};session.luxwearEmployeeId=employee.employee_id;session.isLuxwearManager=false;
   const visibilityStyle=document.createElement('style');visibilityStyle.textContent='#nav button[hidden],.view[hidden]{display:none!important}';document.head.appendChild(visibilityStyle);\n   const allowed=(section,action)=>Boolean(session.luxwearPermissions?.[section]?.[action]);
   document.querySelectorAll('#nav button[data-view]').forEach(button=>{button.hidden=!allowed(button.dataset.view,'visible')||!allowed(button.dataset.view,'view');});
   document.querySelectorAll('.view[id]').forEach(view=>{view.hidden=!allowed(view.id,'view');});
   const first=document.querySelector('#nav button[data-view]:not([hidden])');if(first)first.click();
   return session;
  })().catch(error=>{console.error('Dashboard authorization check failed:',error);location.replace('admin-login.html');return null;});
 }
 return luxAdminSessionCheck;
}