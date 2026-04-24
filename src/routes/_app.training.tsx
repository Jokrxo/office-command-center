import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { CrudModule } from "@/components/CrudModule";

export const Route = createFileRoute("/_app/training")({ component: TrainingPage });

const STATUS_BADGE: Record<string, string> = {
  active: "bg-primary/10 text-primary border-primary/20",
  in_progress: "bg-chart-2/15 text-chart-2",
  completed: "bg-success/15 text-success border-success/30",
  cancelled: "bg-muted text-muted-foreground",
};

function TrainingPage() {
  return (
    <AppLayout title="Training">
      <CrudModule
        table="training"
        title="Training & Certifications"
        description="Maintain a register of staff training, certifications and renewal dates."
        searchableFields={["employee", "course", "provider"]}
        fields={[
          { name: "employee", label: "Employee", type: "text", required: true },
          { name: "course", label: "Course", type: "text", required: true },
          { name: "provider", label: "Provider", type: "text" },
          { name: "training_date", label: "Date", type: "date" },
          { name: "expires_on", label: "Expires", type: "date" },
          { name: "status", label: "Status", type: "select", badge: STATUS_BADGE,
            options: [
              { value: "active", label: "Active" },
              { value: "in_progress", label: "In progress" },
              { value: "completed", label: "Completed" },
              { value: "cancelled", label: "Cancelled" },
            ] },
          { name: "certificate_url", label: "Certificate URL", type: "text", hideInTable: true },
          { name: "notes", label: "Notes", type: "textarea", hideInTable: true },
        ]}
      />
    </AppLayout>
  );
}
