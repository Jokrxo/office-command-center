import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type Role = "admin" | "manager" | "staff";

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    let requestId = 0;

    const syncSession = async (sessionUser: User | null) => {
      if (!active) return;
      const currentRequest = ++requestId;
      setUser(sessionUser);

      if (!sessionUser) {
        setRoles([]);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const { data, error } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", sessionUser.id);
        if (!active || currentRequest !== requestId) return;
        setRoles(error ? [] : (data ?? []).map((r: { role: Role }) => r.role));
      } catch {
        if (active && currentRequest === requestId) setRoles([]);
      } finally {
        if (active && currentRequest === requestId) setLoading(false);
      }
    };

    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setTimeout(() => void syncSession(session?.user ?? null), 0);
    });

    supabase.auth.getSession()
      .then(({ data: { session } }) => syncSession(session?.user ?? null))
      .catch(() => syncSession(null));

    return () => {
      active = false;
      requestId++;
      sub.subscription.unsubscribe();
    };
  }, []);

  return {
    user,
    roles,
    loading,
    isAdmin: roles.includes("admin"),
    isManager: roles.includes("manager") || roles.includes("admin"),
    signOut: () => supabase.auth.signOut(),
  };
}
