import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { CrudModule } from "@/components/CrudModule";

export const Route = createFileRoute("/_app/objectives")({ component: ObjectivesPage });

const STATUS_BADGE: Record<string, string> = {
  active: "bg-primary/10 text-primary border-primary/20",
  in_progress: "bg-chart-2/15 text-chart-2 border-chart-2/30",
  on_hold: "bg-warning/15 text-warning-foreground border-warning/30",
  completed: "bg-success/15 text-success border-success/30",
  cancelled: "bg-muted text-muted-foreground",
  draft: "bg-muted text-muted-foreground",
};

function ObjectivesPage() {
  return (
    <AppLayout title="Objectives">
      <CrudModule
        table="objectives"
        title="Strategic Objectives"
        description="Track organisational goals, owners and progress toward target dates."
        searchableFields={["title", "owner", "department"]}
        fields={[
          { name: "title", label: "Objective", type: "text", required: true },
          { name: "owner", label: "Owner", type: "text" },
          { name: "department", label: "Department", type: "text" },
          { name: "target_date", label: "Target date", type: "date" },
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
