import { supabase } from "@/integrations/supabase/client";

/** Manually log an audit event (e.g. login, custom action).
 *  DB triggers automatically log create/update/delete on core tables. */
export async function logAudit(params: {
  module: string;
  action: string;
  recordId?: string;
  oldValue?: unknown;
  newValue?: unknown;
}) {
  const { data: { user } } = await supabase.auth.getUser();
  await supabase.from("audit_log").insert({
    user_id: user?.id ?? null,
    user_email: user?.email ?? null,
    module: params.module,
    record_id: params.recordId ?? null,
    action: params.action,
    old_value: (params.oldValue as never) ?? null,
    new_value: (params.newValue as never) ?? null,
  } as never);
}
