import { supabase } from './luxwear-supabase.js';

const form = document.getElementById('reviewForm');
const errorBox = document.getElementById('errorMsg');
const submitButton = document.getElementById('submitBtn');
const finish = document.getElementById('finish');

const copy = {
  ar: {
    sending: 'جارٍ إرسال التقييم...',
    sendError: 'تعذر إرسال التقييم إلى الجهتين. حاول مرة أخرى.',
    dbOnly: 'تم حفظ التقييم في قاعدة البيانات، لكن تعذر إرسال النسخة إلى Google Sheets.',
    sheetsOnly: 'تم إرسال طلب النسخة إلى Google Sheets، لكن تعذر حفظ التقييم في قاعدة البيانات.',
    both: 'تم حفظ التقييم في قاعدة البيانات وإرسال طلب نسخة إلى Google Sheets.'
  },
  en: {
    sending: 'Submitting your review...',
    sendError: 'The review could not be sent to either destination. Please try again.',
    dbOnly: 'Your review was saved in the database, but the Google Sheets copy could not be sent.',
    sheetsOnly: 'A copy request was sent to Google Sheets, but the database save failed.',
    both: 'Your review was saved in the database and a copy request was sent to Google Sheets.'
  }
};

function showFinishStatus(message, warning = false) {
  if (!finish) return;
  let status = document.getElementById('submissionStatus');
  if (!status) {
    status = document.createElement('p');
    status.id = 'submissionStatus';
    status.style.cssText = 'font-size:13px;line-height:1.8;margin:12px 0;padding:10px;border-radius:9px;background:#242018;color:#e5cc91;';
    finish.prepend(status);
  }
  status.textContent = message;
  status.style.color = warning ? '#f0b8a8' : '#e5cc91';
}

form?.addEventListener('submit', async event => {
  event.preventDefault();
  event.stopImmediatePropagation();
  if (!form.reportValidity()) return;

  const language = document.documentElement.lang === 'en' ? 'en' : 'ar';
  const messages = copy[language];
  const values = new FormData(form);
  const answers = {};
  for (let i = 1; i <= 11; i++) {
    answers['q' + i] = String(values.get('q' + i) || '').trim();
  }

  const customerName = String(values.get('customerName') || '').trim();
  const phone = String(values.get('phone') || '').trim();
  const now = new Date();
  const timeParts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Cairo',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hourCycle: 'h12'
  }).formatToParts(now);
  const stamp = Object.fromEntries(
    timeParts.filter(part => part.type !== 'literal').map(part => [part.type, part.value])
  );
  const submittedAt = `${stamp.day}/${stamp.month}/${stamp.year} ${stamp.hour}:${stamp.minute}:${stamp.second} ${stamp.dayPeriod.toUpperCase()}`;

  submitButton.disabled = true;
  submitButton.textContent = messages.sending;
  errorBox.style.display = 'none';

  // Send independently to both destinations: failure in one must not block the other.
  const databaseRequest = supabase.from('customer_reviews').insert({
    customer_name: customerName,
    phone,
    language,
    answers,
    status: 'pending'
  });

  const scriptUrl = 'https://script.google.com/macros/s/AKfycbzMbRgOUfrRBVJDVdCDr803be3uY-vLuKZc-pBVtyGrUT5cbD69tVDa9jaxnwyXjy29/exec';
  const sheetsPayload = {
    customerName,
    phone,
    submittedAt,
    ...answers
  };
  const sheetsRequest = fetch(scriptUrl, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(sheetsPayload)
  });

  const [databaseResult, sheetsResult] = await Promise.allSettled([
    databaseRequest,
    sheetsRequest
  ]);

  const databaseSaved = databaseResult.status === 'fulfilled' && !databaseResult.value.error;
  const sheetsSent = sheetsResult.status === 'fulfilled';

  if (databaseResult.status === 'rejected') {
    console.error('LUX WEAR database request failed:', databaseResult.reason);
  } else if (databaseResult.value.error) {
    console.error('LUX WEAR database save failed:', databaseResult.value.error);
  }
  if (!sheetsSent) {
    console.warn('LUX WEAR Google Sheets request failed:', sheetsResult.reason);
  }

  if (!databaseSaved && !sheetsSent) {
    submitButton.disabled = false;
    submitButton.textContent = language === 'en' ? 'Submit Review' : 'إرسال التقييم';
    errorBox.textContent = messages.sendError;
    errorBox.style.display = 'block';
    return;
  }

  form.style.display = 'none';
  finish.style.display = 'block';

  const statusMessage = databaseSaved && sheetsSent
    ? messages.both
    : databaseSaved
      ? messages.dbOnly
      : messages.sheetsOnly;
  showFinishStatus(statusMessage, !databaseSaved || !sheetsSent);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}, true);
