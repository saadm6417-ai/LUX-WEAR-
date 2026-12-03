import { createClient } from "npm:@supabase/supabase-js@2";

const API_VERSION = "v27.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-sync-secret",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type JsonObject = Record<string, any>;

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  if (error && typeof error === "object") {
    const obj = error as Record<string, unknown>;
    if (typeof obj.message === "string") return obj.message;
    if (typeof obj.error_description === "string") return obj.error_description;
    try {
      return JSON.stringify(error);
    } catch {
      return "Unknown error";
    }
  }
  return String(error);
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function readApiResponse(response: Response): Promise<JsonObject> {
  const raw = await response.text();
  let data: JsonObject;

  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    throw new Error(
      `API returned non-JSON response (HTTP ${response.status})`,
    );
  }

  if (!response.ok || data.error) {
    const apiError = data.error;
    const message =
      (apiError && typeof apiError.message === "string" && apiError.message) ||
      (apiError && typeof apiError.error_description === "string" &&
        apiError.error_description) ||
      (typeof data.message === "string" && data.message) ||
      `API request failed (HTTP ${response.status})`;
    throw new Error(message);
  }

  return data;
}

function validFollowerCount(value: unknown, platform: string): number {
  const count = Number(value);
  if (!Number.isSafeInteger(count) || count < 0) {
    throw new Error(
      `${platform} did not return a valid non-negative follower_count`,
    );
  }
  return count;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse(
      { success: false, error: "Method not allowed" },
      405,
    );
  }

  try {
    // 1. Authenticate the scheduled request using the dedicated secret.
    const expectedSecret = Deno.env.get("FOLLOWERS_SYNC_SECRET");
    const suppliedSecret = req.headers.get("x-sync-secret");

    if (
      !expectedSecret ||
      !suppliedSecret ||
      suppliedSecret !== expectedSecret
    ) {
      return jsonResponse({ success: false, error: "Unauthorized" }, 401);
    }

    // 2. Connect to Supabase using the Edge Function's server-side service key.
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!supabaseUrl || !serviceRoleKey) {
      throw new Error("Supabase environment variables are missing");
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const capturedAt = new Date().toISOString();
    const results: Record<string, unknown> = {};
    let saved = 0;

    // 3. Read a Meta account's follower count (Instagram or Facebook Page).
    async function getMetaFollowers(
      accountId: string,
      accessToken: string,
    ): Promise<number> {
      const url = new URL(
        `https://graph.facebook.com/${API_VERSION}/${encodeURIComponent(accountId)}`,
      );
      url.searchParams.set("fields", "followers_count");

      const response = await fetch(url.toString(), {
        method: "GET",
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      const data = await readApiResponse(response);
      return validFollowerCount(data.followers_count, "Meta");
    }

    // 4. Save one snapshot and calculate its change from the previous snapshot.
    async function saveSnapshot(
      platform: string,
      count: number,
    ): Promise<JsonObject> {
      if (!Number.isSafeInteger(count) || count < 0) {
        throw new Error(`Invalid follower count for ${platform}`);
      }

      const { data: previous, error: previousError } = await supabase
        .from("followers_auto_snapshots")
        .select("follower_count")
        .eq("platform", platform)
        .order("captured_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (previousError) throw previousError;

      const previousCount = previous
        ? Number(previous.follower_count)
        : count;
      const delta = count - previousCount;

      const { error: insertError } = await supabase
        .from("followers_auto_snapshots")
        .insert({
          platform,
          follower_count: count,
          delta,
          captured_at: capturedAt,
        });

      if (insertError) throw insertError;

      saved += 1;

      return {
        success: true,
        follower_count: count,
        delta,
        captured_at: capturedAt,
      };
    }

    // 5. Instagram.
    const instagramId = Deno.env.get("INSTAGRAM_USER_ID");
    const instagramToken = Deno.env.get("INSTAGRAM_ACCESS_TOKEN");

    if (instagramId && instagramToken) {
      try {
        const count = await getMetaFollowers(instagramId, instagramToken);
        results.instagram = await saveSnapshot("instagram", count);
      } catch (error) {
        results.instagram = {
          success: false,
          error: getErrorMessage(error),
        };
      }
    } else {
      results.instagram = {
        success: false,
        error: "Instagram credentials are not configured",
      };
    }

    // 6. Facebook Page.
    const facebookPageId = Deno.env.get("FACEBOOK_PAGE_ID");
    const facebookToken =
      Deno.env.get("FACEBOOK_ACCESS_TOKEN") ||
      Deno.env.get("FACEBOOK_PAGE_ACCESS_TOKEN");

    if (facebookPageId && facebookToken) {
      try {
        const count = await getMetaFollowers(facebookPageId, facebookToken);
        results.facebook = await saveSnapshot("facebook", count);
      } catch (error) {
        results.facebook = {
          success: false,
          error: getErrorMessage(error),
        };
      }
    } else {
      results.facebook = {
        success: false,
        error: "Facebook credentials are not configured",
      };
    }

    // 7. TikTok (optional). The token must have permission for user.info.stats.
    const tikTokToken = Deno.env.get("TIKTOK_ACCESS_TOKEN");

    if (tikTokToken) {
      try {
        const url = new URL("https://open.tiktokapis.com/v2/user/info/");
        url.searchParams.set("fields", "follower_count");

        const response = await fetch(url.toString(), {
          method: "GET",
          headers: {
            Authorization: `Bearer ${tikTokToken}`,
          },
        });

        const data = await readApiResponse(response);
        const count = validFollowerCount(
          data.data?.user?.follower_count,
          "TikTok",
        );

        results.tiktok = await saveSnapshot("tiktok", count);
      } catch (error) {
        results.tiktok = {
          success: false,
          error: getErrorMessage(error),
        };
      }
    } else {
      results.tiktok = {
        success: false,
        error: "TikTok access token is not configured",
      };
    }

    // 8. Final result. Partial platform failures are returned per platform.
    return jsonResponse(
      {
        success: saved > 0,
        saved,
        results,
        captured_at: capturedAt,
      },
      saved > 0 ? 200 : 502,
    );
  } catch (error) {
    return jsonResponse(
      {
        success: false,
        error: getErrorMessage(error),
      },
      500,
    );
  }
});
