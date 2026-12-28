import { supabase, requireLuxAdmin } from './luxwear-supabase.js?v=employee-access-20261228b';

const session = await requireLuxAdmin();
if (!session || !session.isLuxwearManager) { const section=document.getElementById('employees'); if(section)section.hidden=true; throw new Error('Manager access required for employee administration'); }

const $ = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
}[char]));

const SECTIONS = [
  { id:'home', name:'الرئيسية — ملخص الأداء' },
  { id:'visitors', name:'تقرير زوار الموقع' },
  { id:'followers', name:'تقارير المتابعين' },
  { id:'unfollows', name:'إلغاء المتابعة' },
  { id:'reviews', name:'تقارير التقييمات' },
  { id:'surveys', name:'استبيانات العملاء' },
  { id:'engagement', name:'تقارير أداء الموقع' },
  { id:'hours', name:'مواعيد العمل' },
  { id:'care', name:'تعليمات العناية' },
  { id:'content', name:'محتوى الصفحات' },
  { id:'store', name:'إدارة المتجر الإلكتروني' },
  { id:'employees', name:'الموظفون والصلاحيات' },
  { id:'profile', name:'الملف الشخصي' }
];
const ACTIONS = [
  { id:'visible', label:'إظهار', hint:'إظهار القسم في القائمة الجانبية' },
  { id:'view', label:'عرض', hint:'الدخول إلى القسم وقراءة محتواه' },
  { id:'add', label:'إضافة', hint:'إضافة بيانات أو سجلات جديدة' },
  { id:'edit', label:'تعديل', hint:'تعديل البيانات الموجودة' },
  { id:'delete', label:'حذف', hint:'حذف البيانات أو السجلات' }
];

let employees = [];
let editingId = null;
let draftPermissions = createEmptyPermissions();
let isSaving = false;
let draftPhoto = '';
const employeePhotoCache = new Map();

function createEmptyPermissions() {
  return Object.fromEntries(SECTIONS.map(section => [section.id, {
    visible:false, view:false, add:false, edit:false, delete:false
  }]));
}

function normalizePermissions(value) {
  const clean = createEmptyPermissions();
  if (!value || typeof value !== 'object') return clean;
  SECTIONS.forEach(section => {
    const saved = value[section.id];
    if (!saved || typeof saved !== 'object') return;
    clean[section.id] = {
      visible:Boolean(saved.visible),
      view:Boolean(saved.view),
      add:Boolean(saved.add),
      edit:Boolean(saved.edit),
      delete:Boolean(saved.delete)
    };
    if (!clean[section.id].view) {
      clean[section.id] = { visible:false, view:false, add:false, edit:false, delete:false };
    } else {
      clean[section.id].visible = true;
    }
  });
  return clean;
}

function countPermissions(permissions) {
  return SECTIONS.reduce((total, section) => {
    return total + ACTIONS.filter(action => permissions?.[section.id]?.[action.id]).length;
  }, 0);
}

function note(message, bad = false) {
  const target = $('employeeNotice');
  if (!target) return;
  target.textContent = message;
  target.classList.toggle('is-error', bad);
}

function formNote(message = '') {
  const target = $('employeeFormNotice');
  if (target) target.textContent = message;
}
function clearEmployeeFieldErrors() {
  ['employeeFirstName','employeeSecondName','employeePhone','employeeEmail','employeePassword','employeeConfirmPassword'].forEach(id => {
    const field=$(id); if(field){field.style.borderColor='';field.style.boxShadow='';field.removeAttribute('aria-invalid');}
  });
}
function markEmployeeFieldError(id) {
  const field=$(id); if(field){field.style.borderColor='#e05252';field.style.boxShadow='0 0 0 2px rgba(224,82,82,.14)';field.setAttribute('aria-invalid','true');}
}
function showEmployeeResult(title,messages,success=false) {
  let modal=$('employeeResultDialog');
  if(!modal){
    modal=document.createElement('div');modal.id='employeeResultDialog';modal.className='emp-result-modal';
    modal.innerHTML='<section class="emp-result-box" role="alertdialog" aria-modal="true"><button type="button" class="emp-result-close" data-result-close aria-label="إغلاق">×</button><div class="emp-result-icon" data-result-icon></div><h3 data-result-title></h3><ul data-result-list></ul><div class="emp-result-actions"><button type="button" class="emp-result-ok" data-result-confirm>حسنًا</button></div></section>';
    document.body.appendChild(modal);
    modal.querySelectorAll('[data-result-close],[data-result-confirm]').forEach(button=>button.addEventListener('click',()=>{modal.hidden=true;modal.remove();}));
    modal.addEventListener('click',event=>{if(event.target===modal){modal.hidden=true;modal.remove();}});
  }
  modal.querySelector('[data-result-icon]').textContent=success?'✓':'✕';
  modal.querySelector('[data-result-icon]').classList.toggle('is-error',!success);
  modal.querySelector('[data-result-title]').textContent=title;
  const ul=modal.querySelector('[data-result-list]');ul.replaceChildren();
  messages.forEach(message=>{const li=document.createElement('li');li.textContent=message;ul.appendChild(li);});
  modal.hidden=false;
}

