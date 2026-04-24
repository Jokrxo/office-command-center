import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Paperclip, Upload, Trash2, FileText, Download } from "lucide-react";
import { format } from "date-fns";

interface Attachment {
  id: string;
  file_name: string;
  storage_path: string;
  mime_type: string | null;
  size_bytes: number | null;
  uploaded_by: string | null;
  uploaded_by_email: string | null;
  created_at: string;
}

interface Props {
  queryId?: string;
  actionId?: string;
}

function formatSize(bytes: number | null) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function Attachments({ queryId, actionId }: Props) {
  const [items, setItems] = useState<Attachment[]>([]);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    let q = supabase.from("attachments").select("*").order("created_at", { ascending: false });
    q = queryId ? q.eq("query_id", queryId) : q.eq("action_id", actionId!);
    const { data } = await q;
    setItems((data as Attachment[] | null) ?? []);
  };

  useEffect(() => { void load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [queryId, actionId]);

  const upload = async (file: File) => {
    setBusy(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not signed in");
      const path = `${user.id}/${crypto.randomUUID()}-${file.name}`;
      const { error: upErr } = await supabase.storage.from("attachments").upload(path, file);
      if (upErr) throw upErr;
      const { error: insErr } = await supabase.from("attachments").insert({
        query_id: queryId ?? null,
        action_id: actionId ?? null,
        file_name: file.name,
        storage_path: path,
        mime_type: file.type || null,
        size_bytes: file.size,
        uploaded_by: user.id,
        uploaded_by_email: user.email ?? null,
      });
      if (insErr) throw insErr;
      toast.success("File uploaded");
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const download = async (a: Attachment) => {
    const { data, error } = await supabase.storage.from("attachments").createSignedUrl(a.storage_path, 60);
    if (error) return toast.error(error.message);
    window.open(data.signedUrl, "_blank");
  };

  const remove = async (a: Attachment) => {
    if (!confirm(`Delete ${a.file_name}?`)) return;
    await supabase.storage.from("attachments").remove([a.storage_path]);
    const { error } = await supabase.from("attachments").delete().eq("id", a.id);
    if (error) return toast.error(error.message);
    toast.success("Deleted");
    await load();
  };

  return (
    <div className="border-t border-border pt-4">
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-semibold flex items-center gap-2">
          <Paperclip className="h-4 w-4" /> Attachments ({items.length})
        </h4>
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); }}
        />
        <Button size="sm" variant="outline" disabled={busy} onClick={() => fileRef.current?.click()}>
          <Upload className="h-3.5 w-3.5 mr-2" />{busy ? "Uploading…" : "Upload"}
        </Button>
      </div>
      <div className="space-y-1.5">
        {items.map((a) => (
          <div key={a.id} className="flex items-center gap-2 bg-muted/40 rounded-md px-3 py-2 text-sm">
            <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
            <div className="flex-1 min-w-0">
              <div className="truncate font-medium">{a.file_name}</div>
              <div className="text-xs text-muted-foreground">
                {formatSize(a.size_bytes)} · {a.uploaded_by_email ?? "unknown"} · {format(new Date(a.created_at), "MMM d, HH:mm")}
              </div>
            </div>
            <Button size="icon" variant="ghost" onClick={() => download(a)} title="Download">
              <Download className="h-4 w-4" />
            </Button>
            <Button size="icon" variant="ghost" onClick={() => remove(a)} title="Delete">
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        ))}
        {items.length === 0 && <div className="text-xs text-muted-foreground">No attachments yet</div>}
      </div>
    </div>
  );
}
