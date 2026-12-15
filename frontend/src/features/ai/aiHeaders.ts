import { getSupabaseBrowserClient } from "@/lib/supabase";

const GUEST_TOKEN_STORAGE_KEY = "dochub-guest-token";

export async function getAiIdentityHeaders(): Promise<Record<string, string>> {
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    try {
      const { data } = await supabase.auth.getSession();
      const accessToken = data.session?.access_token;
      if (accessToken) {
        return { Authorization: `Bearer ${accessToken}` };
      }
    } catch {
      // Fall back to guest token
    }
  }

  if (typeof window !== "undefined") {
    try {
      const guestToken = window.localStorage.getItem(GUEST_TOKEN_STORAGE_KEY);
      if (guestToken && guestToken.trim()) {
        return { "X-Guest-Token": guestToken.trim() };
      }
    } catch {
      // Ignore storage errors
    }
  }

  return {};
}

export function persistGuestTokenFromResponse(
  res: Response,
  fallbackToken?: string
): void {
  if (typeof window === "undefined") return;
  const token = res.headers.get("X-Guest-Token") ?? fallbackToken;
  if (token && token.trim()) {
    try {
      window.localStorage.setItem(GUEST_TOKEN_STORAGE_KEY, token.trim());
    } catch {
      // Ignore storage errors
    }
  }
}
