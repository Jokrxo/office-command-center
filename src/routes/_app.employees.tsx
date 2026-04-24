import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { CrudModule } from "@/components/CrudModule";

export const Route = createFileRoute("/_app/employees")({ component: EmployeesPage });

const STATUS_BADGE: Record<string, string> = {
  active: "bg-success/15 text-success border-success/30",
  on_leave: "bg-warning/15 text-warning-foreground border-warning/30",
  inactive: "bg-muted text-muted-foreground",
};

function EmployeesPage() {
  return (
    <AppLayout title="Employees">
      <CrudModule
        table="employees"
        title="Employee Directory"
        description="Maintain the staff directory with departments, managers and contact details."
        searchableFields={["full_name", "email", "job_title", "department", "manager"]}
        defaultSort={{ column: "full_name", ascending: true }}
        fields={[
          { name: "full_name", label: "Full name", type: "text", required: true },
          { name: "email", label: "Email", type: "text" },
          { name: "job_title", label: "Job title", type: "text" },
          { name: "department", label: "Department", type: "text" },
          { name: "manager", label: "Manager", type: "text" },
          { name: "phone", label: "Phone", type: "text", hideInTable: true },
          { name: "start_date", label: "Start date", type: "date", hideInTable: true },
          { name: "status", label: "Status", type: "select", badge: STATUS_BADGE,
            options: [
              { value: "active", label: "Active" },
              { value: "on_leave", label: "On leave" },
              { value: "inactive", label: "Inactive" },
            ] },
        ]}
      />
    </AppLayout>
  );
}
