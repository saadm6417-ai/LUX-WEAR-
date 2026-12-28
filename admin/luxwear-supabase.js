import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.117.2';

export const supabase = createClient(
  'https://hxyxwvpipnlxjyyoptyb.supabase.co',
  'sb_publishable__jpC6S1gt3PYgGa-CLn_FA_1WdtqakK',
  { auth:{persistSession:true,storage:sessionStorage,autoRefreshToken:true,detectSessionInUrl:true,experimental:{passkey:true}} }
);

let luxAdminSessionCheck = null;

const ACTIONS = new Set(['visible','view','add','edit','delete']);
function employeeCan(session, section, action) {
  if (session?.isLuxwearManager) return true;
  if (!session || !ACTIONS.has(action)) return false;
  if (section === 'employees') return false;
  // Every employee can manage their own profile and password, not other employees.
  if (section === 'profile') return action === 'visible' || action === 'view' || action === 'edit';
  const p = session.luxwearPermissions?.[section];
  return Boolean(p && p[action]);
}

function inferAction(button) {
  const explicit = button.dataset.luxwearAction || button.dataset.permissionAction;
  if (explicit === 'write') return 'write';
  if (ACTIONS.has(explicit)) return explicit;
  const text = (button.getAttribute('aria-label') || button.title || button.textContent || '').trim().toLowerCase();
  const data = Object.keys(button.dataset).join(' ').toLowerCase();
  if (/delete|remove|حذف|مسح|إزالة/.test(text+' '+data)) return 'delete';
  if (/add|create|new|إضافة|اضافة|جديد|إضافة فترة|إضافة استثناء/.test(text+' '+data)) return 'add';
  if (/edit|تعديل|حفظ|نشر|اعتماد|رفض|publish|save|approve|reject/.test(text+' '+data)) return 'edit';
  return null;
}

function applyEmployeeUi(session) {
  if (!session || session.isLuxwearManager) return;
  const can = (section, action) => employeeCan(session, section, action);

  // The dashboard stylesheet sets display on active nav/views; enforce hidden
  // permissions above those rules so a previously saved view cannot remain visible.
  if (!document.getElementById('luxwearEmployeeHiddenGuard')) {
    const style = document.createElement('style');
    style.id = 'luxwearEmployeeHiddenGuard';
    style.textContent = '#nav button[hidden],.view[hidden]{display:none!important}';
    document.head.appendChild(style);
  }

  document.querySelectorAll('#nav button[data-view]').forEach(button => {
    const section = button.dataset.view;
    button.hidden = section === 'employees' || !can(section, 'view') || (section !== 'profile' && !can(section, 'visible'));
    button.setAttribute('aria-hidden', String(button.hidden));
  });
  document.querySelectorAll('.view[id]').forEach(view => {
    view.hidden = view.id === 'employees' || !can(view.id, 'view');
    if (view.hidden) view.classList.remove('active');
  });

  const applyActions = root => {
    const controls = root.matches?.('button,a,[role="button"],input[type="submit"]')
      ? [root, ...root.querySelectorAll?.('button,a,[role="button"],input[type="submit"]') || []]
      : [...root.querySelectorAll?.('button,a,[role="button"],input[type="submit"]') || []];
    for (const control of controls) {
      if (control.dataset.luxwearGuarded === '1') continue;
      const view = control.closest('.view[id]');
      if (!view || view.id === 'profile' || view.id === 'employees') continue;
      const action = inferAction(control);
      if (!action) continue;
      control.dataset.luxwearGuarded = '1';
      const allowed = can(view.id, action);
      if (!allowed) {
        control.hidden = true;
        control.setAttribute('aria-hidden', 'true');
        control.setAttribute('tabindex', '-1');
      }
    }
  };
  applyActions(document);
  const observer = new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) {
      if (node.nodeType === 1) applyActions(node);
    }
  });
  observer.observe(document.body, {childList:true,subtree:true});
  window.__luxwearEmployeeActionObserver = observer;

  document.addEventListener('click', event => {
    const button = event.target.closest('#nav button[data-view]');
    if (!button) return;
    const section = button.dataset.view;
    if (section === 'employees' || !can(section, 'view') || (section !== 'profile' && !can(section, 'visible'))) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const notice = document.getElementById('visitorsNotice');
      if (notice) notice.textContent = 'ليس لديك صلاحية لفتح هذا القسم.';
    }
  }, true);

  // Preserve the restored section when it is still allowed for this employee.
  // The inline dashboard script restores the saved section before this module finishes authorization.
  // Restore the employee's last section only after permissions have been applied.
  // Prefer the persistent value, then the tab-scoped fallback; never restore a hidden/unauthorized section.
  const savedView = (() => {
    try { return localStorage.getItem('luxwear-admin-current-view') || sessionStorage.getItem('luxwear-admin-current-view'); }
    catch (_) { try { return sessionStorage.getItem('luxwear-admin-current-view'); } catch (__) { return null; } }
  })();
  const savedButton = savedView
    ? document.querySelector('#nav button[data-view="'+savedView+'"]:not([hidden])')
    : null;
  const savedPanel = savedView ? document.getElementById(savedView) : null;
  const savedAllowed = savedButton && savedPanel && !savedPanel.hidden ? savedButton : null;
  const activeButton = document.querySelector('#nav button.active[data-view]:not([hidden])');
  const activePanel = activeButton ? document.getElementById(activeButton.dataset.view) : null;
  const activeAllowed = activeButton && activePanel && !activePanel.hidden ? activeButton : null;
  const first = document.querySelector('#nav button[data-view]:not([hidden])');
  const destination = savedAllowed || activeAllowed || first;
  const currentPanel = document.querySelector('.view.active[id]');
  if (destination && (destination !== activeButton || !currentPanel || currentPanel.id !== destination.dataset.view)) destination.click();
}

export function requireLuxAdmin() {
  if (!luxAdminSessionCheck) {
    luxAdminSessionCheck = (async () => {
      const {data:{session},error} = await supabase.auth.getSession();
      if (error || !session?.user) {
        location.replace('./admin-login.html');
        return null;
      }

      const {data:manager,error:managerError} = await supabase
        .from('admin_users').select('user_id').eq('user_id',session.user.id).maybeSingle();

      if (!managerError && manager) {
        session.luxwearRole = 'manager';
        session.luxwearPermissions = null;
        session.isLuxwearManager = true;
        window.luxwearAccess = {role:'manager',isManager:true,permissions:null,can:()=>true};
        return session;
      }

      const {data:employee,error:employeeError} = await supabase
        .from('luxwear_employee_accounts')
        .select('user_id,employee_id,permissions,is_active')
        .eq('user_id',session.user.id)
        .eq('is_active',true)
        .maybeSingle();

      if (employeeError || !employee) {
        await supabase.auth.signOut({scope:'local'});
        location.replace('./admin-login.html?access=denied');
        return null;
      }

      session.luxwearRole = 'employee';
      session.luxwearPermissions = employee.permissions || {};
      session.luxwearEmployeeId = employee.employee_id;
      session.isLuxwearManager = false;
      window.luxwearAccess = {
        role:'employee',
        isManager:false,
        permissions:session.luxwearPermissions,
        can:(section,action)=>employeeCan(session,section,action)
      };
      applyEmployeeUi(session);
      return session;
    })().catch(error => {
      console.error('Dashboard authorization check failed:', error);
      location.replace('./admin-login.html');
      return null;
    });
  }
  return luxAdminSessionCheck;
}
