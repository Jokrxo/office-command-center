import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { Card } from "@/components/ui/card";
import { Construction } from "lucide-react";

export const Route = createFileRoute("/_app/employees")({
  component: () => (
    <AppLayout title="Employees">
      <Card className="p-12 text-center max-w-2xl mx-auto">
        <Construction className="h-10 w-10 mx-auto mb-3 text-muted-foreground" />
        <h2 className="text-lg font-semibold mb-2">Employee Activation &amp; Deactivation</h2>
        <p className="text-sm text-muted-foreground">Onboarding, offboarding & access management.</p>
      </Card>
    </AppLayout>
  ),
});
