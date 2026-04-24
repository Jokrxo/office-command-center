import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { CrudModule } from "@/components/CrudModule";

export const Route = createFileRoute("/_app/credentials")({ component: CredentialsPage });

function CredentialsPage() {
  return (
    <AppLayout title="Credentials">
      <CrudModule
        table="credentials"
        title="Credentials Register"
        description="Track ownership and rotation of system access — store passwords in a vault, not here."
        searchableFields={["system_name", "owner", "category"]}
        fields={[
          { name: "system_name", label: "System", type: "text", required: true },
          { name: "category", label: "Category", type: "select",
            options: [
              { value: "SaaS", label: "SaaS" },
              { value: "Infrastructure", label: "Infrastructure" },
              { value: "Database", label: "Database" },
              { value: "Network", label: "Network" },
              { value: "Internal", label: "Internal app" },
            ] },
          { name: "username", label: "Username", type: "text" },
          { name: "owner", label: "Owner", type: "text" },
          { name: "last_rotated", label: "Last rotated", type: "date" },
          { name: "notes", label: "Notes", type: "textarea", hideInTable: true },
        ]}
      />
    </AppLayout>
  );
}
