import { supabase, requireLuxAdmin } from './luxwear-supabase.js?v=delegated-employee-admin-20261229a';

const session = await requireLuxAdmin();
const employeeAccess = window.luxwearAccess;
if (!session || !employeeAccess?.can?.('employees','view') || !employeeAccess?.can?.('employees','visible')) {
  const section=document.getElementById('employees'); if(section)section.hidden=true;
  throw new Error('Employee section access denied');
}
const canManageEmployees = action => Boolean(employeeAccess?.can?.('employees', action));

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
  style.textContent = String.raw`
#employees .emp-password-wrap{position:relative;display:block;width:100%}
#employees .emp-password-wrap input{padding-left:42px!important}
#employees .emp-password-toggle{position:absolute;left:7px;top:50%;transform:translateY(-50%);width:29px;height:29px;display:grid;place-items:center;border:0;border-radius:6px;background:transparent;color:#d4a9a0;cursor:pointer}
#employees .emp-password-toggle svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
#employeeResultDialog.emp-result-modal{position:fixed;inset:0;z-index:20000;background:rgba(0,0,0,.76);backdrop-filter:blur(5px);display:flex;align-items:center;justify-content:center;padding:16px}
#employeeResultDialog.emp-result-modal[hidden]{display:none!important}
#employeeResultDialog .emp-result-box{position:relative;width:min(360px,100%);background:linear-gradient(150deg,#292126,#17171a);border:1px solid rgba(205,165,126,.55);border-radius:14px;padding:25px 21px 21px;text-align:center;box-shadow:0 22px 65px #000b}
#employeeResultDialog .emp-result-close{position:absolute;top:0;left:0;width:34px;height:32px;padding:0;border:0;border-right:1px solid rgba(212,154,165,.42);border-bottom:1px solid rgba(212,154,165,.42);border-radius:0;background:rgba(212,154,165,.10);color:#e8c1cb;font:22px/1 Tahoma,Arial,sans-serif;cursor:pointer;display:grid;place-items:center}
#employeeResultDialog .emp-result-close:hover{background:rgba(212,154,165,.2)}
#employeeResultDialog .emp-result-icon{width:44px;height:44px;margin:0 auto 12px;border-radius:50%;display:grid;place-items:center;background:#08752f;border:1px solid #20b957;color:#ffffff;font-size:21px;font-weight:900;box-shadow:0 0 0 3px rgba(8,117,47,.24),0 5px 18px rgba(8,117,47,.42)}
#employeeResultDialog .emp-result-icon.is-error{background:#b50918;border:1px solid #f02b3d;color:#ffffff;box-shadow:0 0 0 3px rgba(181,9,24,.26),0 5px 18px rgba(181,9,24,.46)}
#employeeResultDialog .emp-result-box h3{margin:0 0 8px;color:#ead7bc;font-size:16px}
#employeeResultDialog .emp-result-box ul{margin:0;padding:0 20px 0 0;text-align:right;color:#c4b9ad;font-size:11px;line-height:1.9}
#employeeResultDialog .emp-result-actions{display:flex;gap:9px;margin-top:19px}
#employeeResultDialog .emp-result-ok{flex:1;border-radius:8px;padding:10px 12px;font:12px Tahoma,Arial,sans-serif;cursor:pointer;background:linear-gradient(110deg,#c6a16d,#e0c59b);border:1px solid #d8b887;color:#211a13;font-weight:700}

#employees{--emp-accent:#d4a9a0;--emp-accent-soft:rgba(212,169,160,.2);--emp-line:rgba(212,169,160,.25);--emp-muted:#a99d9b;color:#f1e9e5}
#employees .emp-page-head{display:flex;align-items:center;justify-content:space-between;gap:18px;margin:3px 0 20px}
#employees .emp-heading-copy h2{margin:8px 0 5px;font-size:25px;color:#f4eee9}
#employees .emp-heading-copy p{margin:0;color:#a99d9b;font-size:12px;line-height:1.8}
#employees .emp-eyebrow{font-size:9px;letter-spacing:1.8px;color:#d4a99d;font-weight:700}
#employees .emp-page-head>.btn{min-height:42px;padding:0 18px;white-space:nowrap}
#employees .emp-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:15px}
#employees .emp-stat{min-width:0;padding:15px 17px;border:1px solid var(--emp-line);border-radius:13px;background:linear-gradient(145deg,#201b1d,#151315);display:flex;flex-direction:column;gap:5px}
#employees .emp-stat span{font-size:11px;color:#cfb9b2}
#employees .emp-stat strong{font:600 27px Georgia,serif;color:#ead0c5}
#employees .emp-stat small{font-size:9px;color:#958a88}
#employees .emp-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:15px 0 10px}
#employees .emp-search{display:flex;align-items:center;gap:9px;flex:1;max-width:470px;height:40px;padding:0 12px;border:1px solid #493b3e;border-radius:9px;background:#151315}
#employees .emp-search span{font-size:21px;color:#d4a9a0}
#employees .emp-search input{width:100%;min-width:0;border:0!important;outline:0!important;background:transparent!important;color:#f1e9e5!important;font:inherit;font-size:11px!important;box-shadow:none!important}
#employees .emp-record-count{font-size:10px;color:#baa9a4;white-space:nowrap}
#employees .emp-table-shell{position:relative;border:1px solid var(--emp-line);border-radius:13px;background:#171516;overflow:hidden}
#employees .emp-table{width:100%;min-width:760px;margin:0}
#employees .emp-table th{color:#d7b6ac;font-size:10px;white-space:nowrap}
#employees .emp-table td{font-size:11px;color:#e1d7d3;vertical-align:middle}
#employees .emp-person{display:flex;align-items:center;gap:9px;min-width:150px}
#employees .emp-avatar{width:34px;height:34px;flex:0 0 34px;border-radius:10px;border:1px solid #775b59;background:#241e20;color:#e4bfb2;display:grid;place-items:center;font-weight:700}
#employees .emp-person strong{display:block;color:#f1e6e1;font-size:11px}
#employees .emp-person small{display:block;color:#988b88;font-size:9px;margin-top:3px}
#employees .emp-count-pill,#employees .emp-account-pill{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--emp-line);border-radius:30px;padding:5px 8px;color:#e3c4ba;font-size:9px;white-space:nowrap}
#employees .emp-account-pill:before{content:'';width:6px;height:6px;border-radius:50%;background:#c99d91}
#employees .emp-row-actions{display:flex;gap:5px;white-space:nowrap}
#employees .emp-row-actions button{padding:6px 9px!important;min-height:29px!important;font-size:9px!important}
#employees .emp-empty{padding:42px 18px;text-align:center}
#employees .emp-empty[hidden]{display:none!important}
#employees .emp-empty-icon{width:55px;height:55px;margin:0 auto 12px;display:grid;place-items:center;border-radius:50%;border:1px solid var(--emp-line);color:#d8b4a8;font-size:25px;background:#211b1d}
#employees .emp-empty h3{margin:0 0 7px;color:#f0e4de;font-size:16px}
#employees .emp-empty p{max-width:440px;margin:0 auto 16px;color:#a99d9b;font-size:11px;line-height:1.9}
#employees #employeeNotice{margin-top:12px;font-size:10px;line-height:1.8}
#employees #employeeNotice.is-error{color:#e4a0a0!important}
#employees .emp-security-note{display:flex;align-items:flex-start;gap:10px;margin-top:13px;padding:12px 14px;border:1px solid rgba(212,169,160,.17);border-radius:11px;background:#191718}
#employees .emp-note-icon{width:20px;height:20px;flex:0 0 20px;border:1px solid #a9827b;border-radius:50%;display:grid;place-items:center;color:#e0c0b6;font-size:11px}
#employees .emp-security-note strong{display:block;font-size:10px;color:#dfc2b8;margin-bottom:3px}
#employees .emp-security-note p{margin:0;color:#a99d9b;font-size:9px;line-height:1.8}
#employees .emp-modal{position:fixed;inset:0;z-index:10050;display:flex;align-items:center;justify-content:center;padding:14px}
#employees .emp-modal[hidden]{display:none!important}
#employees .emp-modal-backdrop{position:absolute;inset:0;background:rgba(0,0,0,.78);backdrop-filter:blur(5px)}
#employees .emp-modal-card{position:relative;z-index:1;width:min(920px,100%);max-height:94vh;display:flex;flex-direction:column;border:1px solid rgba(212,169,160,.48);border-radius:16px;background:#171516;box-shadow:0 22px 80px rgba(0,0,0,.65);overflow:hidden}
#employees .emp-modal-head{display:flex;align-items:flex-start;justify-content:space-between;gap:16px;padding:17px 19px;border-bottom:1px solid var(--emp-line)}
#employees .emp-modal-head h3{margin:6px 0 4px;color:#f2e7e1;font-size:19px}
#employees .emp-modal-head p{margin:0;color:#a99d9b;font-size:10px;line-height:1.7}
#employees .emp-modal-x{width:32px;height:32px;flex:0 0 32px;border:1px solid #5a4445;border-radius:9px;background:#211b1d;color:#e7c8bd;font-size:22px;line-height:1;cursor:pointer}
#employees .emp-modal-body{padding:17px 19px;overflow:auto;overscroll-behavior:contain}
#employees .emp-form-title{font-size:12px;font-weight:700;color:#e7c9bf;margin-bottom:10px}
#employees .emp-form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:11px}
#employees .emp-modal-card{background:#171719;border-color:rgba(212,169,160,.38)}
#employees .emp-modal-head{background:#1b1a1c}
#employees .emp-modal-body{background:#171719}
#employees .emp-profile-editor{display:flex;align-items:center;gap:15px;padding:13px;margin-bottom:14px;border:1px solid #3b3335;border-radius:12px;background:#1d1b1d}
#employees .emp-profile-preview{position:relative;width:76px;height:76px;flex:0 0 76px;overflow:hidden;border-radius:50%;display:grid;place-items:center;border:2px solid #b88e83;background:#282225;color:#e5c6bb;font-size:25px;font-weight:700}
#employees .emp-profile-preview img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#employees .emp-profile-upload{min-width:0}
#employees .emp-profile-upload strong{font-size:11px;color:#e9d8d1}
#employees .emp-profile-upload strong small{color:#a99d9b;font-size:9px;font-weight:400}
#employees .emp-profile-upload p{margin:5px 0 9px;color:#a99d9b;font-size:9px;line-height:1.7}
#employees .emp-profile-actions{display:flex;gap:7px;flex-wrap:wrap}
#employees .emp-profile-actions .btn{min-height:30px;padding:5px 10px;font-size:9px;cursor:pointer}
#employees .emp-avatar{overflow:hidden;position:relative}#employees .emp-avatar img{position:absolute;inset:0}
#employees .emp-avatar img{width:100%;height:100%;object-fit:cover}
#employees .emp-field input[type=email]{direction:ltr;text-align:left}
#employees .emp-form-grid{column-gap:14px;row-gap:13px}
#employees .emp-field input,#employees .emp-field select{box-sizing:border-box}

#employees .emp-field{display:flex;flex-direction:column;gap:6px;min-width:0}
#employees .emp-field>span{font-size:10px;color:#cbbab5}
#employees .emp-field>span b{color:#d99797}
#employees .emp-field input,#employees .emp-field select{width:100%;min-width:0;min-height:39px;border:1px solid #4c3b3e;border-radius:8px;padding:8px 10px;background:#100e10;color:#f1e8e3;font:inherit;font-size:11px;outline:0}
#employees .emp-field input:focus,#employees .emp-field select:focus{border-color:#d4a9a0;box-shadow:0 0 0 2px rgba(212,169,160,.1)}
#employees .emp-account-state>div{min-height:39px;display:flex;align-items:center;gap:8px;border:1px dashed #584447;border-radius:8px;padding:8px 10px;color:#c1aaa4;font-size:10px;background:#1c181a}
#employees .emp-account-state i{width:7px;height:7px;border-radius:50%;background:#b38e85}
#employees .emp-permissions-head{display:flex;align-items:flex-end;justify-content:space-between;gap:10px;margin:22px 0 10px}
#employees .emp-permissions-head .emp-form-title{margin:0 0 4px}
#employees .emp-permissions-head p{margin:0;color:#9f9290;font-size:9px}
#employees .emp-permission-total{border:1px solid var(--emp-line);border-radius:30px;padding:6px 9px;color:#e5c7bc;font-size:9px;white-space:nowrap}
#employees .emp-permission-tools{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:9px}
#employees .emp-permission-tools .btn{min-height:29px!important;padding:5px 9px!important;font-size:9px!important;border-radius:7px!important}
#employees .emp-permission-legend{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px;margin:0 0 6px;padding:0 10px}
#employees .emp-permission-legend span{text-align:center;color:#bba8a2;font-size:9px}
#employees .emp-permission-matrix{display:grid;gap:6px}
#employees .emp-permission-card{border:1px solid #403437;border-radius:10px;background:#1c191a;overflow:hidden}
#employees .emp-permission-card[open]{border-color:rgba(212,169,160,.46)}
#employees .emp-permission-card summary{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;cursor:pointer;list-style:none}
#employees .emp-permission-card summary::-webkit-details-marker{display:none}
#employees .emp-permission-card summary:after{content:'＋';color:#d6b2a6;font-size:14px}
#employees .emp-permission-card[open] summary:after{content:'−'}
#employees .emp-permission-name{color:#eee2dc;font-size:10px;font-weight:700}
#employees .emp-permission-meta{display:flex;align-items:center;gap:8px;margin-inline-start:auto}
#employees .emp-permission-count{color:#b7a29c;font-size:9px}
#employees .emp-permission-state{border:1px solid #514044;border-radius:30px;padding:3px 7px;color:#a99d9b;font-size:8px}
#employees .emp-permission-state.is-on{border-color:#88645f;color:#e1b8ac;background:rgba(125,82,76,.13)}
#employees .emp-permission-options{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:5px;padding:10px;border-top:1px solid #382e31;background:#151314}
#employees .emp-permission-option{display:flex;align-items:center;justify-content:center;gap:5px;min-width:0;color:#d8cbc6;font-size:9px}
#employees .emp-permission-option input{width:15px;height:15px;margin:0;accent-color:#c99c91;cursor:pointer}
#employees .emp-permission-option input:focus-visible{outline:2px solid #fff;outline-offset:2px}
#employees .emp-modal-notice{min-height:17px;margin-top:9px;color:#e3a0a0;font-size:10px;line-height:1.7}
#employees .emp-modal-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 19px;border-top:1px solid var(--emp-line);background:#151314}
#employees .emp-modal-foot>span{color:#968986;font-size:9px;line-height:1.6}
#employees .emp-modal-foot>div{display:flex;gap:7px;flex:0 0 auto}
#employees .emp-modal-foot .btn{min-height:35px;padding:0 13px;font-size:10px}
#employees .emp-modal button,#employees .emp-modal input,#employees .emp-modal select{ -webkit-tap-highlight-color:transparent }
@media(max-width:760px){
 #employees .emp-page-head{align-items:flex-start;flex-direction:column}
 #employees .emp-page-head>.btn{width:100%}
 #employees .emp-stats{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
 #employees .emp-stat{padding:11px 8px}
 #employees .emp-stat span{font-size:9px;line-height:1.5}
 #employees .emp-stat strong{font-size:22px}
 #employees .emp-stat small{font-size:8px;line-height:1.4}
 #employees .emp-modal{padding:7px}
 #employees .emp-modal-card{max-height:96vh;border-radius:12px}
 #employees .emp-modal-head,#employees .emp-modal-body{padding:13px}
 #employees .emp-modal-foot{padding:10px 13px}
 #employees .emp-modal-foot>span{max-width:48%}
}
@media(max-width:480px){
 #employees .emp-form-grid{grid-template-columns:1fr}
 #employees .emp-profile-editor{align-items:flex-start;padding:10px}
 #employees .emp-profile-preview{width:62px;height:62px;flex-basis:62px}
 #employees .emp-permission-legend{padding:0 4px}
 #employees .emp-permission-options{padding:9px 4px;gap:1px}
 #employees .emp-permission-option{gap:3px;font-size:8px;flex-direction:column}
 #employees .emp-permission-option input{width:16px;height:16px}
 #employees .emp-permission-card summary{padding:9px}
 #employees .emp-permission-name{font-size:9px}
 #employees .emp-permission-meta{gap:4px}
 #employees .emp-permission-count{font-size:8px}
 #employees .emp-permission-state{font-size:7px;padding:2px 5px}
 #employees .emp-security-note p{font-size:8px}
 #employees .emp-modal-foot{align-items:stretch;flex-direction:column}
 #employees .emp-modal-foot>span{max-width:none}
 #employees .emp-modal-foot>div{width:100%}
 #employees .emp-modal-foot .btn{flex:1}
}
`;
  style.textContent += String.raw`
#employees .emp-modal-card{max-height:min(92dvh,860px);max-height:min(92vh,860px)}
#employees .emp-modal-head{align-items:center;flex:0 0 auto}
#employees .emp-modal-x{display:grid;place-items:center;width:40px;height:40px;min-width:40px;border-radius:11px;font-size:27px;font-weight:400;line-height:1;flex-shrink:0}
#employees .emp-modal-tabs{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:11px 18px;background:#151416;border-bottom:1px solid var(--emp-line);flex:0 0 auto}
#employees .emp-modal-tab{min-height:44px;border:1px solid #594448;border-radius:10px;background:#211c1e;color:#d7c4be;font:700 12px Tahoma,Arial,sans-serif;cursor:pointer;transition:background .18s,border-color .18s,color .18s}
#employees .emp-modal-tab.is-active{background:linear-gradient(135deg,#c99b91,#a97973);border-color:#dfb5aa;color:#171314;box-shadow:0 3px 12px rgba(201,155,145,.15)}
#employees .emp-modal-tab:focus-visible,#employees .emp-modal-x:focus-visible{outline:2px solid #fff;outline-offset:2px}
#employees .emp-modal-body{min-height:0;flex:1 1 auto;overscroll-behavior:contain}
#employees .emp-modal-panel[hidden]{display:none!important}
#employees .emp-modal-panel{display:block}
#employees .emp-modal-panel.is-active{display:block}
#employees .emp-modal-panel .emp-permissions-head{margin-top:2px}
#employees .emp-modal-notice{margin-bottom:2px}
#employees .emp-modal-foot{flex:0 0 auto;position:relative;z-index:2;min-height:64px}
#employees .emp-modal-foot>div{display:flex;gap:8px}
#employees .emp-modal-foot .btn{min-height:40px;border-radius:9px;font-size:11px}
@media(max-width:760px){
 #employees .emp-modal{padding:8px;align-items:center}
 #employees .emp-modal-card{width:100%;max-height:calc(100dvh - 16px);max-height:calc(100vh - 16px);border-radius:15px}
 #employees .emp-modal-head{padding:13px 14px}
 #employees .emp-modal-head h3{font-size:17px}
 #employees .emp-modal-head p{font-size:10px}
 #employees .emp-modal-x{width:40px;height:40px;min-width:40px}
 #employees .emp-modal-tabs{padding:9px 12px;gap:7px}
 #employees .emp-modal-tab{min-height:43px;font-size:11px}
 #employees .emp-modal-body{padding:14px 13px}
 #employees .emp-modal-foot{padding:10px 12px;gap:8px}
 #employees .emp-modal-foot>span{max-width:44%;font-size:9px}
 #employees .emp-modal-foot>div{flex:1}
 #employees .emp-modal-foot .btn{flex:1;min-width:0;padding:0 8px}
}
@media(max-width:380px){
 #employees .emp-modal-head p{max-width:245px}
 #employees .emp-modal-foot{align-items:stretch;flex-direction:column}
 #employees .emp-modal-foot>span{max-width:none}
 #employees .emp-modal-foot>div{width:100%}
}\n`;
  style.textContent += "#employees .emp-modal{padding:10px;box-sizing:border-box}\n#employees .emp-modal-card{width:min(820px,100%);height:min(760px,calc(100dvh - 20px));max-height:calc(100dvh - 20px);min-height:0}\n#employees .emp-modal-head{padding:11px 15px;gap:10px;align-items:center}\n#employees .emp-modal-head h3{font-size:16px;margin:3px 0}\n#employees .emp-modal-head p{font-size:9px;line-height:1.45}\n#employees .emp-modal-x{width:36px;height:36px;min-width:36px;font-size:24px}\n#employees .emp-modal-tabs{padding:8px 12px;gap:7px}\n#employees .emp-modal-tab{min-height:39px;font-size:11px}\n#employees .emp-modal-body{padding:11px 14px;min-height:0;flex:1 1 0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}\n#employees .emp-form-title{font-size:11px;margin-bottom:7px}\n#employees .emp-profile-editor{padding:8px 10px;gap:10px;margin-bottom:9px}\n#employees .emp-profile-preview{width:52px;height:52px;flex-basis:52px;font-size:19px}\n#employees .emp-profile-upload strong{font-size:10px}\n#employees .emp-profile-upload p{font-size:8px;margin:3px 0 6px}\n#employees .emp-profile-actions .btn{min-height:27px;padding:4px 8px;font-size:8px}\n#employees .emp-form-grid{row-gap:9px;column-gap:10px}\n#employees .emp-field{gap:4px}\n#employees .emp-field>span{font-size:9px}\n#employees .emp-field input,#employees .emp-field select{min-height:35px;padding:7px 9px;font-size:10px}\n#employees .emp-account-state>div{min-height:35px;padding:7px 9px;font-size:9px}\n#employees .emp-modal-foot{flex:0 0 auto;min-height:0;padding:9px 14px;gap:10px}\n#employees .emp-modal-foot>span{font-size:8px;line-height:1.45;max-width:48%}\n#employees .emp-modal-foot>div{display:flex;gap:7px;flex:0 0 auto}\n#employees .emp-modal-foot .btn{min-height:35px;padding:0 12px;font-size:10px}\n@media(max-width:760px){\n #employees .emp-modal{padding:max(8px,env(safe-area-inset-top)) 8px max(8px,env(safe-area-inset-bottom));align-items:center}\n #employees .emp-modal-card{width:100%;height:calc(100dvh - 16px);max-height:calc(100dvh - 16px);border-radius:13px}\n #employees .emp-modal-head{padding:9px 11px}\n #employees .emp-modal-head h3{font-size:15px}\n #employees .emp-modal-head p{font-size:8px}\n #employees .emp-modal-x{width:34px;height:34px;min-width:34px;font-size:23px}\n #employees .emp-modal-tabs{padding:7px 9px;gap:6px}\n #employees .emp-modal-tab{min-height:37px;font-size:10px}\n #employees .emp-modal-body{padding:10px 11px}\n #employees .emp-profile-editor{padding:7px 8px;margin-bottom:8px}\n #employees .emp-profile-preview{width:46px;height:46px;flex-basis:46px}\n #employees .emp-form-grid{grid-template-columns:1fr;row-gap:8px}\n #employees .emp-field input,#employees .emp-field select{min-height:34px}\n #employees .emp-modal-foot{padding:8px 10px;flex-direction:row;align-items:center}\n #employees .emp-modal-foot>span{max-width:42%;font-size:8px}\n #employees .emp-modal-foot>div{width:auto;flex:1}\n #employees .emp-modal-foot .btn{flex:1;min-width:0;min-height:35px;padding:0 6px;font-size:9px}\n}\n@media(max-width:380px){\n #employees .emp-modal-head p{max-width:none}\n #employees .emp-modal-foot{flex-direction:row;align-items:center}\n #employees .emp-modal-foot>span{max-width:40%}\n #employees .emp-modal-foot>div{width:auto}\n}";
  style.textContent += "#employees .emp-table-shell{overflow-x:auto;overflow-y:hidden;-webkit-overflow-scrolling:touch}\n#employees .emp-table{min-width:760px}\n#employees .emp-table th,#employees .emp-table td{padding:11px 10px}\n#employees .emp-table td{overflow-wrap:anywhere}\n#employees .emp-email-cell{direction:ltr;text-align:left;max-width:190px}\n#employees .emp-person{min-width:0}\n#employees .emp-person>div{min-width:0}\n#employees .emp-person strong{overflow-wrap:anywhere}\n@media(max-width:760px){\n #employees .emp-toolbar{gap:8px}\n #employees .emp-search{max-width:none;min-width:0}\n #employees .emp-table-shell{overflow-x:auto;overflow-y:hidden;border:1px solid rgba(212,169,160,.28);border-radius:12px;background:#171516;scrollbar-width:thin}\n #employees .emp-table{display:table;width:100%;min-width:0;table-layout:fixed;border-collapse:collapse}\n #employees .emp-table thead{display:table-header-group}\n #employees .emp-table tbody{display:table-row-group}\n #employees .emp-table tr{display:table-row}\n #employees .emp-table th,#employees .emp-table td{display:table-cell;padding:9px 5px;font-size:9px;white-space:normal;vertical-align:middle;overflow-wrap:anywhere}\n #employees .emp-table th{font-size:8px;line-height:1.4}\n #employees .emp-table th:nth-child(3),#employees .emp-table td:nth-child(3),#employees .emp-table th:nth-child(4),#employees .emp-table td:nth-child(4){display:none}\n #employees .emp-table th:nth-child(1),#employees .emp-table td:nth-child(1){width:34%}\n #employees .emp-table th:nth-child(2),#employees .emp-table td:nth-child(2){width:22%}\n #employees .emp-table th:nth-child(5),#employees .emp-table td:nth-child(5){width:14%}\n #employees .emp-table th:nth-child(6),#employees .emp-table td:nth-child(6){width:16%}\n #employees .emp-table th:nth-child(7),#employees .emp-table td:nth-child(7){width:14%}\n #employees .emp-person{display:flex;align-items:center;gap:5px;min-width:0}\n #employees .emp-avatar{width:27px;height:27px;flex:0 0 27px;border-radius:8px;font-size:10px}\n #employees .emp-person strong{font-size:8px;line-height:1.4;white-space:normal}\n #employees .emp-person small{font-size:7px;margin-top:2px}\n #employees .emp-count-pill,#employees .emp-account-pill{display:inline-flex;white-space:normal;line-height:1.35;font-size:7px;padding:3px 4px;text-align:center;justify-content:center}\n #employees .emp-account-pill:before{width:5px;height:5px;flex:0 0 5px}\n #employees .emp-row-actions{display:flex;flex-direction:column;gap:4px;white-space:normal}\n #employees .emp-row-actions button{width:100%;min-height:25px!important;padding:3px 4px!important;font-size:8px!important}\n #employees .emp-email-cell{direction:ltr;text-align:left;max-width:none;word-break:break-all}\n #employees .emp-table tbody tr:not(.emp-employee-row) td{display:table-cell;padding:15px;text-align:center}\n}\n@media(max-width:380px){\n #employees .emp-table th,#employees .emp-table td{padding:7px 3px;font-size:8px}\n #employees .emp-person{gap:3px}\n #employees .emp-avatar{width:23px;height:23px;flex-basis:23px}\n #employees .emp-person strong{font-size:7px}\n #employees .emp-row-actions button{font-size:7px!important}\n}";
  style.textContent += `
#employees .emp-table{table-layout:fixed}
#employees .emp-table th:nth-child(1),#employees .emp-table td:nth-child(1){width:20%}
#employees .emp-table th:nth-child(2),#employees .emp-table td:nth-child(2){width:14%}
#employees .emp-table th:nth-child(3),#employees .emp-table td:nth-child(3){width:17%}
#employees .emp-table th:nth-child(4),#employees .emp-table td:nth-child(4){width:11%}
#employees .emp-table th:nth-child(5),#employees .emp-table td:nth-child(5){width:12%}
#employees .emp-table th:nth-child(6),#employees .emp-table td:nth-child(6){width:11%}
#employees .emp-table th:nth-child(7),#employees .emp-table td:nth-child(7){width:7%}
#employees .emp-table th:nth-child(8),#employees .emp-table td:nth-child(8){width:8%}
#employees .emp-activation-cell{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;min-width:0}
#employees .emp-activation-cell small{font-size:8px;color:#c9b4ae;white-space:nowrap}
#employees .emp-activation-switch{position:relative;width:38px;height:21px;flex:0 0 21px;padding:0;border:1px solid #746568;border-radius:30px;background:#494044;cursor:pointer;transition:background .18s,border-color .18s}
#employees .emp-activation-switch span{position:absolute;top:2px;right:2px;width:15px;height:15px;border-radius:50%;background:#eee4e1;transition:transform .18s}
#employees .emp-activation-switch.is-on{background:#168447;border-color:#2ab66a}
#employees .emp-activation-switch.is-on span{transform:translateX(-17px);background:#fff}
#employees .emp-activation-switch:disabled{opacity:.35;cursor:not-allowed}
#employees .emp-activation-switch:focus-visible{outline:2px solid #fff;outline-offset:3px}
@media(max-width:760px){
 #employees .emp-table{min-width:0!important;width:100%!important}
 #employees .emp-table th:nth-child(1),#employees .emp-table td:nth-child(1){width:26%!important}
 #employees .emp-table th:nth-child(2),#employees .emp-table td:nth-child(2){width:18%!important}
 #employees .emp-table th:nth-child(5),#employees .emp-table td:nth-child(5){width:14%!important}
 #employees .emp-table th:nth-child(6),#employees .emp-table td:nth-child(6){width:15%!important}
 #employees .emp-table th:nth-child(7),#employees .emp-table td:nth-child(7){width:13%!important}
 #employees .emp-table th:nth-child(8),#employees .emp-table td:nth-child(8){width:14%!important}
 #employees .emp-person{min-width:0!important;gap:4px!important}
 #employees .emp-person strong{font-size:8px!important;overflow-wrap:anywhere}
 #employees .emp-activation-switch{width:34px;height:19px;flex-basis:19px}
 #employees .emp-activation-switch span{width:13px;height:13px}
 #employees .emp-activation-switch.is-on span{transform:translateX(-15px)}
}
`;
  style.textContent += `
/* Keep all employee columns visible and restore edit/delete actions on narrow screens */
#employees .emp-table-shell{overflow-x:auto!important;overflow-y:hidden!important;-webkit-overflow-scrolling:touch;scrollbar-width:thin}
#employees .emp-table{width:100%;min-width:900px;table-layout:fixed}
#employees .emp-table th:nth-child(1),#employees .emp-table td:nth-child(1){width:17%}
#employees .emp-table th:nth-child(2),#employees .emp-table td:nth-child(2){width:12%}
#employees .emp-table th:nth-child(3),#employees .emp-table td:nth-child(3){width:16%}
#employees .emp-table th:nth-child(4),#employees .emp-table td:nth-child(4){width:10%}
#employees .emp-table th:nth-child(5),#employees .emp-table td:nth-child(5){width:11%}
#employees .emp-table th:nth-child(6),#employees .emp-table td:nth-child(6){width:12%}
#employees .emp-table th:nth-child(7),#employees .emp-table td:nth-child(7){width:11%}
#employees .emp-table th:nth-child(8),#employees .emp-table td:nth-child(8){width:11%}
#employees .emp-row-actions{display:flex!important;flex-direction:row!important;align-items:center;justify-content:center;gap:6px;white-space:nowrap}
#employees .emp-row-actions button{width:auto!important;min-width:48px;white-space:nowrap}
#employees .emp-activation-cell{min-width:64px}
#employees .emp-person{min-width:0}
#employees .emp-person strong{white-space:normal;overflow-wrap:anywhere}
@media(max-width:760px){
 #employees .emp-table{display:table!important;width:900px!important;min-width:900px!important;table-layout:fixed!important}
 #employees .emp-table thead{display:table-header-group!important}
 #employees .emp-table tbody{display:table-row-group!important}
 #employees .emp-table tr{display:table-row!important}
 #employees .emp-table th,#employees .emp-table td{display:table-cell!important;padding:10px 8px!important;font-size:10px!important;white-space:normal;vertical-align:middle;overflow-wrap:anywhere}
 #employees .emp-table th{font-size:9px!important;line-height:1.5}
 #employees .emp-table th:nth-child(1),#employees .emp-table td:nth-child(1){width:160px!important}
 #employees .emp-table th:nth-child(2),#employees .emp-table td:nth-child(2){width:105px!important}
 #employees .emp-table th:nth-child(3),#employees .emp-table td:nth-child(3){width:150px!important}
 #employees .emp-table th:nth-child(4),#employees .emp-table td:nth-child(4){width:95px!important}
 #employees .emp-table th:nth-child(5),#employees .emp-table td:nth-child(5){width:105px!important}
 #employees .emp-table th:nth-child(6),#employees .emp-table td:nth-child(6){width:115px!important}
 #employees .emp-table th:nth-child(7),#employees .emp-table td:nth-child(7){width:95px!important}
 #employees .emp-table th:nth-child(8),#employees .emp-table td:nth-child(8){width:110px!important}
 #employees .emp-person{gap:7px!important}
 #employees .emp-avatar{width:30px!important;height:30px!important;flex-basis:30px!important}
 #employees .emp-person strong{font-size:9px!important}
 #employees .emp-person small{font-size:8px!important}
 #employees .emp-count-pill,#employees .emp-account-pill{font-size:8px!important;padding:4px 6px!important}
 #employees .emp-row-actions{flex-direction:row!important;gap:5px!important}
 #employees .emp-row-actions button{width:auto!important;min-height:28px!important;padding:4px 7px!important;font-size:9px!important}
}
`;
  style.textContent += `
#employeeDeleteConfirm.emp-result-modal{position:fixed!important;inset:0!important;z-index:20001!important;background:rgba(0,0,0,.76)!important;backdrop-filter:blur(5px);display:flex!important;align-items:center!important;justify-content:center!important;padding:16px!important;box-sizing:border-box}
#employeeDeleteConfirm.emp-result-modal .emp-result-box{position:relative;width:min(360px,100%);margin:auto;background:linear-gradient(150deg,#292126,#17171a);border:1px solid rgba(205,165,126,.55);border-radius:14px;padding:25px 21px 21px;text-align:center;box-shadow:0 22px 65px #000b;color:#f2e9e5}
#employeeDeleteConfirm .emp-result-close{position:absolute;top:0;left:0;width:34px;height:32px;padding:0;border:0;border-right:1px solid rgba(212,154,165,.42);border-bottom:1px solid rgba(212,154,165,.42);border-radius:0;background:rgba(212,154,165,.10);color:#e8c1cb;font:22px/1 Tahoma,Arial,sans-serif;cursor:pointer;display:grid;place-items:center}
#employeeDeleteConfirm .emp-result-icon{width:44px;height:44px;margin:0 auto 12px;border-radius:50%;display:grid;place-items:center;background:#b50918;border:1px solid #e34a55;color:#fff;font-size:21px;font-weight:900}
#employeeDeleteConfirm h3{margin:10px 0 12px;color:#ead0b0;font-size:17px}
#employeeDeleteConfirm ul{margin:0 0 18px;padding:0 18px 0 0;text-align:right;color:#e5d9d5;font-size:13px;line-height:1.9}
#employeeDeleteConfirm li{margin:5px 0}
#employeeDeleteConfirm li strong{color:#e6c18f}
#employeeDeleteConfirm .emp-result-actions{display:flex;justify-content:center;gap:9px;flex-wrap:wrap}
#employeeDeleteConfirm .emp-result-ok{min-height:39px;padding:8px 17px;border:1px solid rgba(205,165,126,.5);border-radius:8px;font-size:12px;font-weight:700;cursor:pointer}
@media(max-width:420px){#employeeDeleteConfirm.emp-result-modal{padding:14px!important}#employeeDeleteConfirm.emp-result-modal .emp-result-box{width:100%;padding:23px 16px 17px}#employeeDeleteConfirm h3{font-size:15px}#employeeDeleteConfirm ul{font-size:12px}}
`;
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
  const linkedAccount = Boolean(employee?.authUserId);
  $('employeeChangePassword').checked = false;
  $('employeeChangePasswordWrap').hidden = !linkedAccount;
  $('employeePasswordField').hidden = linkedAccount;
  $('employeeConfirmPasswordWrap').hidden = linkedAccount;
  $('employeePassword').required = !linkedAccount;
  $('employeePassword').disabled = linkedAccount;
  $('employeeConfirmPassword').required = !linkedAccount;
  $('employeeConfirmPassword').disabled = linkedAccount;
  $('employeePassword').placeholder = linkedAccount ? 'أدخل كلمة المرور الجديدة' : 'كلمة مرور مؤقتة (12 حرفًا على الأقل)';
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