function installStyles() {
  if ($('luxwearEmployeeStyles')) return;
  const style = document.createElement('style');
  style.id = 'luxwearEmployeeStyles';
  style.textContent = \`
    #employees .emp-table-shell{width:100%;max-width:100%;overflow-x:auto!important;overflow-y:hidden!important;overscroll-behavior-x:contain;scrollbar-width:thin;border:1px solid rgba(212,169,160,.28);border-radius:12px;background:#171516}
    #employees .emp-table{width:100%;min-width:680px;table-layout:fixed;border-collapse:collapse}
    #employees .emp-table th,#employees .emp-table td{padding:10px 8px;vertical-align:middle;line-height:1.5;word-break:normal;overflow-wrap:normal}
    #employees .emp-table th{white-space:normal;color:#d7b6ac;font-size:11px}
    #employees .emp-table td{font-size:11px;color:#e1d7d3}
    #employees .emp-table th:nth-child(1),#employees .emp-table td:nth-child(1){width:22%}
    #employees .emp-table th:nth-child(2),#employees .emp-table td:nth-child(2){width:15%}
    #employees .emp-table th:nth-child(3),#employees .emp-table td:nth-child(3){width:19%}
    #employees .emp-table th:nth-child(4),#employees .emp-table td:nth-child(4){width:11%}
    #employees .emp-table th:nth-child(5),#employees .emp-table td:nth-child(5){width:12%}
    #employees .emp-table th:nth-child(6),#employees .emp-table td:nth-child(6){width:8%}
    #employees .emp-table th:nth-child(7),#employees .emp-table td:nth-child(7){width:7%}
    #employees .emp-table th:nth-child(8),#employees .emp-table td:nth-child(8){width:10%}
    #employees .emp-person{display:flex;align-items:center;gap:7px;min-width:0}
    #employees .emp-person>div{min-width:0}
    #employees .emp-person strong{white-space:normal;word-break:normal;overflow-wrap:break-word}
    #employees .emp-email-cell{direction:ltr;text-align:left;overflow-wrap:anywhere}
    #employees .emp-row-actions{display:flex;flex-direction:column;gap:5px}
    #employees .emp-row-actions button{min-height:28px;padding:4px 7px;font-size:10px}
    #employees .emp-account-switch{white-space:nowrap}
    #employeeResultDialog.emp-result-modal{position:fixed;inset:0;z-index:20000;background:rgba(0,0,0,.76);backdrop-filter:blur(5px);display:flex;align-items:center;justify-content:center;padding:16px}
    #employeeResultDialog.emp-result-modal[hidden]{display:none!important}
    #employeeResultDialog .emp-result-box{position:relative;width:min(360px,100%);background:linear-gradient(150deg,#292126,#17171a);border:1px solid rgba(205,165,126,.55);border-radius:14px;padding:25px 21px 21px;text-align:center;box-shadow:0 22px 65px #000b}
    #employeeResultDialog .emp-result-close{position:absolute;top:0;left:0;width:34px;height:32px;border:0;background:transparent;color:#e8c1cb;font-size:22px}
    #employeeResultDialog .emp-result-icon{width:44px;height:44px;margin:0 auto 12px;border-radius:50%;display:grid;place-items:center;background:#08752f;color:#fff;font-size:21px;font-weight:900}
    #employeeResultDialog .emp-result-icon.is-error{background:#b50918}
    #employeeResultDialog .emp-result-actions{display:flex;justify-content:center;gap:8px;margin-top:18px}
    #employees .emp-modal{box-sizing:border-box}
    @media(max-width:760px){
      #employees .emp-toolbar{gap:8px}
      #employees .emp-search{width:100%;max-width:none;min-width:0}
      #employees .emp-table{min-width:680px}
      #employees .emp-table th,#employees .emp-table td{padding:9px 6px;font-size:10px}
      #employees .emp-table th{font-size:9px}
      #employees .emp-row-actions button{font-size:9px}
    }
    @media(max-width:380px){#employees .emp-table{min-width:640px}#employees .emp-table th,#employees .emp-table td{padding:8px 5px}}
  \`;
  document.head.appendChild(style);
}

function employeePhotoUrl(employee) {
  if (employee?.authUserId && employeePhotoCache.has(employee.authUserId)) {
    return employeePhotoCache.get(employee.authUserId);
  }
  return employee?.photo || '';
}

// Resolve the actual object already stored for each employee. Older profile uploads
// used timestamped filenames, so do not assume every avatar is named avatar.jpg.
async function resolveEmployeePhoto(employee) {
  const userId = employee?.authUserId;
  if (!userId) return;
  try {
    const { data, error } = await supabase.storage
      .from('profile-avatars')
      .list(userId, { limit: 100, sortBy: { column: 'created_at', order: 'desc' } });
    if (error) throw error;
    const files = Array.isArray(data) ? data.filter(file =>
      file && file.name && /^avatar(?:-[^/]+)?\.(?:jpg|jpeg|png|webp)$/i.test(file.name)
    ) : [];
    const chosen = files.find(file => file.name === 'avatar.jpg') || files[0];
    if (!chosen) {
      employeePhotoCache.delete(userId);
      return;
    }
    const path = userId + '/' + chosen.name;
    const url = supabase.storage.from('profile-avatars').getPublicUrl(path).data.publicUrl;
    employeePhotoCache.set(userId, url + '?v=' + encodeURIComponent(chosen.updated_at || chosen.created_at || Date.now()));
  } catch (error) {
    console.warn('Employee avatar lookup failed:', userId, error);
    // Keep the employee record's own photo as a fallback when Storage listing is unavailable.
  }
}

function updatePhotoPreview() {
  const preview = $('employeePhotoPreview');
  if (!preview) return;
  const initial = $('employeeFirstName')?.value.trim().charAt(0) || 'م';
  preview.innerHTML = draftPhoto
    ? '<span>' + esc(initial) + '</span><img src="' + esc(draftPhoto) + '" alt="صورة الموظف" onerror="this.remove()">'
    : '<span>' + esc(initial) + '</span>';
}

async function processEmployeePhoto(file) {
  if (!file) return;
  if (!['image/jpeg','image/png','image/webp'].includes(file.type)) return formNote('اختَر صورة بصيغة JPG أو PNG أو WEBP.');
  if (file.size > 8 * 1024 * 1024) return formNote('حجم الصورة كبير. الحد الأقصى 8 ميجابايت.');
  try {
    const image = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('تعذر قراءة الصورة.'));
        img.src = reader.result;
      };
      reader.onerror = () => reject(new Error('تعذر تحميل الصورة.'));
      reader.readAsDataURL(file);
    });
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 320 / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    draftPhoto = canvas.toDataURL('image/jpeg', 0.78);
    updatePhotoPreview();
    formNote('');
  } catch (error) {
    formNote(error.message || 'تعذر تجهيز الصورة.');
  }
}

function renderPermissionMatrix() {
  const root = $('employeePermissionMatrix');
  if (!root) return;
  const expanded = new Set([...root.querySelectorAll('details[open]')].map(item => item.dataset.permissionSection));
  root.innerHTML = SECTIONS.map(section => {
    const current = draftPermissions[section.id];
    const enabled = ACTIONS.filter(action => current[action.id]).length;
    const open = expanded.has(section.id) || (expanded.size === 0 && section.id === 'home');
    return '<details class="emp-permission-card" data-permission-section="' + section.id + '"' + (open ? ' open' : '') + '>' +
      '<summary><span class="emp-permission-name">' + esc(section.name) + '</span>' +
      '<span class="emp-permission-meta"><span class="emp-permission-count">' + enabled + ' / 5</span>' +
      '<span class="emp-permission-state ' + (enabled ? 'is-on' : '') + '">' + (enabled ? 'مسموح' : 'غير مسموح') + '</span></span></summary>' +
      '<div class="emp-permission-options">' + ACTIONS.map(action =>
        '<label class="emp-permission-option"><input type="checkbox" data-permission-section="' + section.id + '" data-permission-action="' + action.id + '"' +
        (current[action.id] ? ' checked' : '') + '><span>' + action.label + '</span></label>'
      ).join('') + '</div></details>';
  }).join('');
  $('employeePermissionTotal').textContent = countPermissions(draftPermissions) + ' صلاحية مفعلة';
}

function updatePermission(sectionId, actionId, enabled) {
  const item = draftPermissions[sectionId];
  if (!item) return;
  if (actionId === 'visible') {
    item.visible = enabled;
    if (enabled) item.view = true;
    else Object.keys(item).forEach(key => item[key] = false);
  } else if (actionId === 'view') {
    item.view = enabled;
    item.visible = enabled;
    if (!enabled) {
      item.add = false;
      item.edit = false;
      item.delete = false;
    }
  } else {
    item[actionId] = enabled;
    if (enabled) {
      item.visible = true;
      item.view = true;
    }
  }
  renderPermissionMatrix();
}

function setModalTab(tab) {
  const info = tab === 'info';
  $('employeeInfoTab').classList.toggle('is-active', info);
  $('employeePermissionsTab').classList.toggle('is-active', !info);
  $('employeeInfoTab').setAttribute('aria-selected', String(info));
  $('employeePermissionsTab').setAttribute('aria-selected', String(!info));
  $('employeeInfoPanel').classList.toggle('is-active', info);
  $('employeePermissionsPanel').classList.toggle('is-active', !info);
  $('employeeInfoPanel').hidden = !info;
  $('employeePermissionsPanel').hidden = info;
  $('employeeModalBody').scrollTop = 0;
}

function openModal(employee = null) {
  editingId = employee?.id || null;
  draftPermissions = normalizePermissions(employee?.permissions);
  $('employeeModalTitle').textContent = employee ? 'تعديل بيانات الموظف' : 'إضافة موظف جديد';
  const legacyParts = String(employee?.name || '').trim().split(/\s+/);
  $('employeeFirstName').value = employee?.firstName || legacyParts.shift() || '';
  $('employeeSecondName').value = employee?.secondName || legacyParts.join(' ');
  draftPhoto = employee ? employeePhotoUrl(employee) : '';
  updatePhotoPreview();
  $('employeePhone').value = employee?.phone || '';
  $('employeeEmail').value = employee?.email || '';
  $('employeePassword').value = '';
  $('employeeConfirmPassword').value = '';
  $('employeePassword').required = !employee?.authUserId;
  $('employeePassword').disabled = Boolean(employee?.authUserId);
  $('employeeConfirmPassword').required = !employee?.authUserId;
  $('employeeConfirmPassword').disabled = Boolean(employee?.authUserId);
  $('employeeConfirmPasswordWrap').hidden = Boolean(employee?.authUserId);
  $('employeePassword').placeholder = employee?.authUserId ? 'الحساب مربوط بالفعل' : 'كلمة مرور مؤقتة (12 حرفًا على الأقل)';
  clearEmployeeFieldErrors();
  $('employeeJob').value = employee?.job || '';
  $('employeeRole').value = employee?.role || 'موظف';
  $('employeeSave').textContent = employee ? 'حفظ التعديلات' : 'حفظ البيانات';
  formNote('');
  renderPermissionMatrix();
  setModalTab('info');
  $('employeeModal').hidden = false;
  $('employeeModal').setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
  setTimeout(() => $('employeeFirstName').focus(), 40);
}

function closeModal() {
  $('employeeModal').hidden = true;
  $('employeeModal').setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  editingId = null;
}

function render() {
  const query = ($('employeeSearch').value || '').trim().toLowerCase();
  const filtered = employees.map((employee, index) => ({ employee, index })).filter(({ employee }) => {
    const haystack = [employee.name, employee.firstName, employee.secondName, employee.phone, employee.email, employee.job].join(' ').toLowerCase();
    return !query || haystack.includes(query);
  });
  $('employeeRows').innerHTML = filtered.map(({ employee, index }) => {
    const name = esc(employee.name || '—');
    const permissionCount = countPermissions(normalizePermissions(employee.permissions));
    const linked = Boolean(employee.authUserId);
    const isActive = linked && employee.isActive !== false;
    const initial = esc((employee.firstName || employee.name || 'م').trim().charAt(0) || 'م');
    const photoUrl = employeePhotoUrl(employee);
    const avatar = photoUrl
      ? '<span>' + initial + '</span><img src="' + esc(photoUrl) + '" alt="" loading="lazy" onerror="this.remove()">'
      : '<span>' + initial + '</span>';
    return '<tr class="emp-employee-row">' +
      '<td data-label="الموظف"><div class="emp-person"><span class="emp-avatar">' + avatar + '</span><div><strong>' + name + '</strong><small>' + esc(employee.role || employee.job || 'موظف') + '</small></div></div></td>' +
      '<td data-label="رقم الهاتف">' + esc(employee.phone || '—') + '</td>' +
      '<td data-label="البريد الإلكتروني" class="emp-email-cell">' + esc(employee.email || '—') + '</td>' +
      '<td data-label="الوظيفة">' + esc(employee.job || '—') + '</td>' +
      '<td data-label="الصلاحيات"><span class="emp-count-pill">' + permissionCount + ' صلاحية</span></td>' +
      '<td data-label="حالة الربط"><span class="emp-account-pill">' + (linked ? 'حساب مرتبط' : 'بانتظار ربط الحساب') + '</span></td>' +
      '<td data-label="تفعيل الحساب"><label class="emp-account-switch" title="' + (linked ? (isActive ? 'إيقاف حساب الموظف' : 'تفعيل حساب الموظف') : 'لا يمكن التفعيل قبل ربط حساب الدخول') + '">' +
      '<input type="checkbox" data-toggle-employee-active="' + index + '"' + (isActive ? ' checked' : '') + (linked ? '' : ' disabled') + ' aria-label="' + (isActive ? 'الحساب مفعل' : 'الحساب غير مفعل') + '">' +
      '<span class="emp-switch-track" aria-hidden="true"></span><span class="emp-switch-label">' + (linked ? (isActive ? 'مفعل' : 'متوقف') : '—') + '</span></label></td>' +
      '<td data-label="الإجراءات"><div class="emp-row-actions">' +
      '<button type="button" class="btn" data-edit-employee="' + index + '">تعديل</button>' +
      '<button type="button" class="btn" data-remove-employee="' + index + '">حذف</button></div></td></tr>';
  }).join('');
  $('employeeEmpty').hidden = employees.length > 0;
  $('employeeCount').textContent = String(employees.length);
  $('employeePermissionCount').textContent = String(employees.filter(employee => countPermissions(normalizePermissions(employee.permissions)) > 0).length);
  $('employeeLinkedCount').textContent = String(employees.filter(employee => Boolean(employee.authUserId)).length);
  $('employeeResultCount').textContent = filtered.length + ' موظف';
  if (!employees.length) {
    $('employeeRows').innerHTML = '';
  } else if (!filtered.length) {
    $('employeeRows').innerHTML = '<tr><td colspan="8">لا توجد نتائج مطابقة لبحثك.</td></tr>';
  }
}

async function load() {
  note('جارٍ تحميل سجل الموظفين...');
  const { data, error } = await supabase
    .from('luxwear_content')
    .select('payload')
    .eq('content_key', 'employees')
    .maybeSingle();
  if (error) {
    note('تعذر تحميل سجل الموظفين: ' + error.message, true);
    return;
  }
  employees = Array.isArray(data?.payload?.employees) ? data.payload.employees.map(employee => ({
    ...employee,
    permissions:normalizePermissions(employee.permissions)
  })) : [];
  employeePhotoCache.clear();
  await Promise.all(employees.filter(employee => employee.authUserId).map(resolveEmployeePhoto));
  render();
  note('تم تحميل سجل الموظفين بنجاح.');
}

async function persist() {
  const { error } = await supabase.from('luxwear_content').upsert({
    content_key:'employees',
    title:'سجل الموظفين والصلاحيات',
    payload:{ schemaVersion:2, employees },
    is_published:false,
    updated_by:session.user.id
  }, { onConflict:'content_key' });
  if (error) {
    note('فشل حفظ البيانات: ' + error.message, true);
    return false;
  }
  return true;
}

async function saveEmployee() {
 if(isSaving)return; clearEmployeeFieldErrors();
 const firstName=$('employeeFirstName').value.trim(), secondName=$('employeeSecondName').value.trim();
 const name=[firstName,secondName].filter(Boolean).join(' '), phone=$('employeePhone').value.trim();
 const email=$('employeeEmail').value.trim().toLowerCase(), job=$('employeeJob').value.trim(), role=$('employeeRole').value;
 const temporaryPassword=$('employeePassword').value, confirmPassword=$('employeeConfirmPassword').value;
 const existingForAccount=editingId?employees.find(e=>e.id===editingId):null, errors=[];
 if(!firstName){errors.push('الاسم الأول مطلوب.');markEmployeeFieldError('employeeFirstName');}
 if(!secondName){errors.push('الاسم الثاني مطلوب.');markEmployeeFieldError('employeeSecondName');}
 if(!email){errors.push('البريد الإلكتروني مطلوب لإنشاء حساب الدخول.');markEmployeeFieldError('employeeEmail');}
 else if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){errors.push('صيغة البريد الإلكتروني غير صحيحة.');markEmployeeFieldError('employeeEmail');}
 if(phone&&!/^[+0-9\s()-]{7,30}$/.test(phone)){errors.push('رقم الهاتف غير صالح.');markEmployeeFieldError('employeePhone');}
 if(!existingForAccount?.authUserId){
  if(temporaryPassword.length<12){errors.push('كلمة المرور المؤقتة يجب ألا تقل عن 12 حرفًا.');markEmployeeFieldError('employeePassword');}
  if(!confirmPassword){errors.push('تأكيد كلمة المرور مطلوب.');markEmployeeFieldError('employeeConfirmPassword');}
  else if(temporaryPassword!==confirmPassword){errors.push('كلمتا المرور غير متطابقتين.');markEmployeeFieldError('employeePassword');markEmployeeFieldError('employeeConfirmPassword');}
 }
 if(existingForAccount?.authUserId&&existingForAccount.email&&existingForAccount.email.toLowerCase()!==email){errors.push('لا يمكن تغيير بريد حساب مربوط من هنا. حدّث البريد من إدارة الحساب أولًا.');markEmployeeFieldError('employeeEmail');}
 if(countPermissions(normalizePermissions(draftPermissions))<1)errors.push('يجب تحديد صلاحية واحدة على الأقل من تبويب الصلاحيات.');
 const duplicate=employees.find(e=>e.id!==editingId&&((phone&&String(e.phone||'').trim()===phone)||(email&&String(e.email||'').trim().toLowerCase()===email)));
 if(duplicate){errors.push('رقم الهاتف أو البريد الإلكتروني مسجل لموظف آخر بالفعل.');if(email===String(duplicate.email||'').trim().toLowerCase())markEmployeeFieldError('employeeEmail');if(phone&&phone===String(duplicate.phone||'').trim())markEmployeeFieldError('employeePhone');}
 if(errors.length){setModalTab(errors.some(x=>x.includes('صلاحية'))?'permissions':'info');formNote('راجع الأخطاء الموضحة قبل الحفظ.');showEmployeeResult('لا يمكن حفظ بيانات الموظف',errors,false);return;}
 const previous=structuredClone(employees), existing=editingId?employees.find(e=>e.id===editingId):null;
 const entry={...(existing||{}),id:existing?.id||(crypto.randomUUID?crypto.randomUUID():'emp-'+Date.now()+'-'+Math.random().toString(36).slice(2,8)),name,firstName,secondName,phone,email,job,role,photo:draftPhoto,permissions:normalizePermissions(draftPermissions),createdAt:existing?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()};
 if(existing)employees=employees.map(e=>e.id===editingId?entry:e);else employees=[...employees,entry];
 isSaving=true;$('employeeSave').disabled=true;$('employeeSave').textContent='جارٍ الحفظ...';
 const saved=await persist();
 if(!saved){isSaving=false;$('employeeSave').disabled=false;employees=previous;$('employeeSave').textContent=editingId?'حفظ التعديلات':'حفظ البيانات';showEmployeeResult('تعذر حفظ الموظف',['لم يتم حفظ البيانات في قاعدة البيانات. راجع رسالة الخطأ وحاول مرة أخرى.'],false);return;}
 const accountResult=await supabase.functions.invoke('luxwear-employee-account',{body:{employeeId:entry.id,email,password:existing?.authUserId?'':temporaryPassword,permissions:entry.permissions}});
 if(accountResult.error||accountResult.data?.error||!accountResult.data?.success){employees=previous;await persist();isSaving=false;$('employeeSave').disabled=false;$('employeeSave').textContent=editingId?'حفظ التعديلات':'حفظ البيانات';showEmployeeResult('تعذر إنشاء حساب الدخول',[accountResult.data?.error||accountResult.error?.message||'تعذر إنشاء حساب الدخول. لم يتم اعتماد التغييرات.'],false);return;}
 entry.authUserId=accountResult.data.userId;entry.accountStatus='linked';employees=employees.map(e=>e.id===entry.id?entry:e);
 const finalSaved=await persist();isSaving=false;$('employeeSave').disabled=false;$('employeeSave').textContent=editingId?'حفظ التعديلات':'حفظ البيانات';
 if(!finalSaved){showEmployeeResult('تم إنشاء الحساب لكن تعذر تحديث حالة الربط',['الحساب أُنشئ، لكن تعذر حفظ معرّف الربط في سجل الموظفين. لا تحاول إنشاء حساب جديد قبل مراجعة الحالة.'],false);return;}
 render();closeModal();showEmployeeResult(existing?'تم تحديث الموظف بنجاح':'تمت إضافة الموظف بنجاح',[existing?'تم تحديث البيانات والصلاحيات وحساب الدخول.':'تم حفظ البيانات الشخصية وإنشاء حساب الدخول وربط الصلاحيات بنجاح.'],true);
 note(existing?'تم تحديث بيانات الموظف وصلاحياته وحساب الدخول.':'تم إنشاء الموظف وحساب الدخول وربط الصلاحيات بنجاح.');
}

async function setEmployeeAccountActive(index, enabled, input) {
  const employee = employees[index];
  if (!employee?.authUserId || input?.disabled) return;
  input.disabled = true;
  try {
    const { data, error } = await supabase.functions.invoke('luxwear-employee-account', {
      body: { action:'set-active', employeeId:employee.id, isActive:Boolean(enabled) }
    });
    if (error || data?.error || !data?.success) {
      throw new Error(data?.error || error?.message || 'تعذر تحديث حالة حساب الموظف.');
    }
    employee.isActive = Boolean(enabled);
    render();
    note(enabled ? 'تم تفعيل حساب الموظف.' : 'تم إيقاف حساب الموظف.');
    showEmployeeResult(
      enabled ? 'تم تفعيل الحساب بنجاح' : 'تم إيقاف الحساب بنجاح',
      [enabled ? 'يمكن للموظف تسجيل الدخول بحسابه مرة أخرى.' : 'لن يتمكن الموظف من تسجيل الدخول إلى لوحة الإدارة ما دام الحساب متوقفًا.'],
      true
    );
  } catch (error) {
    render();
    showEmployeeResult('تعذر تغيير حالة الحساب', [error?.message || 'لم يتم حفظ التغيير. حاول مرة أخرى.'], false);
    note('تعذر تحديث حالة حساب الموظف.', true);
  }
}

function confirmEmployeeDeletion(employee) {
  return new Promise(resolve => {
    const modal = document.createElement('div');
    modal.id = 'employeeDeleteConfirm';
    modal.className = 'emp-result-modal';
    modal.innerHTML = '<section class="emp-result-box" role="alertdialog" aria-modal="true" aria-labelledby="employeeDeleteTitle"><button type="button" class="emp-result-close" data-delete-cancel aria-label="إغلاق">×</button><div class="emp-result-icon is-error">!</div><h3 id="employeeDeleteTitle">تأكيد حذف الموظف</h3><ul><li>هل أنت متأكد أنك تريد حذف الموظف <strong></strong>؟</li><li>سيتم حذف سجل الموظف وصلاحياته من لوحة الإدارة.</li></ul><div class="emp-result-actions"><button type="button" class="emp-result-ok" data-delete-confirm style="background:linear-gradient(110deg,#a90e1c,#df3342);border-color:#e34a55;color:#fff">نعم، احذف</button><button type="button" class="emp-result-ok" data-delete-cancel style="background:#292326;border-color:#654d50;color:#ead7d1">إلغاء</button></div></section>';
    modal.querySelector('strong').textContent = employee.name || 'هذا الموظف';
    document.body.appendChild(modal);
    const finish = value => { modal.remove(); resolve(value); };
    modal.querySelectorAll('[data-delete-cancel]').forEach(button => button.addEventListener('click', () => finish(false)));
    modal.querySelector('[data-delete-confirm]').addEventListener('click', () => finish(true));
    modal.addEventListener('click', event => { if (event.target === modal) finish(false); });
  });
}

async function removeEmployee(index) {
  const employee = employees[index];
  if (!employee) return;
  const employeeId = employee.id;
  if (!await confirmEmployeeDeletion(employee)) return;
  const previous = structuredClone(employees);
  employees = employees.filter(item => item.id !== employeeId);
  if (await persist()) {
    render();
    note('تم حذف سجل الموظف بنجاح.');
    showEmployeeResult('تم حذف الموظف بنجاح', ['تم حذف سجل الموظف ' + (employee.name || '') + ' من لوحة الإدارة.'], true);
  } else {
    employees = previous;
    render();
    showEmployeeResult('تعذر حذف الموظف', ['لم يتم حذف الموظف. لم يتم اعتماد التغيير، ويمكنك المحاولة مرة أخرى.'], false);
  }
}

function setPreset(type) {
  draftPermissions = createEmptyPermissions();
  if (type === 'all' || type === 'view') {
    SECTIONS.forEach(section => {
      draftPermissions[section.id] = type === 'all'
        ? { visible:true, view:true, add:true, edit:true, delete:true }
        : { visible:true, view:true, add:false, edit:false, delete:false };
    });
  }
  renderPermissionMatrix();
}

installStyles();
$('employeeAdd').addEventListener('click', () => openModal());
$('employeeEmptyAdd').addEventListener('click', () => openModal());
$('employeeModalClose').addEventListener('click', closeModal);
$('employeeInfoTab').addEventListener('click', () => setModalTab('info'));
$('employeePermissionsTab').addEventListener('click', () => setModalTab('permissions'));
$('employeeCancel').addEventListener('click', closeModal);
$('employeeModal').addEventListener('click', event => {
  if (event.target.matches('[data-employee-close]')) closeModal();
});
$('employeeSave').addEventListener('click', saveEmployee);
$('employeePhotoFile').addEventListener('change', event => {
  const file = event.target.files?.[0];
  if (file) processEmployeePhoto(file);
  event.target.value = '';
});
$('employeePhotoRemove').addEventListener('click', () => {
  draftPhoto = '';
  updatePhotoPreview();
  formNote('');
});
$('employeeFirstName').addEventListener('input', updatePhotoPreview);
['employeeFirstName','employeeSecondName','employeePhone','employeeEmail','employeePassword','employeeConfirmPassword'].forEach(id=>$(id).addEventListener('input',()=>{const f=$(id);f.style.borderColor='';f.style.boxShadow='';f.removeAttribute('aria-invalid');}));
$('employeeSearch').addEventListener('input', render);
$('employeePermissionMatrix').addEventListener('change', event => {
  const input = event.target.closest('input[data-permission-section][data-permission-action]');
  if (!input) return;
  updatePermission(input.dataset.permissionSection, input.dataset.permissionAction, input.checked);
});
$('employeePermissionMatrix').addEventListener('click', event => {
  const input = event.target.closest('input[type="checkbox"]');
  if (!input) return;
});
document.querySelectorAll('[data-employee-preset]').forEach(button => {
  button.addEventListener('click', () => setPreset(button.dataset.employeePreset));
});
$('employeeExpandAll').addEventListener('click', () => {
  const cards = [...$('employeePermissionMatrix').querySelectorAll('details')];
  const shouldOpen = cards.some(card => !card.open);
  cards.forEach(card => { card.open = shouldOpen; });
  $('employeeExpandAll').textContent = shouldOpen ? 'طي الأقسام' : 'فتح كل الأقسام';
});
$('employeeRows').addEventListener('change', event => {
  const toggle = event.target.closest('[data-toggle-employee-active]');
  if (!toggle) return;
  setEmployeeAccountActive(Number(toggle.dataset.toggleEmployeeActive), toggle.checked, toggle);
});
$('employeeRows').addEventListener('click', event => {
  const edit = event.target.closest('[data-edit-employee]');
  if (edit) {
    const employee = employees[Number(edit.dataset.editEmployee)];
    if (employee) openModal(employee);
    return;
  }
  const remove = event.target.closest('[data-remove-employee]');
  if (remove) removeEmployee(Number(remove.dataset.removeEmployee));
});
document.addEventListener('click', event => {
  const toggle=event.target.closest('[data-password-toggle]');
  if(!toggle)return;
  const field=$(toggle.dataset.passwordToggle);
  if(!field)return;
  const reveal=field.type==='password';
  field.type=reveal?'text':'password';
  toggle.setAttribute('aria-pressed',String(reveal));
  toggle.setAttribute('aria-label',reveal?'إخفاء كلمة المرور':'إظهار كلمة المرور');
  toggle.innerHTML=reveal
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c6.5 0 10 7 10 7a15 15 0 0 1-3.1 3.8M6.2 6.2C3.5 8 2 12 2 12s3.5 7 10 7c1.3 0 2.5-.3 3.5-.8"/></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !$('employeeModal').hidden) closeModal();
});

load();
