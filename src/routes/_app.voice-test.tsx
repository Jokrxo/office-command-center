import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ExternalLink, Info, Mic, Server } from "lucide-react";

export const Route = createFileRoute("/_app/voice-test")({
  component: VoiceTestPage,
});

const DEFAULT_PERSONAPLEX_URL = import.meta.env.VITE_PERSONAPLEX_URL || "https://localhost:8998";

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
  const validServerUrl = useMemo(() => getValidPersonaPlexUrl(serverUrl), [serverUrl]);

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
              In the PersonaPlex UI, choose a voice and enter a role prompt such as: &quot;You are
              Stella Lumen&apos;s office support assistant. Greet the caller, ask how you can help,
              use only approved office guidance, and direct unresolved issues to a human
              follow-up.&quot;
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
          This is a browser-to-model test only. Live VoIP routing, automatic
          administrator-availability detection, and call logging from PersonaPlex are not part of
          this test page.
        </p>
      </div>
    </AppLayout>
  );
}
