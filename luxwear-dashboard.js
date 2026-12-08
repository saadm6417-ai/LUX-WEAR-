import { supabase, requireLuxAdmin } from './luxwear-supabase.js';

const session = await requireLuxAdmin();
if (session) {
  const logout = document.getElementById('logoutBtn');
  logout?.addEventListener('click', async (event) => {
    event.preventDefault();
    if (!confirm('هل تريد تسجيل الخروج؟')) return;
    await supabase.auth.signOut();
    location.replace('admin-login.html');
  }, true);

  const surveySection = document.getElementById('surveys');
  const table = surveySection?.querySelector('.survey-table tbody');
  const notice = surveySection?.querySelector('.notice');
  const detail = document.getElementById('surveyDetail');
  const search = document.getElementById('surveySearch');
  const from = document.getElementById('surveyFrom');
  const to = document.getElementById('surveyTo');
  const filter = document.getElementById('surveyFilter');
  let records = [];
  let selected = null;

  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  })[ch]);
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
  const answerAt = (answers, index) => {
    if (Array.isArray(answers)) return answers[index] ?? '';
    if (answers && typeof answers === 'object') return answers['q'+(index+1)] ?? answers[index] ?? '';
    return '';
  };
  const dateParts = value => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return ['—','—','—'];
    return [
      new Intl.DateTimeFormat('ar-EG',{weekday:'long',timeZone:'Africa/Cairo'}).format(date),
      new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Africa/Cairo'}).format(date),
      new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit'}).format(date)
    ];
  };
  function renderDetail(record) {
    if (!detail) return;
    const answers = record.answers || {};
    detail.querySelector('.rows').innerHTML = questions.map((question,index) =>
      '<div class="rowline"><span>'+esc(question)+'</span><strong>'+esc(answerAt(answers,index) || '—')+'</strong></div>'
    ).join('');
    detail.classList.add('open');
  }
  function render() {
    if (!table) return;
    const q = (search?.value || '').trim().toLowerCase();
    const start = from?.value ? new Date(from.value+'T00:00:00') : null;
    const end = to?.value ? new Date(to.value+'T23:59:59') : null;
    const shown = records.filter(record => {
      const matchesText = !q || (record.customer_name+' '+record.phone).toLowerCase().includes(q);
      const date = new Date(record.created_at);
      return matchesText && (!start || date >= start) && (!end || date <= end);
    });
    table.innerHTML = shown.length ? shown.map(record => {
      const [day,date,time] = dateParts(record.created_at);
      return '<tr><td>'+esc(day)+'</td><td>'+esc(date)+'</td><td>'+esc(time)+'</td><td>'+esc(record.customer_name)+'</td><td>'+esc(record.phone)+'</td>'+
        questions.map((_,i)=>'<td>'+esc(answerAt(record.answers,i) || '—')+'</td>').join('')+
        '<td>'+esc(record.status||'pending')+'</td><td><button class="btn" type="button" data-review-id="'+esc(record.id)+'">عرض</button> '+
        (record.status==='approved'?'': '<button class="btn" type="button" data-status="approved" data-review-id="'+esc(record.id)+'">اعتماد</button> ')+
        (record.status==='rejected'?'': '<button class="btn" type="button" data-status="rejected" data-review-id="'+esc(record.id)+'">رفض</button>')+'</td></tr>';
    }).join('') : '<tr><td colspan="18">لا توجد تقييمات مطابقة.</td></tr>';
    table.querySelectorAll('[data-review-id]').forEach(button => button.addEventListener('click', async () => {
      const record = records.find(item => item.id === button.dataset.reviewId);
      if (!record) return;
      if (!button.dataset.status) { selected = record; renderDetail(selected); return; }
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase.from('customer_reviews').update({
        status: button.dataset.status, reviewed_at: new Date().toISOString(), reviewed_by: user.id
      }).eq('id', record.id);
      if (error) { if (notice) notice.textContent = 'تعذر تحديث حالة التقييم: '+error.message; return; }
      record.status = button.dataset.status;
      record.reviewed_at = new Date().toISOString();
      record.reviewed_by = user.id;
      if (notice) notice.textContent = record.status === 'approved' ? 'تم اعتماد التقييم.' : 'تم رفض التقييم.';
      render();
    }));
  }
  async function loadReviews(silent = false) {
    if (!silent && notice) notice.textContent = 'جارٍ تحميل التقييمات من قاعدة البيانات...';
    const { data, error } = await supabase.from('customer_reviews')
      .select('id, customer_name, phone, language, answers, status, created_at, reviewed_at, reviewed_by')
      .order('created_at', { ascending: false });
    if (error) {
      if (notice && !silent) notice.textContent = 'تعذر تحميل التقييمات. راجع صلاحيات القراءة وسياسات RLS لجدول customer_reviews.';
      console.error('LUX WEAR customer_reviews:', error);
      return;
    }
    records = data || [];
    if (notice && !silent) notice.textContent = 'تم تحميل '+records.length+' تقييم من قاعدة البيانات.';
    render();
  }
  filter?.addEventListener('click', render);
  search?.addEventListener('input', render);
  loadReviews();

  // Live updates when Supabase Realtime is enabled for customer_reviews.
  // A lightweight refresh fallback keeps the table current if Realtime is not enabled.
  const reviewsChannel = supabase
    .channel('luxwear-customer-reviews-live')
    .on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'customer_reviews'
    }, () => loadReviews(true))
    .subscribe();

  window.setInterval(() => loadReviews(true), 15000);


  // Followers reports: read-only snapshots collected by the scheduled Supabase sync.
  const snapshotTable = 'followers_auto_snapshots';
  const platformNames = ['Instagram', 'Facebook', 'TikTok', 'WhatsApp'];
  let followerSnapshots = [];
  const reportEsc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  })[ch]);
  const reportNumber = value => Number(value || 0).toLocaleString('en-US');
  const localDate = date => {
    const d = new Date(date);
    return Number.isNaN(d.getTime()) ? '' :
      [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  };
  const startOfMonth = localDate(new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const todayDate = localDate(new Date());
  function prepareDateFilters(sectionId, prefix) {
    const section = document.getElementById(sectionId);
    if (!section) return null;
    const inputs = section.querySelectorAll('.filters input[type="date"]');
    if (!inputs.length) return null;
    const fromInput = inputs[0], toInput = inputs[1];
    fromInput.id = prefix + 'From';
    toInput.id = prefix + 'To';
    fromInput.value ||= startOfMonth;
    toInput.value ||= todayDate;
    const button = section.querySelector('.filters button');
    if (button) button.textContent = 'عرض التقرير';
    return {section,fromInput,toInput,button};
  }
  const followersFilters = prepareDateFilters('followers','followers');
  const unfollowsFilters = prepareDateFilters('unfollows','unfollows');
  const followersSection = document.getElementById('followers');
  const unfollowsSection = document.getElementById('unfollows');
  const followersCards = followersSection ? [...followersSection.querySelectorAll('.socialbox')] : [];
  const followersEmpty = followersSection?.querySelector('.empty');
  const unfollowsEmpty = unfollowsSection?.querySelector('.empty');
  const platformFilter = unfollowsSection?.querySelector('.filters select');
  if (platformFilter) platformFilter.id = 'unfollowsPlatform';
  if (followersEmpty) followersEmpty.id = 'followersNotice';
  if (unfollowsEmpty) unfollowsEmpty.id = 'unfollowsNotice';

  function rangeFor(filters) {
    const from = filters?.fromInput.value ? new Date(filters.fromInput.value + 'T00:00:00') : null;
    const to = filters?.toInput.value ? new Date(filters.toInput.value + 'T23:59:59.999') : null;
    return {from,to};
  }
  function normalizedSnapshots() {
    const previous = new Map();
    return followerSnapshots.map(row => {
      const platform = String(row.platform || '').toLowerCase();
      const count = Number(row.follower_count);
      const prior = previous.get(platform);
      const delta = row.delta === null || row.delta === undefined
        ? (prior === undefined ? 0 : count - prior)
        : Number(row.delta);
      previous.set(platform,count);
      return {...row,_platform:platform,_count:count,_delta:Number.isFinite(delta)?delta:0,_date:new Date(row.captured_at)};
    }).filter(row => Number.isFinite(row._count) && !Number.isNaN(row._date.getTime()));
  }
  function filteredRows(filters, platform) {
    const {from,to} = rangeFor(filters);
    return normalizedSnapshots().filter(row =>
      (!platform || row._platform === platform.toLowerCase()) &&
      (!from || row._date >= from) && (!to || row._date <= to)
    );
  }
  function renderFollowerReports() {
    const all = normalizedSnapshots();
    const selected = filteredRows(followersFilters);
    const byPlatform = name => selected.filter(row => row._platform === name.toLowerCase());
    const names = ['Facebook','Instagram','TikTok','WhatsApp'];
    followersCards.forEach((card,index) => {
      const name = names[index];
      const records = all.filter(row => row._platform === name.toLowerCase());
      const period = byPlatform(name);
      const latest = records[records.length-1];
      const net = period.reduce((sum,row)=>sum+row._delta,0);
      const strong = card.querySelector('strong');
      const small = card.querySelector('small');
      if (strong) strong.textContent = latest ? reportNumber(latest._count) : '—';
      if (small) small.textContent = latest
        ? 'صافي التغير بالفترة: ' + (net>0?'+':'') + reportNumber(net)
        : 'لم يتم ربط المنصة بعد';
    });
    const table = selected.length ? selected.slice().reverse().map(row => {
      const day = new Intl.DateTimeFormat('ar-EG',{weekday:'long'}).format(row._date);
      const date = new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'2-digit',year:'numeric'}).format(row._date);
      const time = new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',hour12:true,timeZone:'Africa/Cairo'}).format(row._date);
      return '<tr><td>'+reportEsc(row.platform)+'</td><td>'+reportNumber(row._count)+'</td><td>'+((row._delta>0?'+':'')+reportNumber(row._delta))+'</td><td>'+reportEsc(day)+'</td><td>'+reportEsc(date)+'</td><td>'+reportEsc(time)+'</td></tr>';
    }).join('') : '<tr><td colspan="6">لا توجد لقطات في الفترة المحددة.</td></tr>';
    let output = followersSection?.querySelector('#followersSnapshotTable');
    if (!output && followersSection) {
      output = document.createElement('div');
      output.id = 'followersSnapshotTable';
      output.className = 'survey-wrap';
      followersSection.appendChild(output);
    }
    if (output) output.innerHTML = '<table class="survey-table"><thead><tr><th>المنصة</th><th>إجمالي المتابعين وقت الرصد</th><th>التغير المسجل بين القراءات</th><th>اليوم</th><th>التاريخ</th><th>الساعة</th></tr></thead><tbody>'+table+'</tbody></table>';
    if (followersEmpty) followersEmpty.textContent = 'المصدر: لقطات followers_auto_snapshots. المنصات التي لا تظهر لها بيانات لم يتم ربطها أو لم تبدأ مزامنتها بعد.';
    renderUnfollowsReport();
    renderHomeFollowerSummary();
  }
  function renderUnfollowsReport() {
    if (!unfollowsSection) return;
    const selectedPlatform = platformFilter?.value || '';
    const rows = filteredRows(unfollowsFilters, selectedPlatform);
    const decreases = rows.filter(row=>row._delta<0);
    const netLoss = decreases.reduce((sum,row)=>sum+Math.abs(row._delta),0);
    let output = unfollowsSection.querySelector('#unfollowsSnapshotTable');
    if (!output) {
      output = document.createElement('div');
      output.id = 'unfollowsSnapshotTable';
      output.className = 'stats';
      unfollowsSection.appendChild(output);
    }
    output.innerHTML = '<div class="card stat"><span class="label">إجمالي صافي الانخفاض المرصود</span><div class="num">'+reportNumber(netLoss)+'</div></div><div class="card stat"><span class="label">مرات رصد انخفاض</span><div class="num">'+reportNumber(decreases.length)+'</div></div><div class="card stat"><span class="label">صافي التغير بالفترة</span><div class="num">'+(rows.reduce((sum,row)=>sum+row._delta,0)>0?'+':'')+reportNumber(rows.reduce((sum,row)=>sum+row._delta,0))+'</div></div>';
    if (unfollowsEmpty) unfollowsEmpty.textContent = 'تنبيه: اللقطات التاريخية تعرض صافي التغير بين مرات الرصد، ولا تكشف العدد الحقيقي لكل من ألغوا المتابعة إذا عوّضهم متابعون جدد بين اللقطات.';
  }
  function renderHomeFollowerSummary() {
    const home = document.getElementById('home');
    if (!home) return;
    const cards = home.querySelectorAll('.stats .stat');
    const monthRows = filteredRows(followersFilters);
    const net = monthRows.reduce((sum,row)=>sum+row._delta,0);
    const loss = monthRows.filter(row=>row._delta<0).reduce((sum,row)=>sum+Math.abs(row._delta),0);
    if (cards[1]?.querySelector('.num')) cards[1].querySelector('.num').textContent = (net>0?'+':'')+reportNumber(net);
    if (cards[2]?.querySelector('.num')) cards[2].querySelector('.num').textContent = reportNumber(loss);
    if (cards[1]?.querySelector('.foot')) cards[1].querySelector('.foot').textContent = 'صافي التغير المرصود من اللقطات';
    if (cards[2]?.querySelector('.foot')) cards[2].querySelector('.foot').textContent = 'صافي الانخفاض المرصود — وليس إجمالي الإلغاءات';
    const social = home.querySelectorAll('.socialbox');
    ['Facebook','Instagram','TikTok','WhatsApp'].forEach((name,index)=>{
      const card=social[index], records=normalizedSnapshots().filter(row=>row._platform===name.toLowerCase());
      if (!card) return;
      const latest=records[records.length-1];
      const strong=card.querySelector('strong');
      const small=card.querySelector('small');
      if (strong) strong.textContent=latest?reportNumber(latest._count):'—';
      if (small) small.textContent=latest?'إجمالي المتابعين الحالي':'لم يتم ربط المنصة بعد';
    });
  }
  async function loadFollowerSnapshots() {
    if (followersEmpty) followersEmpty.textContent = 'جارٍ تحميل بيانات المتابعين...';
    const {data,error} = await supabase.from(snapshotTable)
      .select('platform,follower_count,delta,captured_at')
      .order('captured_at',{ascending:true});
    if (error) {
      const message = 'تعذر تحميل بيانات المتابعين. تأكد من تشغيل سياسة القراءة للمشرفين على followers_auto_snapshots. ('+error.message+')';
      if (followersEmpty) followersEmpty.textContent = message;
      if (unfollowsEmpty) unfollowsEmpty.textContent = message;
      console.error('LUX WEAR follower snapshots:',error);
      return;
    }
    followerSnapshots = data || [];
    renderFollowerReports();
  }
  followersFilters?.button?.addEventListener('click',renderFollowerReports);
  unfollowsFilters?.button?.addEventListener('click',renderUnfollowsReport);
  platformFilter?.addEventListener('change',renderUnfollowsReport);
  loadFollowerSnapshots();
  // Refresh the report UI every 15 seconds; server-side snapshots are collected every minute.
  window.setInterval(loadFollowerSnapshots, 15_000);

  // Keep authenticated admin session alive across page reloads.
  supabase.auth.onAuthStateChange((event, nextSession) => {
    if (event === 'SIGNED_OUT' || !nextSession) location.replace('admin-login.html');
  });
}
