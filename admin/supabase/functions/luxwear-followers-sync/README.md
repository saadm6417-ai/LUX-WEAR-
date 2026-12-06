# LUX WEAR automated follower sync

This Edge Function polls supported official APIs and writes follower snapshots. Deploy and configure secrets in Supabase; it is not live until these steps are completed.

## Secrets
- `SUPABASE_SERVICE_ROLE_KEY` (function runtime; never expose in frontend)
- `FOLLOWERS_SYNC_SECRET` (long random secret used by scheduler)
- `META_PAGE_ID`, `META_PAGE_ACCESS_TOKEN` (Page ID and approved token with required permissions)
- `INSTAGRAM_USER_ID`, `INSTAGRAM_ACCESS_TOKEN` (professional Instagram account and approved token)
- `TIKTOK_ACCESS_TOKEN` (OAuth token with approved `user.info.stats` scope)

WhatsApp Channel is read from its public page (no WhatsApp login/token). The function requests the supplied LUX WEAR channel using the German locale (`?lang=de`) to try to obtain the more precise follower count. This is best-effort HTML parsing, not an official WhatsApp API. If WhatsApp changes the page, blocks the request, or the count cannot be parsed, the run reports an error and does not save a zero/guessed snapshot.

## Deploy
Use Supabase CLI from the repository root:
```
supabase functions deploy luxwear-followers-sync --no-verify-jwt
supabase secrets set FOLLOWERS_SYNC_SECRET=... META_PAGE_ID=... META_PAGE_ACCESS_TOKEN=... INSTAGRAM_USER_ID=... INSTAGRAM_ACCESS_TOKEN=... TIKTOK_ACCESS_TOKEN=...
```
Set SUPABASE_SERVICE_ROLE_KEY only if needed in the function runtime; Supabase typically supplies service role credentials via project secrets/config, verify in your project.

Invoke with POST to the deployed function and header `x-sync-secret`. Scheduling requires a cron job (pg_cron + pg_net) that reads the secret from Vault; do not hard-code tokens or secrets in SQL, HTML, or JavaScript.

Facebook/Instagram and TikTok API access, account eligibility, scopes, review, and token renewal must be completed separately. WhatsApp polling depends on the public page remaining accessible and parseable. A snapshot comparison detects only the net difference between checks; it cannot distinguish simultaneous follows and unfollows or recover changes that cancel out between checks. Frequent requests may be rate-limited by WhatsApp. The scheduler must be configured separately; changing this function does not deploy it or change an existing cron schedule.
