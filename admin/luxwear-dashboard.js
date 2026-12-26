import { supabase, requireLuxAdmin } from './luxwear-supabase.js';
window.__luxVisitorsModuleStarted=true;
const visitorBootstrapNotice=document.getElementById('visitorsNotice');
if(visitorBootstrapNotice)visitorBootstrapNotice.textContent='تم تشغيل لوحة الإدارة؛ جاري التحقق من الصلاحيات وتحميل التقرير...';

// Capture logout clicks before view-specific handlers; do not depend on dashboard initialization.
document.addEventListener('click', async event => {
  const button=event.target.closest('#logoutBtn');
  if(!button)return;
  event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();button.disabled=true;
  try{await supabase.auth.signOut({scope:'local'});}catch(err){console.warn('Logout error',err);}
  try{sessionStorage.clear();localStorage.removeItem('luxwear-notifications-seen');}catch(_){}
  location.replace('./admin-login.html?logout=1&v=20261129');
},true);

const session = await requireLuxAdmin();
if (session) {
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));


  const surveySection = $('surveys');
  const table = surveySection?.querySelector('#surveyList');
  const surveyListPanel = table?.closest('.survey-panel');
  const notice = surveySection?.querySelector('#surveysNotice');
  const detail = $('surveyDetail');
  const search = $('surveySearch');
  const from = $('surveyFrom');
  const to = $('surveyTo');
  if(from&&!from.value){const now=new Date();from.value=localDateInput(new Date(now.getFullYear(),now.getMonth(),1));}
  if(to&&!to.value){to.value=localDateInput(new Date());}
  const reviewFrom = $('reviewsFrom');
  const reviewTo = $('reviewsTo');
  const reviewApply = $('reviewsApply');
  const reviewDataStatus = $('reviewsDataStatus');
  function setReviewReportDates(){const today=new Date(),first=new Date(today.getFullYear(),today.getMonth(),1);if(reviewFrom)reviewFrom.value=localDateInput(first);if(reviewTo)reviewTo.value=localDateInput(today);}
  function setReviewDataStatus(state){if(!reviewDataStatus)return;const config=state==='ok'?{icon:'✓',label:'اتصال بيانات التقييمات نشط',className:'is-ok'}:state==='error'?{icon:'×',label:'اتصال بيانات التقييمات متوقف',className:'is-error'}:{icon:'…',label:'جارٍ التحقق من بيانات التقييمات',className:'is-loading'};reviewDataStatus.className='reviews-data-status '+config.className;reviewDataStatus.innerHTML='<i class="status-icon" aria-hidden="true">'+config.icon+'</i><span>'+config.label+'</span>';}
  setReviewReportDates();
  setReviewDataStatus('loading');
  reviewApply?.addEventListener('click',updateReports);
  document.querySelector('#nav button[data-view="reviews"]')?.addEventListener('click',()=>{setReviewReportDates();updateReports();});
  const questions = [
    'كيف تقيّم تجربتك بشكل عام مع LUX WEAR؟',
    'كيف قمت بالشراء من LUX WEAR؟',
    'كيف تعرّفت على LUX WEAR لأول مرة؟',
    'ما مدى رضاك عن جودة المنتجات والخامات؟',
    'كيف ترى أسعار منتجاتنا مقارنة بجودتها؟',
    'كيف تقيّم مستوى الخدمة والتعامل داخل المتجر؟',
    'هل وجدت لدينا التنوع والموديلات التي تبحث عنها؟',
    'من وجهة نظرك، ما الجانب الذي تتمنى أن نعمل على تطويره؟',
    'ما المنتجات أو الموديلات التي تتمنى أن نوفرها لك مستقبلاً؟',
    'هل لديك أي ملاحظات أو أفكار أخرى تود مشاركتنا بها؟',
    'ما مدى احتمالية ترشيحك LUX WEAR لأصدقائك ومعارفك؟'
  ];
  const answerAt = (answers, index) => Array.isArray(answers) ? (answers[index] ?? '') :
    answers && typeof answers === 'object' ? (answers['q'+(index+1)] ?? answers[index] ?? '') : '';
  const dateParts = value => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return ['—','—','—'];
    const cardDay = new Intl.DateTimeFormat('en-GB',{day:'2-digit'}).format(date);
    const cardMonth = new Intl.DateTimeFormat('ar-EG',{month:'long'}).format(date);
    const cardDate = cardDay+' '+cardMonth;
    const clock = String((date.getHours()%12)||12).padStart(2,'0')+':'+String(date.getMinutes()).padStart(2,'0');
    const period = date.getHours()>=12?'م':'ص';
    return [
      new Intl.DateTimeFormat('ar-EG',{weekday:'long'}).format(date),
      cardDate,
      clock+' '+period
    ];
  };
  let records = [];
  let selected = null;
  let lastNotificationSeen = localStorage.getItem('luxwear-notifications-seen') || '';
  let seenNotificationIds = new Set();
  try {
    const savedSeenIds = JSON.parse(localStorage.getItem('luxwear-notifications-seen-ids') || '[]');
    if (Array.isArray(savedSeenIds)) seenNotificationIds = new Set(savedSeenIds.map(String));
  } catch (_) {}
  function markNotificationRead(reviewId) {
    if (reviewId === undefined || reviewId === null) return;
    seenNotificationIds.add(String(reviewId));
    try { localStorage.setItem('luxwear-notifications-seen-ids', JSON.stringify([...seenNotificationIds])); } catch (_) {}
    renderNotifications();
  }
  function isNotificationUnread(record) {
    return !seenNotificationIds.has(String(record.id)) &&
      (!lastNotificationSeen || new Date(record.created_at) > new Date(lastNotificationSeen));
  }

  let surveyStatusFilter='all';
  let surveyVisibleCount=5;
  const surveyStatusLabel=status=>status==='approved'?'معتمد':status==='rejected'?'مرفوض':'جديد';
  const surveyStatusClass=status=>status==='approved'?'approved':status==='rejected'?'rejected':'pending';
  const surveyInitials=name=>{const parts=String(name||'عميل').trim().split(/\s+/).filter(Boolean);return (parts[0]?.[0]||'ع')+(parts[1]?.[0]||'');};
  function renderDetail(record) {
    if (!detail || !record) return;
    selected=record;
    markNotificationRead(record.id);
    const [day,date,time]=dateParts(record.created_at);
    const status=record.status||'pending';
    const setText=(id,value)=>{const el=$(id);if(el)el.textContent=value||'—';};
    setText('surveyDetailAvatar',surveyInitials(record.customer_name));
    setText('surveyDetailName',record.customer_name||'عميل');
    setText('surveyDetailPhone',record.phone||'—');
    setText('surveyDetailDate',new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date(record.created_at)));
    setText('surveyDetailTime',time);
    const state=$('surveyDetailState');
    if(state){state.className='survey-state '+surveyStatusClass(status);state.textContent=surveyStatusLabel(status);}
    const answers=$('surveyAnswers');
    if(answers)answers.innerHTML=questions.map((question,index)=>
      '<div class="survey-answer"><span class="survey-answer-num">'+String(index+1).padStart(2,'0')+'</span><div><div class="survey-question">'+esc(question)+'</div><div class="survey-answer-text">'+esc(answerAt(record.answers,index)||'—')+'</div></div></div>'
    ).join('');
    const actions=$('surveyDetailActions');
    if(actions)actions.innerHTML=(status==='rejected'?'':'<button type="button" data-survey-action="rejected">رفض الاستبيان</button>')+
      (status==='approved'?'':'<button type="button" class="primary" data-survey-action="approved">اعتماد الاستبيان</button>');
    if(surveyListPanel)surveyListPanel.hidden=true;
    detail.classList.add('open');
    detail.scrollIntoView({behavior:'smooth',block:'start'});
  }
  async function updateSurveyStatus(record,status,button) {
    if(!record)return;
    if(button)button.disabled=true;
    const {data:{user}}=await supabase.auth.getUser();
    const {error}=await supabase.from('customer_reviews').update({
      status,reviewed_at:new Date().toISOString(),reviewed_by:user.id
    }).eq('id',record.id);
    if(error){if(notice)notice.textContent='تعذر تحديث حالة الاستبيان: '+error.message;if(button)button.disabled=false;return;}
    record.status=status;record.reviewed_at=new Date().toISOString();record.reviewed_by=user.id;
    if(notice)notice.textContent=status==='approved'?'تم اعتماد الاستبيان.':'تم رفض الاستبيان.';
    render();updateReports();renderNotifications();
    if(detail?.classList.contains('open'))renderDetail(record);
  }
  const monthPicker = document.createElement('input'); monthPicker.type='month'; monthPicker.id='reportMonth'; monthPicker.style.cssText='position:absolute;opacity:0;width:1px;height:1px;pointer-events:none'; const monthToolbar=document.querySelector('.month-toolbar'); const monthButton=$('monthBtn'); if(monthToolbar&&!$('reportMonth')) monthToolbar.appendChild(monthPicker); const now=new Date(); monthPicker.value=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0'); monthButton?.addEventListener('click',()=>{monthPicker.focus();try{monthPicker.showPicker()}catch{monthPicker.click()}}); monthPicker.addEventListener('change',()=>updateReports());
  function currentMonthRange() {
    const month = $('reportMonth')?.value;
    if (!month) return null;
    const [year, m] = month.split('-').map(Number);
    return { start:new Date(year,m-1,1), end:new Date(year,m,1) };
  }
  function inMonth(record, range) {
    if (!range) return true;
    const d = new Date(record.created_at);
    return d >= range.start && d < range.end;
  }
  function numericRating(record) {
    const raw = answerAt(record.answers,0);
    const normalized = String(raw ?? '').trim().toLowerCase()
      .replace(/[ًٌٍَُِّْـ]/g,'')
      .replace(/[أإآ]/g,'ا')
      .replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
    if (!normalized) return null;
    const textRatings = [
      [/ممتاز/,5],
      [/جيد\s*جدا|جيدة\s*جدا/,4],
      [/جيد|جيدة/,3],
      [/مقبول|مقبولة/,2],
      [/ضعيف|ضعيفة|سيئ|سيئة/,1]
    ];
    for (const [pattern,score] of textRatings) if (pattern.test(normalized)) return score;
    const match = normalized.match(/(?:^|\D)([1-5](?:\.\d+)?)(?:\D|$)/);
    if (!match) return null;
    const n = Number(match[1]);
    return n >= 1 && n <= 5 ? n : null;
  }
  function updateReports() {
    const start=reviewFrom?.value?new Date(reviewFrom.value+'T00:00:00'):new Date(new Date().getFullYear(),new Date().getMonth(),1);
    const end=reviewTo?.value?new Date(reviewTo.value+'T00:00:00'):new Date();
    const validRange=end>=start;
    end.setDate(end.getDate()+1);
    const monthly=validRange?records.filter(r=>{const date=new Date(r.created_at);return date>=start&&date<end;}):[];
    if(!validRange)setReviewDataStatus('error');
    const approved = monthly.filter(r => r.status === 'approved').length;
    const pending = monthly.filter(r => !r.status || r.status === 'pending').length;
    const ratings = monthly.map(numericRating).filter(n => n !== null);
    const average = ratings.length ? (ratings.reduce((a,b)=>a+b,0)/ratings.length).toFixed(1) : '—';

    const homeStats = $('home')?.querySelectorAll('.stats .stat .num');
    if (homeStats?.[3]) homeStats[3].textContent = String(monthly.length);
    const summary = $('home')?.querySelectorAll('.review-summary .rowline strong');
    if (summary?.[0]) summary[0].textContent = String(pending);
    if (summary?.[1]) summary[1].textContent = String(approved);
    if (summary?.[2]) summary[2].textContent = average;

    const reviewStats = $('reviews')?.querySelectorAll('.stats .stat .num');
    if (reviewStats?.[0]) reviewStats[0].textContent = String(monthly.length);
    if (reviewStats?.[1]) reviewStats[1].textContent = String(approved);
    if (reviewStats?.[2]) reviewStats[2].textContent = String(pending);
    if (reviewStats?.[3]) reviewStats[3].textContent = average;

    const reviewNotice = $('reviews')?.querySelector('.empty');
    if (reviewNotice) reviewNotice.remove();
  }
  // Website analytics: page views are recorded by the public-site tracking script.
  function localDateInput(date) {
    const y=date.getFullYear(),m=String(date.getMonth()+1).padStart(2,'0'),d=String(date.getDate()).padStart(2,'0');
    return y+'-'+m+'-'+d;
  }
  function setVisitorNumbers(uniqueVisitors,sessions,pageViews,avgDuration='—') {
    const stats=$('visitors')?.querySelectorAll('.stats .stat .num');
    if(stats?.[0])stats[0].textContent=uniqueVisitors;
    if(stats?.[1])stats[1].textContent=sessions;
    if(stats?.[2])stats[2].textContent=pageViews;
    if(stats?.[3])stats[3].textContent=avgDuration;
  }
  function renderVisitorsChart(rows,range) {
    const chart=$('visitorsChart'),labels=$('visitorsChartLabels'),note=$('visitorsChartNotice');
    if(!range)return;
    const days=new Date(range.end.getFullYear(),range.end.getMonth(),0).getDate();
    const counts=Array(days).fill(0);
    for(const row of rows){
      const date=new Date(row.created_at);
      if(Number.isNaN(date.getTime()))continue;
      const cairoDay=Number(new Intl.DateTimeFormat('en-US',{timeZone:'Africa/Cairo',day:'numeric'}).format(date));
      if(cairoDay>=1&&cairoDay<=days)counts[cairoDay-1]++;
    }
    const max=Math.max(1,...counts);
    const homeChart=$('homeVisitorsChart'),homeLabels=$('homeVisitorsChartLabels'),homeNotice=$('homeVisitorsChartNotice');
    if(homeChart){homeChart.replaceChildren();homeChart.style.display='flex';homeChart.style.alignItems='flex-end';homeChart.style.height='180px';homeChart.style.gap='3px';counts.forEach((count,index)=>{const bar=document.createElement('div');bar.className='bar';bar.style.flex='1 1 0';bar.style.minWidth='0';bar.style.height=(count?Math.max(5,count/max*100):1)+'%';bar.title=(index+1)+' · '+count+' زيارة';homeChart.appendChild(bar);});}
    if(homeLabels){homeLabels.replaceChildren();for(let day=1;day<=days;day+=5){const label=document.createElement('span');label.textContent=String(day);homeLabels.appendChild(label);}if(days>1&&days%5!==1){const label=document.createElement('span');label.textContent=String(days);homeLabels.appendChild(label);}}
    if(homeNotice)homeNotice.textContent='الرسم يعرض الزيارات الفعلية المسجلة يوميًا.';
    if(chart&&labels){
      chart.replaceChildren();chart.style.display='flex';chart.style.alignItems='flex-end';chart.style.height='180px';chart.style.gap='3px';
      counts.forEach((count,index)=>{
        const bar=document.createElement('div');
        bar.className='bar';bar.style.flex='1 1 0';bar.style.minWidth='0';bar.style.height=(count?Math.max(5,count/max*100):1)+'%';
        bar.title=(index+1)+' · '+count+' مشاهدة';
        chart.appendChild(bar);
      });
      labels.replaceChildren();
      for(let day=1;day<=days;day+=5){const label=document.createElement('span');label.textContent=String(day);labels.appendChild(label);}
      if(days>1&&days%5!==1){const label=document.createElement('span');label.textContent=String(days);labels.appendChild(label);}
      if(note)note.textContent='مشاهدات الصفحات يوميًا خلال '+new Intl.DateTimeFormat('ar-EG',{month:'long',year:'numeric'}).format(range.start)+'.';
    }
  }
  async function loadVisitorAnalytics(start,end) {
    const notice=$('visitorsNotice');
    if(notice)notice.textContent='جارٍ تحميل بيانات الزيارات الفعلية...';
    setVisitorNumbers('—','—','—');
    const rows=[];let offset=0;const pageSize=1000;let truncated=false;
    try{
      while(true){
        let query=supabase.from('website_page_views')
          .select('visitor_id,session_id,page_path,created_at')
          .order('created_at',{ascending:true})
          .range(offset,offset+pageSize-1);
        if(start)query=query.gte('created_at',start.toISOString());
        if(end)query=query.lt('created_at',end.toISOString());
        const {data,error}=await query;
        if(error)throw error;
        const batch=data||[];rows.push(...batch);
        if(batch.length<pageSize)break;
        offset+=pageSize;
        if(offset>=50000){truncated=true;break;}
      }
      const visitors=new Set(rows.map(r=>r.visitor_id).filter(Boolean)).size;
      const sessionMap=new Map();
      rows.forEach(r=>{if(!r.session_id)return;const t=new Date(r.created_at).getTime();if(!Number.isFinite(t))return;const prev=sessionMap.get(r.session_id);if(!prev)sessionMap.set(r.session_id,{first:t,last:t});else{prev.first=Math.min(prev.first,t);prev.last=Math.max(prev.last,t);}});
      const sessions=sessionMap.size;
      const durations=[...sessionMap.values()].map(s=>Math.max(0,(s.last-s.first)/1000)).filter(n=>n>0);
      const avgSeconds=durations.length?Math.round(durations.reduce((a,b)=>a+b,0)/durations.length):null;
      const avgDuration=avgSeconds===null?'—':(avgSeconds>=60?Math.floor(avgSeconds/60)+' د '+(avgSeconds%60)+' ث':avgSeconds+' ث');
      setVisitorNumbers(String(visitors),String(sessions),String(rows.length),avgDuration);
      const homeVisitorStat=$('homeVisitorsTotal');if(homeVisitorStat)homeVisitorStat.textContent=String(visitors);
      const monthRange=currentMonthRange();
      if(monthRange&&start&&end&&start.getTime()===monthRange.start.getTime()&&end.getTime()===monthRange.end.getTime())
        renderVisitorsChart(rows,monthRange);
      else renderVisitorsChart(rows,{start:start||new Date(rows[0]?.created_at||Date.now()),end:end||new Date()});
      if(notice)notice.textContent=(truncated?'تم تحميل أول 50,000 سجل فقط؛ ضيّق الفترة لعرض تقرير كامل. ':'تم تحميل البيانات بنجاح. ')+
        'الزوار الفريدون يُحسبون بمعرّف مجهول، والجلسات بمعرّف جلسة، ومشاهدات الصفحات بعدد السجلات.';
      if(truncated&&$('visitorsChartNotice'))$('visitorsChartNotice').textContent='الرسم مبني على أول 50,000 سجل فقط؛ ضيّق الفترة للحصول على إجمالي كامل.';
    }catch(error){
      console.error('LUX WEAR website analytics:',error);
      setVisitorNumbers('—','—','—');
      if(notice)notice.textContent='تعذر تحميل بيانات الزيارات: '+(error?.message||error?.details||error?.code||'خطأ غير معروف')+'. راجع إعداد جدول website_page_views وصلاحيات القراءة في Supabase.';
      if($('visitorsChart'))$('visitorsChart').replaceChildren();
      if($('visitorsChartLabels'))$('visitorsChartLabels').replaceChildren();
      const visitorErrorText='تعذر تحميل بيانات الزيارات: '+(error?.message||error?.details||error?.code||'خطأ غير معروف')+'. راجع إعداد جدول website_page_views وصلاحيات القراءة في Supabase.';
      if($('visitorsChartNotice'))$('visitorsChartNotice').textContent='لا توجد بيانات متاحة للرسم حتى ينجح الاتصال بجدول الزيارات.';
      if($('homeVisitorsChartNotice'))$('homeVisitorsChartNotice').textContent=visitorErrorText;
    }
  }
  function initVisitorAnalytics() {
    const from=$('visitorFrom'),to=$('visitorTo'),button=$('visitorFilter');
    const range=currentMonthRange();
    if(from&&range)from.value=localDateInput(range.start);
    if(to&&range)to.value=localDateInput(new Date(range.end.getTime()-86400000));
    button?.addEventListener('click',()=>{
      if(!from?.value||!to?.value){if(notice)notice.textContent='حدد تاريخ البداية والنهاية أولاً.';return;}
      const start=new Date(from.value+'T00:00:00');
      const end=new Date(to.value+'T00:00:00');end.setDate(end.getDate()+1);
      if(end<=start){if(notice)notice.textContent='تاريخ النهاية يجب أن يكون مساويًا لتاريخ البداية أو بعده.';return;}
      loadVisitorAnalytics(start,end);
    });
  }

  
  function renderNotifications() {
    const panel = $('notifications');
    if (!panel) return;
    const unreadItems = records.filter(r => (!r.status || r.status === 'pending') && isNotificationUnread(r))
      .sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).slice(0,8);
    const unread = unreadItems.length;
    const count = $('bellCount');
    if (count) { count.textContent = unread > 9 ? '9+' : String(unread); count.style.display = unread ? 'grid' : 'none'; }
    const dot = $('surveyDot');
    if (dot) dot.style.display = unread ? 'inline-block' : 'none';
    const list = $('notificationList');
    if (!list) return;
    const items = unreadItems.length ? unreadItems.map(r =>
      '<div class="notification-item unread" data-review-notification="'+esc(r.id)+'">استبيان جديد من '+esc(r.customer_name || 'عميل')+' · '+esc(new Date(r.created_at).toLocaleDateString('ar-EG'))+'</div>'
    ).join('') : '<div class="notification-item read">لا توجد إشعارات جديدة.</div>';
    list.innerHTML = items;
  }
  function render() {
    if(!table)return;
    const q=(search?.value||'').trim().toLowerCase();
    const start=from?.value?new Date(from.value+'T00:00:00'):null;
    const end=to?.value?new Date(new Date(to.value+'T00:00:00').getTime()+86400000):null;
    const filtered=records.filter(record=>{
      const text=(String(record.customer_name||'')+' '+String(record.phone||'')).toLowerCase();
      const date=new Date(record.created_at);
      const status=record.status||'pending';
      return (!q||text.includes(q))&&(!start||date>=start)&&(!end||date<end)&&
        (surveyStatusFilter==='all'||status===surveyStatusFilter);
    });
    const pending=records.filter(r=>!r.status||r.status==='pending').length;
    const approved=records.filter(r=>r.status==='approved').length;
    const ratings=records.map(numericRating).filter(value=>value!==null);
    const average=ratings.length?(ratings.reduce((sum,value)=>sum+value,0)/ratings.length).toFixed(1):'—';
    setTextIfExists('surveyTotal',records.length.toLocaleString('en-US'));
    setTextIfExists('surveyPending',pending.toLocaleString('en-US'));
    setTextIfExists('surveyApproved',approved.toLocaleString('en-US'));
    setTextIfExists('surveyAverage',average);
    const statusButtons=surveySection.querySelectorAll('[data-survey-status]');
    statusButtons.forEach(button=>button.classList.toggle('active',button.dataset.surveyStatus===surveyStatusFilter));
    const visible=filtered.slice(0,surveyVisibleCount);
    table.innerHTML=visible.length?visible.map(record=>{
      const [day,date,time]=dateParts(record.created_at);
      const status=record.status||'pending';
      const rating=numericRating(record);
      const stars=rating===null?'—':'★'.repeat(Math.max(0,Math.min(5,Math.round(rating))))+'☆'.repeat(5-Math.max(0,Math.min(5,Math.round(rating))));
      return '<button class="survey-person" type="button" data-review-id="'+esc(record.id)+'">'+
        '<span class="survey-person-top"><span class="survey-person-info"><span class="survey-avatar">'+esc(surveyInitials(record.customer_name))+'</span><span class="survey-person-identity"><span class="survey-person-name">'+esc(record.customer_name||'عميل')+'</span><span class="survey-person-phone">'+esc(record.phone||'—')+'</span></span></span>'+
        '<span class="survey-person-meta"><span class="survey-state '+surveyStatusClass(status)+'">'+surveyStatusLabel(status)+'</span><span class="survey-stars">'+stars+'</span></span></span>'+
        '<span class="survey-person-bottom"><span class="survey-date">'+esc(date)+'</span><span class="survey-time">'+esc(time)+'</span></span></button>';
    }).join(''):'<div class="survey-empty">لا توجد استبيانات مطابقة لعملية البحث أو التصفية.</div>';
    const moreWrap=$('surveyMoreWrap'),moreButton=$('surveyMore');
    if(moreWrap)moreWrap.hidden=filtered.length<=5;
    if(moreButton)moreButton.textContent=surveyVisibleCount>5&&visible.length>=filtered.length?'عرض أقل':'عرض المزيد ('+Math.min(5,filtered.length-visible.length)+')';
    table.querySelectorAll('[data-review-id]').forEach(button=>button.addEventListener('click',()=>{
      const record=records.find(item=>String(item.id)===button.dataset.reviewId);
      if(record)renderDetail(record);
    }));
  }
  function setTextIfExists(id,value){const el=$(id);if(el)el.textContent=value;}
  async function loadReviews(silent = false) {
    if (!silent && notice) notice.textContent='جارٍ تحميل التقييمات من قاعدة البيانات...';
    const {data,error}=await supabase.from('customer_reviews')
      .select('id, customer_name, phone, language, answers, status, created_at, reviewed_at, reviewed_by')
      .order('created_at',{ascending:false});
    if (error) {
      setReviewDataStatus('error');
      if (notice && !silent) notice.textContent='تعذر تحميل التقييمات. راجع صلاحيات القراءة وسياسات RLS لجدول customer_reviews.';
      console.error('LUX WEAR customer_reviews:',error);
      return;
    }
    records=data||[];
    setReviewDataStatus('ok');
    if (!silent && notice) notice.textContent='تم تحميل '+records.length+' تقييم من قاعدة البيانات.';
    render(); updateReports(); renderNotifications();
  }

  // Survey export control removed; search, date, and status filters remain active.

  // Notifications are based on real pending survey records, not demo messages.
  $('notifications')?.addEventListener('click',event=>{
    const item=event.target.closest('[data-review-notification]');
    if (!item) return;
    const navButton=document.querySelector('#nav button[data-view="surveys"]');
    navButton?.click();
    const record=records.find(r=>String(r.id)===item.dataset.reviewNotification);
    if (record) renderDetail(record);
    $('notifications')?.classList.remove('open');
  });
  $('markRead')?.addEventListener('click',()=>{
    const pending=records.filter(r=>!r.status||r.status==='pending');
    pending.forEach(record=>seenNotificationIds.add(String(record.id)));
    lastNotificationSeen=new Date().toISOString();
    try {
      localStorage.setItem('luxwear-notifications-seen',lastNotificationSeen);
      localStorage.setItem('luxwear-notifications-seen-ids',JSON.stringify([...seenNotificationIds]));
    } catch (_) {}
    renderNotifications();
  });
  const resetSurveyList=()=>{surveyVisibleCount=5;render();};
  search?.addEventListener('input',resetSurveyList);
  from?.addEventListener('change',resetSurveyList);
  to?.addEventListener('change',resetSurveyList);
  $('surveyMore')?.addEventListener('click',()=>{const q=(search?.value||'').trim().toLowerCase();const start=from?.value?new Date(from.value+'T00:00:00'):null;const end=to?.value?new Date(new Date(to.value+'T00:00:00').getTime()+86400000):null;const total=records.filter(record=>{const text=(String(record.customer_name||'')+' '+String(record.phone||'')).toLowerCase();const date=new Date(record.created_at);const status=record.status||'pending';return (!q||text.includes(q))&&(!start||date>=start)&&(!end||date<end)&&(surveyStatusFilter==='all'||status===surveyStatusFilter);}).length;surveyVisibleCount=surveyVisibleCount>=total?5:surveyVisibleCount+5;render();});
  surveySection?.querySelector('#surveyStatusFilters')?.addEventListener('click',event=>{
    const button=event.target.closest('[data-survey-status]');
    if(!button)return;
    surveyStatusFilter=button.dataset.surveyStatus||'all';
    surveyVisibleCount=5;
    render();
  });
  $('surveyBack')?.addEventListener('click',()=>{detail?.classList.remove('open');if(surveyListPanel){surveyListPanel.hidden=false;surveyListPanel.scrollIntoView({behavior:'smooth',block:'start'});}});surveySection?.addEventListener('luxwear:section-exit',()=>{detail?.classList.remove('open');if(surveyListPanel)surveyListPanel.hidden=false;selected=null;});
  $('surveyDetailActions')?.addEventListener('click',event=>{
    const button=event.target.closest('[data-survey-action]');
    if(!button||!selected)return;
    updateSurveyStatus(selected,button.dataset.surveyAction,button);
  });
  loadReviews();
  // Refresh the survey table immediately when a new review reaches Supabase.
  const reviewsLiveChannel = supabase.channel('luxwear-customer-reviews-live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'customer_reviews' }, () => loadReviews(true))
    .subscribe();
  // Fallback refresh in case a realtime connection is temporarily unavailable.
  setInterval(() => { if (!document.hidden) loadReviews(true); }, 15000);
  initVisitorAnalytics();
  // Website performance report: Arabic page, service, platform and traffic-source groups.
  function initEngagementReport() {
    const from=$('engagementFrom'),to=$('engagementTo');
    const apply=$('engagementApply'),refresh=$('engagementRefresh');
    const notice=$('engagementNotice');
    const range=currentMonthRange();
    if(from&&range)from.value=localDateInput(range.start);
    if(to&&range)to.value=localDateInput(new Date(range.end.getTime()-86400000));
    const fmt=n=>Number(n||0).toLocaleString('en-US');
    const safe=value=>esc(value);
    const pageNames={
      '/':'الصفحة الرئيسية','/index.html':'الصفحة الرئيسية','index.html':'الصفحة الرئيسية',
      '/business-hours.html':'مواعيد العمل','business-hours.html':'مواعيد العمل',
      '/care-guide.html':'دليل العناية بالقطعة','care-guide.html':'دليل العناية بالقطعة',
      '/customer-review.html':'تقييم تجربتك','customer-review.html':'تقييم تجربتك',
      '/policy.html':'سياسة الاستبدال والاسترجاع والضمان','policy.html':'سياسة الاستبدال والاسترجاع والضمان',
      '/privacy.html':'سياسة الخصوصية','privacy.html':'سياسة الخصوصية',
      '/terms.html':'شروط الاستخدام','terms.html':'شروط الاستخدام'
    };
    function pageLabel(path){
      let value=String(path||'').trim();
      try{value=decodeURIComponent(value);}catch(_){}
      value=value.split('?')[0].split('#')[0].replace(/\\/g,'/');
      const base=value.split('/').filter(Boolean).pop()||'/';
      if(pageNames[value]||pageNames['/'+base]||pageNames[base])return pageNames[value]||pageNames['/'+base]||pageNames[base];
      if(base==='/'||!base||base.toLowerCase()==='index.html'||base.toLowerCase()==='lux-wear-')return 'الصفحة الرئيسية';
      const slug=base.replace(/\\.[a-z0-9]+$/i,'').replace(/[-_]+/g,' ').replace(/\\s+/g,' ').trim();
      return slug?slug.replace(/\\b[a-z]/g,ch=>ch.toUpperCase()):'صفحة أخرى';
    }
    function cleanHost(host){return String(host||'').trim().toLowerCase().replace(/^www\\./,'');}
    function sourceLabel(host){
      const value=cleanHost(host);
      if(!value)return 'دخول مباشر / مصدر غير متاح';
      if(/facebook|fb\\.com|fb\\.me/.test(value))return 'فيسبوك';
      if(/instagram/.test(value))return 'إنستجرام';
      if(/tiktok/.test(value))return 'تيك توك';
      if(/whatsapp|wa\\.me/.test(value))return 'واتساب';
      if(/google\\.(com|[a-z.]+)$|googleadservices|doubleclick/.test(value))return 'جوجل';
      if(/youtube|youtu\\.be/.test(value))return 'يوتيوب';
      if(/telegram|t\\.me/.test(value))return 'تيليجرام';
      if(/bing/.test(value))return 'بينج';
      if(/yahoo/.test(value))return 'ياهو';
      if(/duckduckgo/.test(value))return 'داك داك جو';
      if(/yandex/.test(value))return 'ياندكس';
      if(/snapchat/.test(value))return 'سناب شات';
      if(/pinterest/.test(value))return 'بينتريست';
      if(/linkedin/.test(value))return 'لينكد إن';
      if(/x\\.com|twitter/.test(value))return 'إكس';
      if(/threads/.test(value))return 'ثريدز';
      if(/reddit/.test(value))return 'ريديت';
      if(/twitch/.test(value))return 'تويتش';
      if(/vimeo/.test(value))return 'فيميو';
      if(/outlook|hotmail|mail\\.google|yahoo.*mail/.test(value))return 'البريد الإلكتروني';
      if(/discord/.test(value))return 'ديسكورد';
      if(/line\\.me|line-app/.test(value))return 'لاين';
      if(/signal\\.org/.test(value))return 'سيجنال';
      return value;
    }
    const serviceItems=[
      {key:'policy',label:'سياسة الاستبدال والاسترجاع والضمان'},
      {key:'care',label:'تعليمات الغسيل والعناية'},
      {key:'map',label:'موقعنا على الخريطة'},
      {key:'review',label:'تقييمك يهمنا'},
      {key:'hours',label:'مواعيد العمل'},
      {key:'terms',label:'شروط الاستخدام'},
      {key:'privacy',label:'سياسة الخصوصية'}
    ];
    const platformItems=[
      {key:'messenger',label:'ماسنجر'},
      {key:'whatsapp',label:'واتساب – تواصل معنا'},
      {key:'facebook',label:'صفحة فيسبوك'},
      {key:'whatsappChannel',label:'قناة واتساب'},
      {key:'instagram',label:'إنستجرام'},
      {key:'tiktok',label:'تيك توك'}
    ];
    function serviceKey(event){
      const label=String(event.element_label||'').toLowerCase(),host=cleanHost(event.destination_host);
      if(/maps\\.app\\.goo\\.gl|google\\..*maps/.test(host)||/الخريطة|موقعنا|map/.test(label))return 'map';
      if(/سياسة الاستبدال|الاسترجاع|الضمان|policy/.test(label))return 'policy';
      if(/تعليمات الغسيل|الغسيل والعناية|العناية بالقطعة|care guide|washing/.test(label))return 'care';
      if(/تقييمك يهمنا|تقييم تجربتك|customer review|review/.test(label))return 'review';
      if(/مواعيد العمل|working hours|business hours/.test(label))return 'hours';
      if(/شروط الاستخدام|الشروط والأحكام|terms/.test(label))return 'terms';
      if(/سياسة الخصوصية|privacy/.test(label))return 'privacy';
      return null;
    }
    function platformKey(event){
      const label=String(event.element_label||'').toLowerCase(),host=cleanHost(event.destination_host);
      if(/m\\.me|messenger/.test(host)||/ماسنجر|messenger/.test(label))return 'messenger';
      if(/instagram/.test(host)||/إنستجرام|انستجرام|instagram/.test(label))return 'instagram';
      if(/tiktok/.test(host)||/تيك توك|tiktok/.test(label))return 'tiktok';
      if(/facebook|fb\\.me/.test(host)||/فيسبوك|facebook/.test(label))return 'facebook';
      if(/whatsapp|wa\\.me/.test(host)||/واتساب|whatsapp|العروض والتحديثات/.test(label))
        return /قناة|channel|العروض والتحديثات/.test(label)?'whatsappChannel':'whatsapp';
      return null;
    }
    async function readAll(table,columns,start,end){
      const all=[];let offset=0;const size=1000;
      while(true){
        let q=supabase.from(table).select(columns).order('created_at',{ascending:false}).range(offset,offset+size-1);
        if(start)q=q.gte('created_at',start.toISOString());
        if(end)q=q.lt('created_at',end.toISOString());
        const {data,error}=await q;if(error)throw error;
        const batch=data||[];all.push(...batch);
        if(batch.length<size)break;
        offset+=size;if(offset>=50000)break;
      }
      return all;
    }
    function renderLines(rows,empty){
      return rows.length?rows.map((row,index)=>'<div class="engagement-line"><span><i class="engagement-rank">'+(index+1)+'</i>'+safe(row.label)+'</span><b>'+fmt(row.count)+(row.unit||'')+'</b></div>').join(''):'<div class="engagement-notice">'+empty+'</div>';
    }
    async function load(){
      if(notice)notice.textContent='جارٍ تحميل التقرير...';
      ['engagementVisitors','engagementSessions','engagementViews','engagementClicks'].forEach(id=>{const el=$(id);if(el)el.textContent='—';});
      const a=from?.value?new Date(from.value+'T00:00:00'):null;
      let b=to?.value?new Date(to.value+'T00:00:00'):null;if(b)b.setDate(b.getDate()+1);
      if(a&&b&&b<=a){if(notice)notice.textContent='تاريخ النهاية يجب أن يكون مساويًا لتاريخ البداية أو بعده.';return;}
      try{
        const [views,events]=await Promise.all([
          readAll('website_page_views','visitor_id,session_id,page_path,referrer_host,created_at',a,b),
          readAll('website_events','visitor_id,session_id,page_path,event_type,element_type,element_label,destination_host,created_at',a,b)
        ]);
        const visitors=new Set(views.map(x=>x.visitor_id).filter(Boolean)).size;
        const sessions=new Set(views.map(x=>x.session_id).filter(Boolean)).size;
        $('engagementVisitors').textContent=fmt(visitors);
        $('engagementSessions').textContent=fmt(sessions);
        $('engagementViews').textContent=fmt(views.length);
        $('engagementClicks').textContent=fmt(events.length);

        const daily=new Map();
        views.forEach(row=>{const d=new Date(row.created_at);if(!Number.isNaN(d.getTime())){const key=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');daily.set(key,(daily.get(key)||0)+1);}});
        let days=[...daily.entries()].sort((x,y)=>x[0].localeCompare(y[0]));
        if(days.length>12){const stride=Math.ceil(days.length/12);days=days.filter((_,i)=>i%stride===0||i===days.length-1);}
        const maxDaily=Math.max(1,...days.map(x=>x[1]));
        $('engagementTrafficChart').innerHTML=days.length?days.map(([day,count])=>'<div class="engagement-bar-wrap" title="'+day+': '+fmt(count)+'"><div class="engagement-bar" style="height:'+Math.max(3,Math.round(count/maxDaily*100))+'%"></div><span class="engagement-bar-label">'+Number(day.slice(-2))+'</span></div>').join(''):'<div class="engagement-notice">لا توجد زيارات مسجلة خلال الفترة.</div>';

        const sourceMap=new Map();
        views.forEach(row=>{const label=sourceLabel(row.referrer_host);sourceMap.set(label,(sourceMap.get(label)||0)+1);});
        const sources=[...sourceMap.entries()].sort((x,y)=>y[1]-x[1]);
        const sourceColors=['#a77b66','#c49c7f','#d5b89e','#dfd3c7','#b69b89'];
        $('engagementSources').innerHTML=sources.length?sources.map(([label,count],i)=>{
          const pct=views.length?Math.round(count/views.length*100):0;
          return '<div class="engagement-source"><div class="engagement-source-top"><span class="engagement-dot" style="background:'+sourceColors[i%sourceColors.length]+'"></span><span class="engagement-source-name">'+safe(label)+'</span><b class="engagement-source-value">'+pct+'%</b></div><div class="engagement-track"><div class="engagement-fill" style="width:'+pct+'%"></div></div></div>';
        }).join(''):'<div class="engagement-notice">لا توجد مصادر زيارات مسجلة.</div>';

        const pageCounts=new Map();
        views.forEach(row=>{const label=pageLabel(row.page_path);pageCounts.set(label,(pageCounts.get(label)||0)+1);});
        const pages=[...pageCounts.entries()].map(([label,count])=>({label,count})).sort((x,y)=>y.count-x.count).slice(0,5);
        $('engagementPages').innerHTML=renderLines(pages,'لا توجد صفحات مسجلة.');

        const clickCounts=new Map();
        events.forEach(event=>{
          const label=String(event.element_label||'').trim();
          const service=serviceKey(event),platform=platformKey(event);
          let name=label;
          if(service)name=serviceItems.find(x=>x.key===service)?.label||name;
          else if(platform)name=platformItems.find(x=>x.key===platform)?.label||name;
          if(!name)name=String(event.element_type||'تفاعل غير مسمى');
          clickCounts.set(name,(clickCounts.get(name)||0)+1);
        });
        const clicks=[...clickCounts.entries()].map(([label,count])=>({label,count})).sort((x,y)=>y.count-x.count).slice(0,5);
        $('engagementServices').innerHTML=renderLines(clicks,'لا توجد نقرات مسجلة.');
        if(notice)notice.textContent='تم تحديث التقرير بنجاح.'+(views.length>=50000||events.length>=50000?' تم الوصول إلى حد 50,000 سجل؛ حدّد فترة أضيق.':'');
      }catch(error){
        console.error('LUX WEAR engagement report:',error);
        if(notice)notice.textContent='تعذر تحميل التقرير: '+(error?.message||error?.details||error?.code||'خطأ غير معروف')+'.';
        ['engagementPages','engagementSources','engagementServices','engagementTrafficChart'].forEach(id=>{const el=$(id);if(el)el.innerHTML='<div class="engagement-notice">تعذر تحميل البيانات.</div>';});
      }
    }
    apply?.addEventListener('click',load);refresh?.addEventListener('click',load);
    document.querySelector('#nav button[data-view="engagement"]')?.addEventListener('click',load);
    load();
  }
  initEngagementReport();
  const initialVisitorRange=currentMonthRange();
  if(initialVisitorRange)loadVisitorAnalytics(initialVisitorRange.start,initialVisitorRange.end);
supabase.auth.onAuthStateChange((event,nextSession)=>{
    if(event==='SIGNED_OUT'||!nextSession) location.replace('admin-login.html');
  });

  // Automatic followers report module (isolated from frozen analytics).
  const followersView=$('followers');
  if(followersView){
    const platforms=['facebook','instagram','tiktok','whatsapp'];
    const labels={facebook:'Facebook',instagram:'Instagram',tiktok:'TikTok',whatsapp:'WhatsApp'};
    let autoRows=[];
    let followersOlderHtmlRows=[];
    let followersHistoryRenderToken=0;
    const notice=$('followersNotice');
    const fmt=n=>Number(n||0).toLocaleString('en-US');
    const datefmt=v=>new Date(v).toLocaleString('ar-EG',{dateStyle:'medium',timeStyle:'short'});
    const platformKey=r=>String(r?.platform||'').trim().toLowerCase();
    function periodRows(){
      const a=$('followersFrom')?.value,b=$('followersTo')?.value;
      return autoRows.filter(r=>(!a||new Date(r.captured_at)>=new Date(a+'T00:00:00'))&&(!b||new Date(r.captured_at)<new Date(b+'T23:59:59.999')));
    }
    function renderAutoFollowers(){
      const rows=periodRows().sort((a,b)=>new Date(a.captured_at)-new Date(b.captured_at));
      const latestBy={};
      for(const p of platforms){
        const all=autoRows.filter(r=>platformKey(r)===p).sort((a,b)=>new Date(b.captured_at)-new Date(a.captured_at));
        latestBy[p]=all[0]||null;const period=rows.filter(r=>platformKey(r)===p);
        const d=period.reduce((sum,r)=>sum+(Number(r.delta)||0),0);
        const valueEl=$('f'+p.charAt(0).toUpperCase()+p.slice(1)),deltaEl=$('f'+p.charAt(0).toUpperCase()+p.slice(1)+'Delta');
        if(valueEl)valueEl.textContent=all[0]?fmt(all[0].follower_count):'—';
        if(deltaEl)deltaEl.textContent=all[0]?(d===0?'لا تغيّر مسجل خلال الفترة':(d>0?'+':'−')+fmt(Math.abs(d))+' خلال الفترة · آخر رصد '+datefmt(all[0].captured_at)):'لم يتم الربط/الرصد بعد';
      }
      const available=platforms.map(p=>latestBy[p]).filter(Boolean);
      $('followersTotal').textContent=available.length?fmt(available.reduce((sum,r)=>sum+Number(r.follower_count||0),0)):'—';
      
      const homeRange=currentMonthRange();
      const homeNow=new Date();
      const homeEnd=homeRange?new Date(Math.min(homeRange.end.getTime(),homeNow.getTime())):homeNow;
      const homeRows=autoRows.filter(r=>{
        const capturedAt=new Date(r.captured_at);
        return !Number.isNaN(capturedAt.getTime())&&(!homeRange||capturedAt>=homeRange.start)&&capturedAt<=homeEnd;
      });
      let homeLost=0;
      for(const r of homeRows){
        const delta=Number(r.delta)||0;
        if(delta<0)homeLost+=Math.abs(delta);
      }
      for(const p of platforms){
        const homePlatform=$('homeFollower'+p.charAt(0).toUpperCase()+p.slice(1));
        if(homePlatform)homePlatform.textContent=latestBy[p]?fmt(latestBy[p].follower_count):'—';
      }
      const homeNetEl=$('homeFollowersNet'),homeLostEl=$('homeFollowersLost');
      const homeAvailable=platforms.map(p=>latestBy[p]).filter(Boolean);
      const homeTotal=homeAvailable.reduce((sum,r)=>sum+Number(r.follower_count||0),0);
      if(homeNetEl)homeNetEl.textContent=homeAvailable.length?fmt(homeTotal):'—';
      if(homeLostEl)homeLostEl.textContent=fmt(homeLost);
      const homeFollowerNotice=$('homeFollowersNotice');
      const missingPlatforms=platforms.filter(p=>!latestBy[p]).map(p=>labels[p]);
      if(homeFollowerNotice)homeFollowerNotice.textContent=homeAvailable.length
        ?'الإجمالي هو مجموع آخر عدد متابعين مسجل لكل منصة.'+(missingPlatforms.length?' · لا توجد قراءة متاحة لـ '+missingPlatforms.join(' و ')+'.':'')
        :'لا توجد قراءات متابعة مسجلة حتى الآن.';
      const tbody=$('followersHistory'),moreBody=$('followersHistoryMore');
      const filteredHistory=rows.slice().sort((a,b)=>new Date(b.captured_at)-new Date(a.captured_at));
      const latestInPeriod={};
      for(const r of filteredHistory){const p=platformKey(r);if(platforms.includes(p)&&!latestInPeriod[p])latestInPeriod[p]=r;}
      const latestIds=new Set(Object.values(latestInPeriod).map(r=>String(r.id)));
      const latestRows=platforms.map(p=>latestInPeriod[p]).filter(Boolean);
      const platformCell=p=>'<span class="fh-platform"><i class="fh-dot '+esc(p)+'"></i>'+esc(labels[p]||p)+'</span>';
      const deltaCell=value=>value===null||value===undefined?'<span class="fh-delta flat">أول رصد</span>':value>0?'<span class="fh-delta up">+'+fmt(value)+'</span>':value<0?'<span class="fh-delta down">−'+fmt(Math.abs(value))+'</span>':'<span class="fh-delta flat">0</span>';
      const statusCell=p=>{
        const status=platformStatus[p]||{kind:'warn',label:'بانتظار القراءة'};
        return '<span class="fh-status '+status.kind+'">'+esc(status.label)+'</span>';
      };
      const refreshCell=()=>'<button class="follower-refresh-icon" type="button" data-followers-refresh aria-label="تحديث السجل" title="تحديث السجل"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 2v6h-6"/><path d="M21 13a9 9 0 1 1-2.64-6.36L21 8"/></svg></button>';
      const actionsCell=()=>'<div class="fh-actions-cell">'+refreshCell()+'<span class="fh-actions-divider" aria-hidden="true"></span><span id="followersHistoryToggleHost"></span></div>';
      const rowHtml=(r,action=false)=>'<tr><td>'+esc(datefmt(r.captured_at))+'</td><td>'+platformCell(platformKey(r))+'</td><td><span class="fh-count">'+fmt(r.follower_count)+'</span></td><td>'+deltaCell(r.delta)+'</td><td>'+statusCell(platformKey(r))+'</td><td>'+(action?actionsCell():'—')+'</td></tr>';
      if(tbody){
        const historyToggle=$('followersHistoryToggle');
        const summary=latestRows.map((r,index)=>rowHtml(r,index===0));
        if(!summary.length)summary.push('<tr><td colspan="6">لا توجد قراءات في الفترة المحددة.</td></tr>');
        tbody.innerHTML=summary.join('');
        const toggleHost=$('followersHistoryToggleHost');
        if(historyToggle&&toggleHost)toggleHost.appendChild(historyToggle);
      }
      if(moreBody){
        const older=filteredHistory.filter(r=>!latestIds.has(String(r.id)));
        followersOlderHtmlRows=older.map(r=>rowHtml(r,false));
        followersHistoryRenderToken++;
        moreBody.innerHTML='';
        moreBody.hidden=true;
        const toggle=$('followersHistoryToggle'),count=$('followersHistoryCount');
        if(toggle){
          toggle.hidden=older.length===0;
          toggle.innerHTML='عرض المزيد <span class="fh-chevron" aria-hidden="true"></span>';
          toggle.setAttribute('aria-expanded','false');
        }
        if(count)count.textContent=older.length?'آخر تحديث لكل منصة في الفترة المحددة · '+older.length.toLocaleString('ar-EG')+' تحديث أقدم':'آخر تحديث لكل منصة في الفترة المحددة'; 
      }
      loadUnfollowsReport();
    }
    const followersFromInput=$('followersFrom'),followersToInput=$('followersTo');
    const localDateValue=date=>date.getFullYear()+'-'+String(date.getMonth()+1).padStart(2,'0')+'-'+String(date.getDate()).padStart(2,'0');
    function setFollowersMonthToDate(){
      const today=new Date(),first=new Date(today.getFullYear(),today.getMonth(),1);
      if(followersFromInput)followersFromInput.value=localDateValue(first);
      if(followersToInput)followersToInput.value=localDateValue(today);
    }
    setFollowersMonthToDate();
    document.querySelector('#nav button[data-view="followers"]')?.addEventListener('click',setFollowersMonthToDate);
    let autoFollowersLoading=false;
    let platformStatus={};
    const unfollowsLabels={facebook:'Facebook',instagram:'Instagram',tiktok:'TikTok',whatsapp:'WhatsApp'};
    const unfollowsFmt=n=>Number(n||0).toLocaleString('en-US');
    const unfollowsDate=v=>new Date(v).toLocaleDateString('ar-EG',{dateStyle:'medium'});
    const unfollowsTime=v=>new Date(v).toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'});
    function setUnfollowsDataStatus(state){
      const el=$('unfollowsDataStatus');
      if(!el)return;
      const config=state==='ok'?{icon:'✓',label:'البيانات تعمل بشكل سليم',className:'is-ok'}:
        state==='error'?{icon:'×',label:'البيانات لا تعمل بشكل صحيح',className:'is-error'}:
        {icon:'…',label:'جارٍ فحص البيانات',className:'is-loading'};
      el.className='unfollows-data-status '+config.className;
      el.innerHTML='<i class="status-icon" aria-hidden="true">'+config.icon+'</i><span>'+config.label+'</span>';
    }
    function setUnfollowsMonthToDate(){
      const today=new Date(),first=new Date(today.getFullYear(),today.getMonth(),1);
      const fmtDate=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
      const from=$('unfollowsFrom'),to=$('unfollowsTo');
      if(from&&!from.value)from.value=fmtDate(first);
      if(to&&!to.value)to.value=fmtDate(today);
    }
    let unfollowsLoadToken=0;
    async function loadUnfollowsReport(){
      const loadToken=++unfollowsLoadToken;
      const from=$('unfollowsFrom')?.value,to=$('unfollowsTo')?.value,selected=$('unfollowsPlatform')?.value||'all';
      setUnfollowsDataStatus('loading');
      const note=$('unfollowsNotice'),tbody=$('unfollowsHistory');
      const currentCounts={};
      if(from&&to&&new Date(to+'T00:00:00')<new Date(from+'T00:00:00')){
        if(note)note.textContent='تاريخ النهاية يجب أن يكون مساويًا لتاريخ البداية أو بعده.';
        if(loadToken===unfollowsLoadToken)setUnfollowsDataStatus('error');
        return;
      }
      if(note)note.textContent='جارٍ تحميل جميع الانخفاضات المرصودة في الفترة المحددة...';
      if(tbody)tbody.innerHTML='<tr><td colspan="7">جارٍ تحميل السجل الكامل...</td></tr>';
      try{
        const queryStart=from?new Date(from+'T00:00:00'):null;
        const queryEnd=to?new Date(to+'T00:00:00'):null;
        if(queryEnd)queryEnd.setDate(queryEnd.getDate()+1);
        let rows=[],offset=0;
        const pageSize=1000;
        while(true){
          let query=supabase.from('followers_auto_snapshots')
            .select('id,platform,follower_count,delta,captured_at')
            .lt('delta',0)
            .order('captured_at',{ascending:false})
            .range(offset,offset+pageSize-1);
          if(queryStart)query=query.gte('captured_at',queryStart.toISOString());
          if(queryEnd)query=query.lt('captured_at',queryEnd.toISOString());
          if(selected!=='all')query=query.eq('platform',selected);
          const {data,error}=await query;
          if(error)throw error;
          const batch=data||[];
          rows.push(...batch);
          if(batch.length<pageSize)break;
          offset+=pageSize;
        }
        const totals={facebook:0,instagram:0,tiktok:0,whatsapp:0};
        rows.forEach(r=>{
          const p=platformKey(r);
          if(Object.prototype.hasOwnProperty.call(totals,p))totals[p]+=Math.abs(Number(r.delta)||0);
        });
        const total=Object.values(totals).reduce((sum,n)=>sum+n,0);
        await Promise.all(platforms.map(async p=>{
          const {data,error}=await supabase.from('followers_auto_snapshots')
            .select('follower_count,captured_at').eq('platform',p)
            .order('captured_at',{ascending:false}).limit(1);
          if(error)throw error;
          currentCounts[p]=data?.[0]?.follower_count??null;
        }));
        const totalEl=$('unfollowsTotal'),topEl=$('unfollowsTopPlatform'),topCount=$('unfollowsTopCount');
        if(totalEl)totalEl.textContent=unfollowsFmt(total);
        const ranked=Object.entries(totals).sort((a,b)=>b[1]-a[1]);
        const top=ranked[0];
        if(topEl)topEl.textContent=top&&top[1]>0?unfollowsLabels[top[0]]:'—';
        if(topCount)topCount.textContent=top&&top[1]>0?unfollowsFmt(top[1])+' انخفاض مرصود':'لا توجد انخفاضات في الفترة';
        for(const p of platforms){
          const el=$('unfollows'+p.charAt(0).toUpperCase()+p.slice(1));
          if(el)el.textContent=unfollowsFmt(totals[p]);
        }
        if(tbody){
          const summaryRows=platforms.map((p,index)=>{
            const latest=rows.find(r=>platformKey(r)===p)||null;
            const actionCell=index===0
              ?'<td><div class="fh-actions-cell"><button class="follower-refresh-icon" type="button" data-unfollows-refresh aria-label="تحديث السجل" title="تحديث السجل"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 2v6h-6"/><path d="M21 13a9 9 0 1 1-2.64-6.36L21 8"/></svg></button><span class="fh-actions-divider" aria-hidden="true"></span><button class="btn follower-more-btn" id="unfollowsHistoryToggle" type="button" aria-expanded="false">عرض المزيد <span class="fh-chevron" aria-hidden="true"></span></button></div></td>'
              :'<td class="unfollows-empty-action">-</td>';
            return '<tr class="unfollows-platform-summary"><td>'+(latest?esc(unfollowsDate(latest.captured_at)):'—')+'</td><td>'+(latest?esc(unfollowsTime(latest.captured_at)):'—')+'</td><td>'+esc(unfollowsLabels[p]||p)+'</td><td><span class="fh-delta down">'+unfollowsFmt(totals[p])+'</span></td><td><span class="fh-count">'+(latest?unfollowsFmt(latest.follower_count):'—')+'</span></td><td><strong class="unfollows-current-count">'+(currentCounts[p]===null?'—':unfollowsFmt(currentCounts[p]))+'</strong></td>'+actionCell+'</tr>';
          });
          const olderRows=rows.map(r=>{
            const p=platformKey(r);
            return '<tr class="unfollows-older-row" hidden><td>'+esc(unfollowsDate(r.captured_at))+'</td><td>'+esc(unfollowsTime(r.captured_at))+'</td><td>'+esc(unfollowsLabels[p]||p)+'</td><td><span class="fh-delta down">−'+unfollowsFmt(Math.abs(Number(r.delta)))+'</span></td><td><span class="fh-count">'+unfollowsFmt(r.follower_count)+'</span></td><td><strong class="unfollows-current-count">'+(currentCounts[p]===null?'—':unfollowsFmt(currentCounts[p]))+'</strong></td><td>—</td></tr>';
          });
          tbody.innerHTML=summaryRows.join('')+(olderRows.length?olderRows.join(''):'<tr class="unfollows-older-row" hidden><td colspan="7">لا توجد عمليات إلغاء متابعة مسجلة في الفترة المحددة.</td></tr>');
          const historyToggle=$('unfollowsHistoryToggle');
          if(historyToggle){historyToggle.hidden=false;historyToggle.style.setProperty('display','inline-flex','important');historyToggle.disabled=olderRows.length===0;historyToggle.setAttribute('aria-label',olderRows.length?'عرض المزيد من سجل إلغاء المتابعة':'لا توجد سجلات إضافية');historyToggle.setAttribute('aria-expanded','false');}
        }
        if(loadToken===unfollowsLoadToken)setUnfollowsDataStatus('ok');
        if(note){note.textContent='';note.hidden=true;}
      }catch(error){
        if(loadToken===unfollowsLoadToken)setUnfollowsDataStatus('error');
        console.error('LUX WEAR unfollows report:',error);
        if(loadToken===unfollowsLoadToken&&tbody)tbody.innerHTML='<tr><td colspan="7">تعذر تحميل سجل الانخفاضات.</td></tr>';
        if(note){note.textContent='تعذر تحميل التقرير الكامل: '+(error?.message||'خطأ غير معروف')+'. لم يتم عرض إجمالي جزئي على أنه إجمالي كامل.';note.hidden=false;}
      }
    }
    setUnfollowsMonthToDate();
    document.querySelector('#nav button[data-view="unfollows"]')?.addEventListener('click',()=>{setUnfollowsMonthToDate();loadUnfollowsReport();});
    $('unfollowsApply')?.addEventListener('click',()=>{
      const a=$('unfollowsFrom')?.value,b=$('unfollowsTo')?.value;
      if(a&&b&&new Date(b+'T00:00:00')<new Date(a+'T00:00:00')){const n=$('unfollowsNotice');if(n)n.textContent='تاريخ النهاية يجب أن يكون بعد تاريخ البداية.';return;}
      loadUnfollowsReport();
    });
    $('unfollowsPlatform')?.addEventListener('change',loadUnfollowsReport);
    loadUnfollowsReport();
    $('unfollowsRefresh')?.addEventListener('click',()=>{loadAutoFollowers();loadFollowersNet();loadUnfollowsReport();});
    $('unfollowsHistory')?.addEventListener('click',event=>{
      if(event.target.closest('[data-unfollows-refresh]')){loadUnfollowsReport();return;}
      const button=event.target.closest('#unfollowsHistoryToggle');
      if(!button)return;
      const body=$('unfollowsHistory'),older=body?.querySelectorAll('.unfollows-older-row');
      const opening=button.getAttribute('aria-expanded')!=='true';
      older?.forEach(row=>{row.hidden=!opening;});
      button.setAttribute('aria-expanded',String(opening));
      button.innerHTML=opening?'عرض أقل <span class="fh-chevron" aria-hidden="true"></span>':'عرض المزيد <span class="fh-chevron" aria-hidden="true"></span>';
    });
    let followersNetLoadToken=0;
    async function loadFollowersNet(){
      const token=++followersNetLoadToken;
      const from=$('followersFrom')?.value,to=$('followersTo')?.value;
      const netEl=$('followersNet'),addedEl=$('followersAdded'),lostEl=$('followersLost');
      if(!netEl)return;
      if(from&&to&&new Date(to+'T00:00:00')<new Date(from+'T00:00:00')){
        if(addedEl)addedEl.textContent='—';
        if(lostEl)lostEl.textContent='—';
        netEl.textContent='—';
        return;
      }
      if(addedEl)addedEl.textContent='…';
      if(lostEl)lostEl.textContent='…';
      netEl.textContent='…';
      try{
        const start=from?new Date(from+'T00:00:00'):null;
        const end=to?new Date(to+'T00:00:00'):null;
        if(end)end.setDate(end.getDate()+1);
        const {data,error}=await supabase.rpc('luxwear_followers_period_summary',{
          p_from:start?start.toISOString():null,
          p_to:end?end.toISOString():null
        });
        if(error)throw error;
        const summary=Array.isArray(data)?data[0]:data;
        if(!summary)throw new Error('لم تُرجع قاعدة البيانات ملخص الفترة.');
        if(token===followersNetLoadToken){
          const added=Number(summary.new_follows)||0;
          const lost=Number(summary.unfollows)||0;
          const total=Number(summary.net_change)||0;
          const sign=total>0?'+':total<0?'−':'';
          if(addedEl)addedEl.textContent='+'+fmt(added);
          if(lostEl)lostEl.textContent=fmt(lost);
          netEl.textContent=sign+fmt(Math.abs(total));
        }
      }catch(error){
        console.error('LUX WEAR followers period summary:',error);
        if(token===followersNetLoadToken){
          if(addedEl)addedEl.textContent='—';
          if(lostEl)lostEl.textContent='—';
          netEl.textContent='—';
        }
      }
    }
    async function loadAutoFollowers(){
      if(autoFollowersLoading)return;
      autoFollowersLoading=true;
      const refreshButton=document.querySelector('[data-followers-refresh]');
      if(refreshButton){refreshButton.disabled=true;refreshButton.classList.add('is-loading');}
      try{
        const columns='id,platform,follower_count,delta,captured_at';
        const historyPromise=Promise.all(Array.from({length:5},(_,page)=>
          supabase.from('followers_auto_snapshots').select(columns)
            .order('captured_at',{ascending:false}).range(page*1000,page*1000+999)
        ));
        const latestResults=await Promise.all(platforms.map(async p=>{
          try{
            const result=await supabase.from('followers_auto_snapshots').select(columns).eq('platform',p)
              .order('captured_at',{ascending:false}).limit(1);
            if(result.error)throw result.error;
            const latest=result.data?.[0]||null;
            const age=latest?Date.now()-new Date(latest.captured_at).getTime():Infinity;
            platformStatus[p]=!latest?{kind:'warn',label:'لا توجد قراءة'}:
              age>5*60*1000?{kind:'warn',label:'التحديث متأخر'}:
              {kind:'ok',label:'يعمل بشكل طبيعي'};
            return {platform:p,latest,error:null};
          }catch(error){
            platformStatus[p]={kind:'error',label:'مشكلة في الاتصال'};
            return {platform:p,latest:null,error};
          }
        }));
        const latestRows=latestResults.map(result=>result.latest).filter(Boolean);
        autoRows=latestRows;
        renderAutoFollowers();
        let rows=[];let historyError=null;
        try{
          const pages=await historyPromise;
          for(const page of pages){if(page.error)throw page.error;rows.push(...(page.data||[]));}
        }catch(error){historyError=error;}
        const byId=new Map(rows.map(r=>[String(r.id),r]));
        for(const result of latestResults){if(result.latest)byId.set(String(result.latest.id),result.latest);}
        autoRows=[...byId.values()];
        if(historyError)for(const p of platforms)if(platformStatus[p]?.kind!=='error')platformStatus[p]={kind:'warn',label:'تعذر تحميل السجل'};
        renderAutoFollowers();
        if(notice)notice.hidden=true;
        if(historyError)console.warn('Follower history could not be loaded; latest platform status is shown separately.');
      }catch(error){
        console.error('automatic follower snapshots',error);
        for(const p of platforms)platformStatus[p]={kind:'error',label:'تعذر تحميل البيانات'};
        renderAutoFollowers();
        if(notice)notice.hidden=true;
      }finally{
        autoFollowersLoading=false;
        const currentButton=document.querySelector('[data-followers-refresh]');
        if(currentButton){currentButton.disabled=false;currentButton.classList.remove('is-loading');}
      }
    }
    $('followersHistoryToggle')?.addEventListener('click',()=>{
      const body=$('followersHistoryMore'),button=$('followersHistoryToggle');
      if(!body||!button)return;
      const expanded=body.hidden;
      if(!expanded){
        followersHistoryRenderToken++;
        body.hidden=true;
        button.setAttribute('aria-expanded','false');
        button.innerHTML='عرض المزيد <span class="fh-chevron" aria-hidden="true"></span>';
        return;
      }
      body.hidden=false;
      button.setAttribute('aria-expanded','true');
      const token=++followersHistoryRenderToken;
      button.innerHTML='عرض أقل <span class="fh-chevron" aria-hidden="true"></span>';
      let index=0;
      const appendChunk=()=>{
        if(token!==followersHistoryRenderToken||body.hidden)return;
        const chunkSize=index===0?600:900;
        const end=Math.min(index+chunkSize,followersOlderHtmlRows.length);
        if(end>index)body.insertAdjacentHTML('beforeend',followersOlderHtmlRows.slice(index,end).join(''));
        index=end;
        if(index<followersOlderHtmlRows.length)requestAnimationFrame(appendChunk);
      };
      appendChunk();
    });
    const applyButton=$('followersApply');
    applyButton?.addEventListener('click',()=>{
      const from=$('followersFrom')?.value,to=$('followersTo')?.value;
      if(from&&to&&new Date(to+'T00:00:00')<new Date(from+'T00:00:00'))return;
      renderAutoFollowers();
      loadFollowersNet();
    });
    $('followersHistory')?.addEventListener('click',event=>{
      if(event.target.closest('[data-followers-refresh]')){loadAutoFollowers();loadFollowersNet();}
    });
    loadAutoFollowers();loadFollowersNet();setInterval(()=>{if(!document.hidden){loadAutoFollowers();loadFollowersNet();}},300000);
  }


  // LUX WEAR performance monitoring: live incident feed and read-only checks.
  const monitorState={admin:[],official:[],incidents:[],filters:{admin:'all',official:'all'},groups:{admin:null,official:null},channel:null,loaded:false};
  const monitorStatusLabel={ok:'سليم',warning:'تحذير',error:'خطأ',pending:'قيد الفحص',unchecked:'لم يتم الفحص'};
  const monitorStatusIcon={ok:'✓',warning:'!',error:'×',pending:'…',unchecked:'—'};
  const monitorDate=value=>value?new Intl.DateTimeFormat('ar-EG',{dateStyle:'medium',timeStyle:'short'}).format(new Date(value)):'—';
  function monitorKpis(scope){
    const rows=monitorState[scope]||[];
    const counts={ok:0,warning:0,error:0,pending:0,unchecked:0};
    rows.forEach(row=>counts[row.status]=(counts[row.status]||0)+1);
    const target=$('luxMonitor'+(scope==='admin'?'Admin':'Official')+'Kpis');
    if(!target)return;
    if(scope==='admin'){
      const issues=counts.error+counts.warning;
      const completed=counts.ok+counts.warning+counts.error;
      const completionRate=rows.length?Math.round((completed/rows.length)*100):0;
      const overall=counts.error?'يحتاج مراجعة':counts.warning?'يوجد تحذير':(counts.pending+counts.unchecked)?'الفحص غير مكتمل':'سليم';
      const stateColor=counts.error?'#ff8989':counts.warning?'#f0c46f':'#78d6a7';
      target.innerHTML=
        '<div class="lux-monitor-kpi lux-monitor-kpi-status"><span class="lux-monitor-kpi-icon" aria-hidden="true">✓</span><div class="lux-monitor-kpi-content"><span>ملخص الحالة</span><b class="lux-monitor-kpi-state" style="color:'+stateColor+'">'+esc(overall)+'</b><div class="lux-monitor-kpi-note"><strong style="font-size:19px;color:#9fdaad">'+completionRate+'%</strong> نتيجة الفحوصات المكتملة</div></div></div>'+
        '<div class="lux-monitor-kpi lux-monitor-kpi-errors"><span class="lux-monitor-kpi-icon" aria-hidden="true">!</span><div class="lux-monitor-kpi-content"><span>الأخطاء المسجلة</span><b>'+Number(issues).toLocaleString('en-US')+'</b><div class="lux-monitor-kpi-note">أخطاء وتحذيرات تحتاج مراجعة</div></div></div>';
    }else{
      target.innerHTML=[
        ['إجمالي الفحوصات',rows.length],
        ['سليم',counts.ok],
        ['أخطاء',counts.error],
        ['تحذيرات',counts.warning],
        ['قيد الفحص',counts.pending+counts.unchecked]
      ].map(([label,value])=>'<div class="lux-monitor-kpi"><span>'+label+'</span><b>'+Number(value).toLocaleString('en-US')+'</b></div>').join('');
    }
  }
  const monitorGroupLabels={pages:'صفحات وأقسام لوحة التحكم',database:'قاعدة البيانات',browser:'الأخطاء البرمجية',services:'الخدمات والعمليات',security:'الأمان والصلاحيات',incidents:'سجل الحوادث والتنبيهات'};
  function monitorGroupFor(row,scope){
    const key=String(row.component_key||'').toLowerCase();
    const source=String(row.source||'').toLowerCase();
    if(scope==='admin'){
      if(['admin_auth_rpc','admin_users'].includes(key))return 'security';
      if(['followers_sync_cron','prayer_auto_close_cron','followers_function_endpoint','prayer_function_endpoint'].includes(key))return 'services';
      if(['follower_snapshots','followers_auto_snapshots','followers_summary_rpc','care_guides','customer_reviews','luxwear_content','site_settings','store_hours','store_prayer_times','website_events','website_page_views'].includes(key))return 'database';
      if(['admin_dashboard_logic','admin_dashboard_shell','admin_editors_logic','admin_hours_logic','admin_profile_logic','admin_store_logic'].includes(key))return 'pages';
      if(/runtime|javascript|script_error|browser_error|client_error/.test(key)||source==='browser_runtime')return 'browser';
      if(source==='cron'||source==='edge_function'||source==='scheduled_http')return 'services';
      if(source==='database')return 'database';
      return 'pages';
    }
    if(['analytics_script','survey_script'].includes(key)||/runtime|javascript|script_error|browser_error/.test(key))return 'browser';
    if(['public_home','business_hours_page','care_guide_page','customer_review_page','policy_page','privacy_page','terms_page'].includes(key))return 'pages';
    if(source==='database')return 'database';
    if(source==='cron'||source==='edge_function'||source==='scheduled_http')return 'services';
    if(/auth|permission|policy|rls|security/.test(key))return 'security';
    return 'pages';
  }
  function monitorRenderGroups(scope){
    const root=document.querySelector('[data-monitor-groups="'+scope+'"]');if(!root)return;
    const rows=monitorState[scope]||[];
    const counts={pages:0,database:0,browser:0,services:0,security:0};
    rows.forEach(row=>{const group=monitorGroupFor(row,scope);counts[group]=(counts[group]||0)+1;});
    counts.incidents=monitorState.incidents.filter(row=>row.scope===scope).length;
    root.querySelectorAll('[data-monitor-group]').forEach(button=>{
      const group=button.dataset.monitorGroup;
      button.classList.toggle('active',monitorState.groups[scope]===group);
      const count=button.querySelector('[data-group-count]');
      if(count)count.textContent=String(counts[group]||0);
      button.setAttribute('aria-pressed',monitorState.groups[scope]===group?'true':'false');
    });
    const selected=monitorState.groups[scope]||null;
    root.hidden=!!selected;
    const checksView=document.querySelector('[data-monitor-checks-view="'+scope+'"]');
    const incidentsView=document.querySelector('[data-monitor-incidents-view="'+scope+'"]');
    if(checksView)checksView.hidden=!selected||selected==='incidents';
    if(incidentsView)incidentsView.hidden=selected!=='incidents';
    const title=checksView?.querySelector('[data-monitor-group-title]');
    if(title)title.textContent=(scope==='admin'&&selected==='pages'?'صفحات وأقسام لوحة التحكم':scope==='official'&&selected==='pages'?'صفحات ووظائف الموقع':monitorGroupLabels[selected]||'الفحوصات');
  }
  function monitorRenderChecks(scope){
    const suffix=scope==='admin'?'Admin':'Official',target=$('luxMonitor'+suffix+'Checks');
    if(!target)return;
    const filter=monitorState.filters[scope]||'all';
    const selectedGroup=monitorState.groups[scope];
    if(!selectedGroup){target.innerHTML='<div class="lux-monitor-empty">اختر قسمًا من أقسام الفحص لعرض تفاصيله.</div>';monitorKpis(scope);monitorRenderGroups(scope);return;}
    const rows=(monitorState[scope]||[]).filter(row=>monitorGroupFor(row,scope)===selectedGroup&&(filter==='all'||row.status===filter))
      .sort((a,b)=>({error:0,warning:1,pending:2,unchecked:3,ok:4}[a.status]??5)-({error:0,warning:1,pending:2,unchecked:3,ok:4}[b.status]??5));
    target.innerHTML=rows.length?rows.map(row=>'<div class="lux-monitor-row" role="button" tabindex="0" data-monitor-check="'+esc(row.component_key)+'" data-monitor-scope="'+esc(scope)+'"><div><strong>'+esc(row.component_label)+'</strong><small>'+esc(row.summary||'—')+'<br>آخر فحص: '+esc(monitorDate(row.checked_at))+' · اضغط لعرض التفاصيل الفنية</small></div><span class="lux-monitor-status '+esc(row.status)+'">'+monitorStatusIcon[row.status]+' '+(monitorStatusLabel[row.status]||'غير معروف')+'</span></div>').join(''):'<div class="lux-monitor-empty">لا توجد عناصر في هذا التصنيف.</div>';
    monitorKpis(scope);
    monitorRenderGroups(scope);
  }
  function monitorRenderIncidents(scope){
    const suffix=scope==='admin'?'Admin':'Official',target=$('luxMonitor'+suffix+'Incidents');
    if(!target)return;
    const rows=monitorState.incidents.filter(row=>row.scope===scope).slice(0,40);
    target.innerHTML=rows.length?rows.map(row=>'<div class="lux-monitor-row lux-monitor-incident" role="button" tabindex="0" data-monitor-incident="'+esc(row.id)+'"><div><strong>'+esc(row.title)+'</strong><small>'+esc(row.message)+'<br>آخر رصد: '+esc(monitorDate(row.last_seen_at))+' · مرات الرصد: '+Number(row.occurrences||1)+' · اضغط للتفاصيل</small></div><span class="lux-monitor-status '+(row.severity==='critical'?'error':'warning')+'">'+(row.state==='open'?'مفتوح':'تم الحل')+'</span></div>').join(''):'<div class="lux-monitor-empty">لا توجد حوادث مسجلة.</div>';
  }
  async function monitorLoad(){
    try{
      const [checks,incidents]=await Promise.all([
        supabase.from('luxwear_monitor_checks').select('scope,component_key,component_label,status,summary,details,source,checked_at').order('checked_at',{ascending:false}).limit(250),
        supabase.from('luxwear_monitor_incidents').select('id,scope,component_key,component_label,severity,title,message,details,state,first_seen_at,last_seen_at,resolved_at,occurrences').order('last_seen_at',{ascending:false}).limit(100)
      ]);
      if(checks.error)throw checks.error;if(incidents.error)throw incidents.error;
      monitorState.admin=(checks.data||[]).filter(row=>row.scope==='admin');
      monitorState.official=(checks.data||[]).filter(row=>row.scope==='official');
      monitorState.incidents=incidents.data||[];
      ['admin','official'].forEach(scope=>{
        monitorRenderChecks(scope);monitorRenderIncidents(scope);monitorRenderGroups(scope);
        const suffix=scope==='admin'?'Admin':'Official';
        const latest=(monitorState[scope]||[]).reduce((max,row)=>!max||new Date(row.checked_at)>new Date(max)?row.checked_at:max,null);
        const el=$('luxMonitor'+suffix+'Updated');if(el)el.textContent='آخر تحديث للنتائج: '+monitorDate(latest);
      });
      monitorState.loaded=true;
      return true;
    }catch(error){
      console.error('LUX WEAR monitor load failed:',error);
      ['Admin','Official'].forEach(suffix=>{const el=$('luxMonitor'+suffix+'Updated');if(el)el.textContent='تعذر تحميل نتائج المراقبة: '+(error.message||'خطأ اتصال');});
      return false;
    }
  }
  async function monitorRun(){
    const buttons=document.querySelectorAll('#engagement [data-monitor-run]');
    buttons.forEach(button=>{button.disabled=true;button.textContent='جارٍ تسجيل الطلب...';});
    try{
      const {data,error}=await supabase.rpc('luxwear_monitor_request_run');
      if(error)throw error;
      ['Admin','Official'].forEach(suffix=>{
        const el=$('luxMonitor'+suffix+'Updated');
        if(el)el.textContent='تم تسجيل طلب الفحص بنجاح. ستبدأ الفحوصات التفصيلية في دورة المراقبة القادمة خلال دقيقة تقريبًا.';
      });
      buttons.forEach(button=>button.textContent='تم تسجيل الطلب');
      window.setTimeout(()=>monitorLoad(),65000);
    }catch(error){
      console.error('LUX WEAR monitor request failed:',error);
      alert('تعذر تسجيل طلب الفحص: '+(error.message||'خطأ غير معروف'));
    }finally{
      window.setTimeout(()=>buttons.forEach(button=>{button.disabled=false;button.textContent='فحص الآن';}),2500);
    }
  }

  const monitorComponentDestinations={
    customer_reviews:'surveys',care_guides:'care',store_hours:'hours',site_settings:'hours',
    luxwear_content:'content',website_page_views:'visitors',website_events:'visitors',
    followers_auto_snapshots:'followers',follower_snapshots:'followers',
    followers_summary_rpc:'followers',admin_auth_rpc:'profile',
    followers_sync_cron:'followers',prayer_auto_close_cron:'hours',
    admin_dashboard_logic:'home',admin_dashboard_shell:'home',
    admin_hours_logic:'hours',admin_editors_logic:'care',admin_store_logic:'store',
    admin_profile_logic:'profile'
  };
  function monitorErrorType(row){
    const d=row.details||{},key=(row.component_key||'').toLowerCase(),source=(row.source||'').toLowerCase();
    if(d.sqlstate||/database|rpc|table|sql/.test(source)||/rpc|summary/.test(key))return 'خطأ قاعدة بيانات أو دالة SQL';
    if(d.http_status!==undefined||/http|endpoint|page|script|logic|shell/.test(source)||/page|script|endpoint|logic|shell/.test(key))return 'خطأ اتصال HTTP أو تحميل ملف';
    if(d.file||d.line||/browser|javascript/.test(source)||/browser|javascript/.test(key))return 'خطأ JavaScript في المتصفح';
    if(/cron/.test(source)||/cron/.test(key)||d.job_id)return 'خطأ مهمة مجدولة';
    return row.severity==='warning'?'تحذير تشغيلي':'خطأ في فحص المكوّن';
  }
  function monitorShowDetail(row,kind='check'){
    const panel=$('luxMonitorDetail');if(!panel)return;
    const d=row.details||{};
    const cells=[
      ['نوع الخطأ',monitorErrorType(row)],
      ['القسم',row.scope==='admin'?'لوحة التحكم':'الموقع الرسمي'],
      ['المكوّن',row.component_label||'—'],
      ['المعرّف الفني',row.component_key||'—'],
      ['مصدر الفحص',row.source||'غير محدد'],
      ['الحالة',monitorStatusLabel[row.status]|| (row.state==='open'?'مفتوح':row.state==='resolved'?'تم الحل':'—')],
      ['أول رصد',monitorDate(row.first_seen_at||row.checked_at)],
      ['آخر رصد',monitorDate(row.last_seen_at||row.checked_at)],
      ['عدد مرات الرصد',row.occurrences??'—'],
      ['رمز HTTP',d.http_status??'غير متاح'],
      ['SQLSTATE',d.sqlstate||'غير متاح'],
      ['ملف الخطأ',d.file||d.url||d.table||'غير محدد'],
      ['السطر / العمود',d.line?String(d.line)+(d.column?':'+d.column:''):'غير متاح'],
      ['معرّف المهمة / الطلب',d.job_id??d.request_id??'غير متاح'],
      ['وقت الطلب / الاستجابة',d.requested_at?monitorDate(d.requested_at):'غير متاح']
    ];
    $('luxMonitorDetailTitle').textContent=row.title||('تفاصيل: '+(row.component_label||'المكوّن'));
    $('luxMonitorDetailSubtitle').textContent=(row.component_key||'')+' · '+(kind==='incident'?'سجل حادث':'نتيجة فحص');
    $('luxMonitorDetailSummary').textContent=row.message||row.summary||'لم يتم تسجيل وصف إضافي لهذا الفحص.';
    $('luxMonitorDetailGrid').innerHTML=cells.map(([label,value])=>'<div class="lux-monitor-detail-cell"><small>'+esc(label)+'</small><strong>'+esc(String(value??'—'))+'</strong></div>').join('');
    $('luxMonitorDetailRaw').textContent=JSON.stringify({scope:row.scope,component_key:row.component_key,component_label:row.component_label,status:row.status,severity:row.severity,source:row.source,summary:row.summary,message:row.message,details:d,first_seen_at:row.first_seen_at,last_seen_at:row.last_seen_at,resolved_at:row.resolved_at,occurrences:row.occurrences},null,2);
    panel.hidden=false;
    panel.scrollIntoView({behavior:'smooth',block:'nearest'});
    panel.dataset.scope=row.scope||'admin';panel.dataset.componentKey=row.component_key||'';
  }
  $('luxMonitorDetailClose')?.addEventListener('click',()=>{const panel=$('luxMonitorDetail');if(panel)panel.hidden=true;});
  $('luxMonitorDetailOpen')?.addEventListener('click',()=>{
    const panel=$('luxMonitorDetail');if(!panel)return;
    const scope=panel.dataset.scope,key=panel.dataset.componentKey;
    const target=monitorComponentDestinations[key];
    if(target)document.querySelector('#nav button[data-view="'+target+'"]')?.click();
    else if(scope)alert('تم تحديد المكوّن: '+key+'، لكن لا يوجد رابط مباشر لقسمه داخل القائمة.');
  });

  function monitorSelect(scope){
    document.querySelectorAll('#engagement [data-lux-report]').forEach(button=>button.classList.toggle('active',button.dataset.luxReport===scope));
    const website=document.querySelector('#engagement .engagement-shell');
    const admin=$('luxMonitorAdmin'),official=$('luxMonitorOfficial');
    if(website)website.hidden=scope!=='website';
    if(admin)admin.hidden=scope!=='admin';
    if(official)official.hidden=scope!=='official';
    if(scope!=='website'){monitorLoad();if(!monitorState.channel)monitorSubscribe();}
  }
  function monitorSubscribe(){
    if(monitorState.channel)return;
    monitorState.channel=supabase.channel('luxwear-monitor-live')
      .on('postgres_changes',{event:'*',schema:'public',table:'luxwear_monitor_incidents'},async payload=>{
        const row=payload.new||payload.old;
        if(row?.id){
          const idx=monitorState.incidents.findIndex(item=>String(item.id)===String(row.id));
          if(payload.eventType==='DELETE'){if(idx>=0)monitorState.incidents.splice(idx,1);}
          else if(idx>=0)monitorState.incidents[idx]=row;else monitorState.incidents.unshift(row);
          ['admin','official'].forEach(monitorRenderIncidents);
          renderNotifications();
          if(payload.eventType==='INSERT'||(payload.eventType==='UPDATE'&&row.state==='open'&&idx>=0&&monitorState.incidents[idx]?.state!=='open')){
            const label=row.title||'مشكلة مراقبة جديدة';
            if('Notification'in window&&Notification.permission==='granted')new Notification('LUX WEAR · '+label,{body:row.message||'تم رصد مشكلة جديدة.'});
          }
        }else await monitorLoad();
      })
      .on('postgres_changes',{event:'*',schema:'public',table:'luxwear_monitor_checks'},()=>monitorLoad())
      .subscribe();
  }
  async function monitorReportClientError(scope,key,label,message,details={}){
    try{
      const {error}=await supabase.rpc('luxwear_monitor_report_client_error',{
        p_scope:scope,p_component_key:key,p_component_label:label,
        p_message:String(message||'خطأ غير معروف').slice(0,900),
        p_details:details
      });
      if(error)console.warn('Could not report browser error to LUX monitor:',error.message);
    }catch(error){console.warn('Could not report browser error to LUX monitor:',error);}
  }
  window.addEventListener('error',event=>{
    const inAdmin=!!document.getElementById('engagement');
    if(!inAdmin)return;
    monitorReportClientError('admin','browser_runtime_error','أخطاء JavaScript في لوحة التحكم',
      event.message||'JavaScript runtime error',{file:event.filename||'',line:event.lineno||0,column:event.colno||0,stack:event.error?.stack||'',source_url:location.href});
  });
  window.addEventListener('unhandledrejection',event=>{
    if(!document.getElementById('engagement'))return;
    const reason=event.reason;
    monitorReportClientError('admin','browser_unhandled_rejection','أخطاء العمليات غير المعالجة',
      reason?.message||String(reason||'Unhandled promise rejection'),{stack:reason?.stack||'',source_url:location.href});
  });
  document.querySelector('#engagement [data-lux-report]')?.closest('.lux-report-tabs')?.addEventListener('click',event=>{
    const button=event.target.closest('[data-lux-report]');if(button)monitorSelect(button.dataset.luxReport);
  });
  document.querySelectorAll('#engagement [data-monitor-refresh]').forEach(button=>button.addEventListener('click',monitorLoad));
  document.querySelectorAll('#engagement [data-monitor-run]').forEach(button=>button.addEventListener('click',monitorRun));
  document.addEventListener('click',event=>{
    const back=event.target.closest('#engagement [data-monitor-back]');
    if(back){const scope=back.dataset.monitorBack;if(['admin','official'].includes(scope)){monitorState.groups[scope]=null;const detail=$('luxMonitorDetail');if(detail)detail.hidden=true;monitorRenderGroups(scope);monitorRenderChecks(scope);}return;}
  });
  document.addEventListener('click',event=>{
    const button=event.target.closest('#engagement [data-monitor-group]');
    if(!button)return;
    const root=button.closest('[data-monitor-groups]');if(!root)return;
    const scope=root.dataset.monitorGroups,next=button.dataset.monitorGroup;
    if(!['admin','official'].includes(scope))return;
    monitorState.groups[scope]=next;
    const detail=$('luxMonitorDetail');if(detail)detail.hidden=true;
    monitorRenderGroups(scope);
    if(next==='incidents')monitorRenderIncidents(scope);else monitorRenderChecks(scope);
  },true);
  document.querySelectorAll('#engagement [data-monitor-filters]').forEach(group=>group.addEventListener('click',event=>{
    const button=event.target.closest('[data-status]');if(!button)return;
    const scope=group.dataset.monitorFilters;monitorState.filters[scope]=button.dataset.status;
    group.querySelectorAll('[data-status]').forEach(item=>item.classList.toggle('active',item===button));
    monitorRenderChecks(scope);
  }));
  document.querySelector('#engagement')?.addEventListener('click',event=>{
    const checkItem=event.target.closest('[data-monitor-check]');
    if(checkItem){
      const scope=checkItem.dataset.monitorScope,key=checkItem.dataset.monitorCheck;
      const row=(monitorState[scope]||[]).find(entry=>entry.component_key===key);
      if(row)monitorShowDetail(row,'check');
      return;
    }
    const incidentItem=event.target.closest('[data-monitor-incident]');
    if(incidentItem){
      const row=monitorState.incidents.find(entry=>String(entry.id)===incidentItem.dataset.monitorIncident);
      if(row)monitorShowDetail(row,'incident');
    }
  });

  // Extend the existing bell list with monitor incidents while preserving review notifications.
  const originalRenderNotifications=renderNotifications;
  renderNotifications=function(){
    originalRenderNotifications();
    const list=$('notificationList');if(!list)return;
    const monitorReadAt=(()=>{try{return new Date(localStorage.getItem('luxwear-monitor-read-at')||0);}catch(_){return new Date(0);}})();
    const incidents=monitorState.incidents.filter(row=>row.state==='open'&&new Date(row.last_seen_at)>monitorReadAt);
    if(!incidents.length)return;
    const incidentHtml=incidents.slice(0,8).map(row=>
      '<div class="notification-item unread" data-monitor-incident="'+esc(row.id)+'">'+
      (row.severity==='critical'?'⚠ ':'')+esc(row.title)+' · '+esc(new Date(row.last_seen_at).toLocaleDateString('ar-EG'))+'</div>'
    ).join('');
    const reviewHtml=[...list.children].map(node=>node.outerHTML).filter(markup=>!markup.includes('data-monitor-incident')).join('');
    list.innerHTML=incidentHtml+reviewHtml;
    const count=$('bellCount');if(count){const reviewUnread=records.filter(r=>(!r.status||r.status==='pending')&&isNotificationUnread(r)).length;const total=reviewUnread+incidents.length;count.textContent=total>9?'9+':String(total);count.style.display=total?'grid':'none';}
  };
  $('notifications')?.addEventListener('click',event=>{
    const item=event.target.closest('[data-monitor-incident]');if(!item)return;
    const row=monitorState.incidents.find(entry=>String(entry.id)===item.dataset.monitorIncident);if(!row)return;
    $('notifications')?.classList.remove('open');
    monitorSelect(row.scope);
    document.querySelector('#nav button[data-view="engagement"]')?.click();
    monitorSelect(row.scope);
    const matching={customer_reviews:'surveys',care_guides:'care',store_hours:'hours',site_settings:'hours',luxwear_content:'content',website_page_views:'visitors',website_events:'visitors',followers_auto_snapshots:'followers',followers_sync_cron:'followers',prayer_auto_close_cron:'hours',admin_dashboard_logic:'home',admin_dashboard_shell:'home',admin_hours_logic:'hours',admin_editors_logic:'care',admin_store_logic:'store',admin_profile_logic:'profile'};
    const target=matching[row.component_key];if(target)document.querySelector('#nav button[data-view="'+target+'"]')?.click();
  });
  $('markRead')?.addEventListener('click',()=>{
    // Monitor incidents remain in the incident log; marking all read only hides their bell entries locally.
    try{localStorage.setItem('luxwear-monitor-read-at',new Date().toISOString());}catch(_){}
    ['admin','official'].forEach(monitorRenderIncidents);renderNotifications();
  });
  const bell=$('bell');
  bell?.addEventListener('click',()=>{
    if('Notification'in window&&Notification.permission==='default')Notification.requestPermission().catch(()=>{});
  });
  const monitorOriginalNav=document.querySelector('#nav button[data-view="engagement"]');
  monitorOriginalNav?.addEventListener('click',()=>monitorSelect('website'));
  monitorLoad();

}
