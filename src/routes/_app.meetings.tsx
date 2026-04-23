import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Construction } from "lucide-react";

function Placeholder({ title, description }: { title: string; description: string }) {
  return (
    <AppLayout title={title}>
      <Card className="p-12 text-center max-w-2xl mx-auto">
        <Construction className="h-10 w-10 mx-auto mb-3 text-muted-foreground" />
        <h2 className="text-lg font-semibold mb-2">{title}</h2>
        <p className="text-sm text-muted-foreground">{description}</p>
        <p className="text-xs text-muted-foreground mt-4">Schema-ready · pending UI build-out in next sprint.</p>
      </Card>
    </AppLayout>
  );
}

export const Route = createFileRoute("/_app/meetings")({
  component: () => <Placeholder title="Meetings" description="Meeting schedule, agendas and minutes." />,
});
