import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { CrudModule } from "@/components/CrudModule";

export const Route = createFileRoute("/_app/flagships")({ component: FlagshipsPage });

const STATUS_BADGE: Record<string, string> = {
  active: "bg-primary/10 text-primary border-primary/20",
  in_progress: "bg-chart-2/15 text-chart-2 border-chart-2/30",
  on_hold: "bg-warning/15 text-warning-foreground border-warning/30",
  completed: "bg-success/15 text-success border-success/30",
  cancelled: "bg-muted text-muted-foreground",
  draft: "bg-muted text-muted-foreground",
};

function FlagshipsPage() {
  return (
    <AppLayout title="Flagship Initiatives">
      <CrudModule
        table="flagships"
        title="Flagship Initiatives"
        description="High-visibility programmes with owner accountability and milestone tracking."
        searchableFields={["title", "owner", "next_milestone"]}
        fields={[
          { name: "title", label: "Initiative", type: "text", required: true },
          { name: "owner", label: "Owner", type: "text" },
          { name: "next_milestone", label: "Next milestone", type: "text" },
          { name: "due_date", label: "Due", type: "date" },
          { name: "progress", label: "Progress (%)", type: "number" },
          { name: "status", label: "Status", type: "select", badge: STATUS_BADGE,
            options: [
              { value: "draft", label: "Draft" },
              { value: "active", label: "Active" },
              { value: "in_progress", label: "In progress" },
              { value: "on_hold", label: "On hold" },
              { value: "completed", label: "Completed" },
              { value: "cancelled", label: "Cancelled" },
            ] },
          { name: "description", label: "Description", type: "textarea", hideInTable: true },
        ]}
      />
    </AppLayout>
  );
}