$('employeeChangePassword')?.addEventListener('change', event => {
  const enabled = event.target.checked;
  $('employeePasswordField').hidden = !enabled;
  $('employeeConfirmPasswordWrap').hidden = !enabled;
  $('employeePassword').disabled = !enabled;
  $('employeeConfirmPassword').disabled = !enabled;
  $('employeePassword').required = enabled;
  $('employeeConfirmPassword').required = enabled;
  $('employeePassword').value = '';
  $('employeeConfirmPassword').value = '';
  $('employeePassword').placeholder = 'كلمة مرور جديدة (12 حرفًا على الأقل)';
});

function closeModal() {
  $('employeeModal').hidden = true;
  $('employeeModal').setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  editingId = null;
}

async function toggleEmployeeAccount(employeeId, button) {
  const employee = employees.find(item => item.id === employeeId);
  if (!employee || !employee.authUserId || button.disabled) return;
  const nextState = employee.isActive === false;
  const previousState = employee.isActive !== false;
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  try {
    const { data, error } = await supabase.functions.invoke('luxwear-employee-account', {
      body: { action:'set-active', employeeId, isActive:nextState }
    });
    if (error || data?.error || !data?.success) {
      throw new Error(data?.error || error?.message || 'تعذر تحديث حالة حساب الموظف.');
    }
    employee.isActive = nextState;
    render();
    note(nextState ? 'تم تفعيل حساب الموظف، ويمكنه تسجيل الدخول.' : 'تم إيقاف حساب الموظف ومنع تسجيل الدخول.');
    showEmployeeResult(nextState ? 'تم تفعيل الحساب' : 'تم إيقاف الحساب', [
      nextState ? 'يمكن للموظف الآن تسجيل الدخول ببياناته.' : 'لن يتمكن الموظف من تسجيل الدخول بهذا الحساب حتى تعيد تفعيله.'
    ], true);
  } catch (error) {
    employee.isActive = previousState;
    render();
    showEmployeeResult('تعذر تغيير حالة الحساب', [error.message || 'حدث خطأ أثناء تحديث حالة الحساب.'], false);
  }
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
      '<td data-label="حالة الحساب"><span class="emp-account-pill">' + (linked ? 'حساب مرتبط' : 'بانتظار ربط الحساب') + '</span></td>' +
      '<td data-label="تفعيل الحساب"><div class="emp-activation-cell"><button type="button" class="emp-activation-switch ' + (employee.isActive === false ? '' : 'is-on') + '" role="switch" aria-checked="' + (employee.isActive === false ? 'false' : 'true') + '" aria-label="' + (employee.isActive === false ? 'تفعيل حساب ' : 'تعطيل حساب ') + name + '" data-toggle-employee-active="' + esc(employee.id) + '"' + (!linked ? ' disabled title="اربط حساب الدخول أولًا"' : '') + '><span></span></button><small>' + (employee.isActive === false ? 'غير مفعل' : 'مفعل') + '</small></div></td>' +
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
  const ownId = session.luxwearEmployeeId || '';
  const mayAdd = canManageEmployees('add');
  $('employeeAdd').hidden = !mayAdd;
  $('employeeEmptyAdd').hidden = !mayAdd || employees.length > 0;
  $('employeeRows').querySelectorAll('[data-edit-employee]').forEach(button => {
    const target = employees[Number(button.dataset.editEmployee)];
    button.hidden = !canManageEmployees('edit') || (!session.isLuxwearManager && target?.id === ownId);
  });
  $('employeeRows').querySelectorAll('[data-remove-employee]').forEach(button => {
    const target = employees[Number(button.dataset.removeEmployee)];
    button.hidden = !canManageEmployees('delete') || (!session.isLuxwearManager && target?.id === ownId);
  });
  $('employeeRows').querySelectorAll('[data-toggle-employee-active]').forEach(button => {
    const target = employees.find(item => item.id === button.dataset.toggleEmployeeActive);
    button.hidden = !canManageEmployees('edit') || (!session.isLuxwearManager && target?.id === ownId);
  });
}

