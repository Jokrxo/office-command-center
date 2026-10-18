import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { ClipboardCopy, ExternalLink, Info, Mic, Server } from "lucide-react";

export const Route = createFileRoute("/_app/voice-test")({
  component: VoiceTestPage,
});

const DEFAULT_PERSONAPLEX_URL = import.meta.env.VITE_PERSONAPLEX_URL || "https://localhost:8998";

const ROLE_PROMPTS = {
  receptionist:
    "You are Stella Lumen's office receptionist. Greet the caller naturally, listen without interrupting, ask one question at a time, and help identify the right team or next step. Use only approved office guidance. Do not claim an issue was logged, a call was transferred, or an action was completed. For unresolved matters, explain how to reach a human or submit a support ticket.",
  support:
    "You are Stella Lumen's customer support assistant. Listen actively and respond conversationally. Use only the approved Stella Lumen guidance provided to you; do not invent policies, account details, or service commitments. Ask concise clarifying questions when needed. Do not claim to have created or updated a ticket. Direct unresolved or sensitive issues to the human support team.",
} as const;

function getValidPersonaPlexUrl(value: string): string | null {
  try {
    const url = new URL(value.trim());
    const isLocalhost = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (
      (url.protocol !== "https:" && !(isLocalhost && url.protocol === "http:")) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    ) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

function VoiceTestPage() {
  const [serverUrl, setServerUrl] = useState(DEFAULT_PERSONAPLEX_URL);
  const [rolePreset, setRolePreset] = useState<"receptionist" | "support" | "custom">(
    "receptionist",
  );
  const [rolePrompt, setRolePrompt] = useState<string>(ROLE_PROMPTS.receptionist);
  const validServerUrl = useMemo(() => getValidPersonaPlexUrl(serverUrl), [serverUrl]);

  const copyRolePrompt = async () => {
    try {
      await navigator.clipboard.writeText(rolePrompt);
      toast.success("Role prompt copied");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not copy the role prompt");
    }
  };

  return (
    <AppLayout title="PersonaPlex Voice Test">
      <div className="mx-auto max-w-3xl space-y-5">
        <Alert>
          <Info className="h-4 w-4" />
          <AlertTitle>Browser microphone test</AlertTitle>
          <AlertDescription>
            This opens NVIDIA PersonaPlex&apos;s separate web interface. Stella Lumen does not proxy
            audio, connect the model to a phone call, or save this browser conversation.
          </AlertDescription>
        </Alert>

        <Card className="space-y-5 p-5">
          <div className="flex items-start gap-3">
            <div className="rounded-lg bg-primary/10 p-2 text-primary">
              <Server className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-semibold">PersonaPlex server</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Enter the HTTPS address printed by your running PersonaPlex server. For a local
                setup, the default is https://localhost:8998.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="personaplex-url">Server address</Label>
            <Input
              id="personaplex-url"
              type="url"
              autoComplete="url"
              spellCheck={false}
              value={serverUrl}
              onChange={(event) => setServerUrl(event.target.value)}
              placeholder="https://localhost:8998"
            />
            {!validServerUrl && (
              <p className="text-sm text-destructive">
                Enter an HTTPS URL. HTTP is allowed only for localhost.
              </p>
            )}
          </div>

          {validServerUrl ? (
            <Button asChild>
              <a href={validServerUrl} target="_blank" rel="noopener noreferrer">
                <Mic className="mr-2 h-4 w-4" />
                Open PersonaPlex voice test
                <ExternalLink className="ml-2 h-4 w-4" />
              </a>
            </Button>
          ) : (
            <Button disabled>
              <Mic className="mr-2 h-4 w-4" />
              Open PersonaPlex voice test
            </Button>
          )}
        </Card>

        <Card className="space-y-4 p-5">
          <div>
            <h2 className="font-semibold">Choose a role prompt</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              PersonaPlex combines a text role prompt with a separate voice prompt. Customize the
              role here, copy it into the hosted model UI, and choose one of that server&apos;s
              available voices there.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="role-preset">Starting role</Label>
            <Select
              value={rolePreset}
              onValueChange={(value: "receptionist" | "support" | "custom") => {
                setRolePreset(value);
                if (value !== "custom") setRolePrompt(ROLE_PROMPTS[value]);
              }}
            >
              <SelectTrigger id="role-preset">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="receptionist">Office receptionist</SelectItem>
                <SelectItem value="support">Customer support</SelectItem>
                <SelectItem value="custom">Custom role</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="role-prompt">PersonaPlex text prompt</Label>
            <Textarea
              id="role-prompt"
              rows={6}
              value={rolePrompt}
              onChange={(event) => {
                setRolePreset("custom");
                setRolePrompt(event.target.value);
              }}
            />
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => void copyRolePrompt()}
            disabled={!rolePrompt.trim()}
          >
            <ClipboardCopy className="mr-2 h-4 w-4" />
            Copy role prompt
          </Button>
        </Card>

        <Card className="space-y-4 p-5">
          <h2 className="font-semibold">Before you test</h2>
          <ol className="list-decimal space-y-2 pl-5 text-sm text-muted-foreground">
            <li>
              Set up the official NVIDIA PersonaPlex server on a machine with a supported NVIDIA GPU
              and accept the model license.
            </li>
            <li>
              Follow NVIDIA&apos;s installation and server instructions. The server serves its own
              microphone-enabled web UI, typically on port 8998.
            </li>
            <li>
              Use HTTPS and allow the browser to access your microphone. For a self-signed local
              certificate, open the server URL directly first and trust/continue past the browser
              certificate warning if you understand and trust that local server.
            </li>
            <li>
              In the PersonaPlex UI, choose one of the server&apos;s available voice prompts and
              paste the role prompt copied above.
            </li>
          </ol>
          <p className="text-sm">
            Official setup:{" "}
            <a
              className="text-primary underline underline-offset-4"
              href="https://github.com/NVIDIA/personaplex"
              target="_blank"
              rel="noopener noreferrer"
            >
              NVIDIA PersonaPlex repository
            </a>
          </p>
        </Card>

        <p className="text-xs text-muted-foreground">
          PersonaPlex supports natural full-duplex conversation with role and voice prompting. This
          page configures a text prompt only; the hosted PersonaPlex UI controls voice selection.
          Live VoIP routing, administrator-availability detection, and call logging from PersonaPlex
          are not part of this test page.
        </p>
      </div>
    </AppLayout>
  );
}
