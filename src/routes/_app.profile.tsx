/* Staff profile settings — register WhatsApp number for client contact */
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Loader2, UserCircle2, MessageCircle } from "lucide-react";

export const Route = createFileRoute("/_app/profile")({ component: ProfilePage });

function normalizeWhatsApp(input: string): string {
  // strip everything except digits and leading +
  const trimmed = input.trim();
  if (!trimmed) return "";
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  return hasPlus ? `+${digits}` : digits;
}

function ProfilePage() {
  const { user } = useAuth();
  const [fullName, setFullName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    void (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("profiles")
        .select("full_name, whatsapp_number")
        .eq("id", user.id)
        .maybeSingle();
      if (error) toast.error(error.message);
      setFullName(data?.full_name ?? "");
      setWhatsapp(data?.whatsapp_number ?? "");
      setLoading(false);
    })();
  }, [user?.id]);

  const save = async () => {
    if (!user?.id || !user.email) return;
    const normalized = normalizeWhatsApp(whatsapp);
    if (whatsapp && !/^\+?\d{8,15}$/.test(normalized)) {
      toast.error("WhatsApp must be 8–15 digits, ideally in international format e.g. +27821234567");
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .upsert({
        id: user.id,
        email: user.email,
        full_name: fullName.trim() || null,
        whatsapp_number: normalized || null,
      }, { onConflict: "id" });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    setWhatsapp(normalized);
    toast.success("Profile saved");
  };

  return (
    <AppLayout title="My Profile">
      <div className="max-w-2xl mx-auto space-y-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">My Profile</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Register your WhatsApp number so clients can reach you directly from their ticket emails.
          </p>
        </div>

        <Card className="p-6 space-y-5">
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading…
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <Label className="flex items-center gap-2 text-sm">
                  <UserCircle2 className="h-4 w-4 text-muted-foreground" /> Email
                </Label>
                <Input value={user?.email ?? ""} disabled />
              </div>

              <div className="space-y-2">
                <Label className="text-sm">Full name</Label>
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Thandi Mokoena"
                />
              </div>

              <div className="space-y-2">
                <Label className="flex items-center gap-2 text-sm">
                  <MessageCircle className="h-4 w-4 text-success" /> WhatsApp number
                </Label>
                <Input
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  placeholder="+27821234567"
                  inputMode="tel"
                />
                <p className="text-xs text-muted-foreground">
                  Use international format with country code. Stored against your account so clients of
                  Stella Lumen can WhatsApp you from their ticket portal and email notifications.
                </p>
              </div>

              <div className="flex justify-end">
                <Button onClick={save} disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                  Save profile
                </Button>
              </div>
            </>
          )}
        </Card>
      </div>
    </AppLayout>
  );
}
