import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Construction } from "lucide-react";

function makePlaceholder(title: string, description: string) {
  return function Placeholder() {
    return (
      <AppLayout title={title}>
        <Card className="p-12 text-center max-w-2xl mx-auto">
          <Construction className="h-10 w-10 mx-auto mb-3 text-muted-foreground" />
          <h2 className="text-lg font-semibold mb-2">{title}</h2>
          <p className="text-sm text-muted-foreground">{description}</p>
        </Card>
      </AppLayout>
    );
  };
}

export const Route = createFileRoute("/_app/objectives")({
  component: makePlaceholder("Objectives", "Strategic objectives and goal tracking — coming next iteration."),
});
