import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.117.2';

export const supabase = createClient(
  'https://hxyxwvpipnlxjyyoptyb.supabase.co',
  'sb_publishable__jpC6S1gt3PYgGa-CLn_FA_1WdtqakK',
  { auth: { persistSession: true, storage: sessionStorage, autoRefreshToken: true, detectSessionInUrl: true, experimental: { passkey: true } } }
);

let luxAdminSessionCheck = null;
export function requireLuxAdmin() {
  // All dashboard modules share one authorization check during page startup.
  // This prevents parallel Supabase clients/modules from racing through auth
  // validation and triggering a false sign-out while the dashboard is reloading.
  if (!luxAdminSessionCheck) {
    luxAdminSessionCheck = (async () => {
      const { data: { session }, error } = await supabase.auth.getSession();
      if (error || !session) {
        location.replace('admin-login.html');
        return null;
      }
      const { data: admin, error: adminError } = await supabase
        .from('admin_users')
        .select('user_id')
        .eq('user_id', session.user.id)
        .maybeSingle();
      if (adminError || !admin) {
        await supabase.auth.signOut();
        location.replace('admin-login.html?access=denied');
        return null;
      }
      return session;
    })().catch(error => {
      console.error('Admin authorization check failed:', error);
      location.replace('admin-login.html');
      return null;
    });
  }
  return luxAdminSessionCheck;
}