async function load() {
  note('جارٍ تحميل سجل الموظفين...');
  const { data, error } = await supabase.functions.invoke('luxwear-employee-account', { body:{ action:'list' } });
  if (error || data?.error || !data?.success) {
    note('تعذر تحميل سجل الموظفين: ' + (data?.error || error?.message || 'لا توجد صلاحية.'), true);
    return;
  }
  employees = Array.isArray(data.employees) ? data.employees.map(employee => ({
    ...employee, permissions:normalizePermissions(employee.permissions)
  })) : [];
  employeePhotoCache.clear();
  await Promise.all(employees.filter(employee => employee.authUserId).map(resolveEmployeePhoto));
  render();
  note('تم تحميل سجل الموظفين بنجاح.');
}

async function persist() {
  return false;
}

async function saveEmployee() {
 if(isSaving)return; clearEmployeeFieldErrors();
 if (!canManageEmployees(editingId ? 'edit' : 'add')) {
   showEmployeeResult('لا توجد صلاحية',['ليس لديك صلاحية لتنفيذ هذا الإجراء.'],false); return;
 }
 const firstName=$('employeeFirstName').value.trim(), secondName=$('employeeSecondName').value.trim();
 const name=[firstName,secondName].filter(Boolean).join(' '), phone=$('employeePhone').value.trim();
 const email=$('employeeEmail').value.trim().toLowerCase(), job=$('employeeJob').value.trim(), role=$('employeeRole').value;
 const temporaryPassword=$('employeePassword').value, confirmPassword=$('employeeConfirmPassword').value;
 const existing=editingId?employees.find(e=>e.id===editingId):null, errors=[];
 if (!session.isLuxwearManager && existing?.id === session.luxwearEmployeeId) errors.push('لا يمكنك تعديل بياناتك أو صلاحياتك من هذا القسم.');
 if(!firstName){errors.push('الاسم الأول مطلوب.');markEmployeeFieldError('employeeFirstName');}
 if(!secondName){errors.push('الاسم الثاني مطلوب.');markEmployeeFieldError('employeeSecondName');}
 if(!email){errors.push('البريد الإلكتروني مطلوب لإنشاء حساب الدخول.');markEmployeeFieldError('employeeEmail');}
 else if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){errors.push('صيغة البريد الإلكتروني غير صحيحة.');markEmployeeFieldError('employeeEmail');}
 if(phone&&!/^[+0-9\s()-]{7,30}$/.test(phone)){errors.push('رقم الهاتف غير صالح.');markEmployeeFieldError('employeePhone');}
  const changeExistingPassword = Boolean(existing?.authUserId && $('employeeChangePassword').checked);
  if(!existing?.authUserId || changeExistingPassword){
   if(temporaryPassword.length<12){errors.push(existing?.authUserId?'كلمة المرور الجديدة يجب ألا تقل عن 12 حرفًا.':'كلمة المرور المؤقتة يجب ألا تقل عن 12 حرفًا.');markEmployeeFieldError('employeePassword');}
   if(!confirmPassword){errors.push('تأكيد كلمة المرور مطلوب.');markEmployeeFieldError('employeeConfirmPassword');}
   else if(temporaryPassword!==confirmPassword){errors.push('كلمتا المرور غير متطابقتين.');markEmployeeFieldError('employeePassword');markEmployeeFieldError('employeeConfirmPassword');}
  }
 if(existing?.authUserId&&existing.email&&existing.email.toLowerCase()!==email){errors.push('لا يمكن تغيير بريد حساب مربوط من هنا.');markEmployeeFieldError('employeeEmail');}
 if(countPermissions(normalizePermissions(draftPermissions))<1)errors.push('يجب تحديد صلاحية واحدة على الأقل من تبويب الصلاحيات.');
 const duplicate=employees.find(e=>e.id!==editingId&&((phone&&String(e.phone||'').trim()===phone)||(email&&String(e.email||'').trim().toLowerCase()===email)));
 if(duplicate){errors.push('رقم الهاتف أو البريد الإلكتروني مسجل لموظف آخر بالفعل.');if(email===String(duplicate.email||'').trim().toLowerCase())markEmployeeFieldError('employeeEmail');if(phone&&phone===String(duplicate.phone||'').trim())markEmployeeFieldError('employeePhone');}
 if(errors.length){setModalTab(errors.some(x=>x.includes('صلاحية'))?'permissions':'info');formNote('راجع الأخطاء الموضحة قبل الحفظ.');showEmployeeResult('لا يمكن حفظ بيانات الموظف',errors,false);return;}
 const entry={...(existing||{}),id:existing?.id||(crypto.randomUUID?crypto.randomUUID():'emp-'+Date.now()+'-'+Math.random().toString(36).slice(2,8)),name,firstName,secondName,phone,email,job,role,photo:draftPhoto,permissions:normalizePermissions(draftPermissions),createdAt:existing?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString()};
 isSaving=true;$('employeeSave').disabled=true;$('employeeSave').textContent='جارٍ الحفظ...';
 try {
   const { data, error } = await supabase.functions.invoke('luxwear-employee-account', {
     body:{ action:'save', employee:entry, password:existing?.authUserId?'':temporaryPassword, changePassword:changeExistingPassword }
   });
   if(error||data?.error||!data?.success) throw new Error(data?.error||error?.message||'تعذر حفظ الموظف.');
   if(existing) employees=employees.map(item=>item.id===entry.id?data.employee: item);
   else employees=[...employees,data.employee];
   isSaving=false;$('employeeSave').disabled=false;$('employeeSave').textContent=editingId?'حفظ التعديلات':'حفظ البيانات';
   render();closeModal();
   showEmployeeResult(existing?'تم تحديث الموظف بنجاح':'تمت إضافة الموظف بنجاح',[existing?(changeExistingPassword?'تم تحديث البيانات والصلاحيات وتغيير كلمة مرور الحساب.':'تم تحديث البيانات والصلاحيات دون تغيير كلمة المرور الحالية.'):'تم حفظ البيانات وإنشاء حساب الدخول وربط الصلاحيات بنجاح.'],true);
   note(existing?'تم تحديث بيانات الموظف وصلاحياته وحساب الدخول.':'تم إنشاء الموظف وحساب الدخول وربط الصلاحيات بنجاح.');
 } catch(error) {
   isSaving=false;$('employeeSave').disabled=false;$('employeeSave').textContent=editingId?'حفظ التعديلات':'حفظ البيانات';
   showEmployeeResult('تعذر حفظ الموظف',[error.message||'حدث خطأ أثناء الحفظ.'],false);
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
  if (!canManageEmployees('delete')) return;
  const employee = employees[index];
  if (!employee) return;
  if (!session.isLuxwearManager && employee.id === session.luxwearEmployeeId) {
    showEmployeeResult('لا يمكن تنفيذ الحذف',['لا يمكنك حذف حسابك بنفسك.'],false); return;
  }
  if (!await confirmEmployeeDeletion(employee)) return;
  try {
    const { data, error } = await supabase.functions.invoke('luxwear-employee-account', {
      body:{ action:'delete', employeeId:employee.id }
    });
    if(error||data?.error||!data?.success) throw new Error(data?.error||error?.message||'تعذر حذف الموظف.');
    employees=employees.filter(item=>item.id!==employee.id);
    render();
    note('تم حذف الموظف وحساب دخوله.');
    showEmployeeResult('تم حذف الموظف بنجاح',['تم حذف سجل الموظف وإلغاء حساب دخوله.'],true);
  } catch(error) {
    showEmployeeResult('تعذر حذف الموظف',[error.message||'لم يتم حذف الموظف.'],false);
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
$('employeeRows').addEventListener('click', event => {
  const activation = event.target.closest('[data-toggle-employee-active]');
  if (activation) { toggleEmployeeAccount(activation.dataset.toggleEmployeeActive, activation); return; }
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
