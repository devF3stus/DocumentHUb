"use client";

import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase";

interface AuthMeResponse {
  authenticated: boolean;
  mode: string;
  user_id: string | null;
  email: string | null;
}

export interface SessionState {
  authenticated: boolean;
  mode: "guest" | "authenticated";
  userId: string | null;
  email: string | null;
  displayName: string;
  supabaseConfigured: boolean;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export function useSession(): SessionState {
  const supabase = getSupabaseBrowserClient();
  const supabaseConfigured = Boolean(supabase);

  const [session, setSession] = useState<SessionState>({
    authenticated: false,
    mode: "guest",
    userId: null,
    email: null,
    displayName: "Guest",
    supabaseConfigured,
  });

  useEffect(() => {
    let cancelled = false;

    async function loadSession() {
      try {
        const headers: Record<string, string> = {};
        if (supabase) {
          const { data } = await supabase.auth.getSession();
          const token = data.session?.access_token;
          if (token) {
            headers["Authorization"] = `Bearer ${token}`;
          }
        }

        const res = await fetch(`${API_URL}/api/v1/auth/me`, { headers });
        if (!res.ok) return;
        const body = (await res.json()) as AuthMeResponse;
        if (!cancelled && body.authenticated) {
          const name = body.email ? body.email.split("@")[0] : "User";
          setSession({
            authenticated: true,
            mode: "authenticated",
            userId: body.user_id,
            email: body.email,
            displayName: name || "User",
            supabaseConfigured,
          });
        }
      } catch {
        // Silently stay in Guest mode if /api/v1/auth/me is unreachable
      }
    }

    void loadSession();
    return () => {
      cancelled = true;
    };
  }, [supabase, supabaseConfigured]);

  return session;
}
