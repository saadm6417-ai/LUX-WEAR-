/* LUX WEAR public Supabase client configuration. */
(function () {
  const SUPABASE_URL = "https://hxyxwvpipnlxjyyoptyb.supabase.co";
  const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh4eXdwcGlwbmx4anl5b3B0eWIiLCJyb2xlIjoiYW5vbiIsImlhdCI6MTc5NTI4OTAwMSwiZXhwIjoyMTEwODY1MDAxfQ.zU2xBadDHV2Y-mZHjDVsswqutvcotiQiVjpEhF61Ag4";
  if (!window.supabase || !window.supabase.createClient) {
    console.error("Supabase library not loaded");
    return;
  }
  window.luxwearSupabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
})();
