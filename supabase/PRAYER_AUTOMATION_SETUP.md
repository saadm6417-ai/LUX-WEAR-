# تشغيل الغلق التلقائي للصلاة — LUX WEAR

تم تجهيز ملفات النظام داخل المستودع. نشر GitHub Pages لا يشغّل مهام الخلفية؛ يلزم تفعيل Supabase مرة واحدة:

1. من Supabase Dashboard افتح SQL Editor وشغّل ملف `supabase/migrations/20261219000100_store_prayer_times.sql`.
2. أنشئ سرًا عشوائيًا طويلًا وقويًا، ثم أضفه في Supabase > Edge Functions > Secrets بالاسم `PRAYER_CRON_SECRET`.
3. انشر الـ Edge Function:
   ```bash
   supabase login
   supabase link --project-ref hxyxwvpipnlxjyyoptyb
   supabase secrets set PRAYER_CRON_SECRET="نفس_السر_الذي_أضفته_في_لوحة_Supabase"
   supabase functions deploy luxwear-prayer-auto-close
   ```
   أو أنشئ Function بالاسم نفسه من لوحة Supabase وانسخ محتوى `supabase/functions/luxwear-prayer-auto-close/index.ts`، مع إضافة السر نفسه إلى Function Secrets.
4. افتح `supabase/PRAYER_AUTOMATION_SETUP.sql`، واستبدل `REPLACE_WITH_THE_SAME_LONG_RANDOM_SECRET` بنفس السر، ثم شغّله في SQL Editor. هذا ينشئ مهمة تعمل كل دقيقة.
5. بعد أول تشغيل ناجح، يظهر المفتاح `store_hours_prayer_runtime` في `site_settings`. جرّب تفعيل/إلغاء صلاة من لوحة LUX WEAR.

المواقيت تُحسب لمدينة العبور بإحداثيات 30.1914, 31.4505 والمنطقة الزمنية `Africa/Cairo`، بطريقة الحساب رقم 5 (الهيئة المصرية العامة للمساحة). يبدأ الغلق بعد الأذان بخمس دقائق، وينتهي بعد المدة المحددة لكل صلاة. الصلاة غير المفعّلة يتم تجاهلها.

لا تضع السر في GitHub أو في كود الموقع؛ احتفظ به في Supabase Secrets وVault فقط.
