import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { CrudModule } from "@/components/CrudModule";

export const Route = createFileRoute("/_app/registers")({ component: RegistersPage });

function RegistersPage() {
  return (
    <AppLayout title="Registers">
      <CrudModule
        table="registers"
        title="Office Registers"
        description="A flexible log for any register your office maintains — visitors, gifts, incidents, contracts."
        searchableFields={["register_name", "entry_title", "reference_no"]}
        defaultSort={{ column: "entry_date", ascending: false }}
        fields={[
          { name: "register_name", label: "Register", type: "select", required: true,
            options: [
              { value: "Visitors", label: "Visitors" },
              { value: "Gifts & Hospitality", label: "Gifts & Hospitality" },
              { value: "Incidents", label: "Incidents" },
              { value: "Contracts", label: "Contracts" },
              { value: "Risk", label: "Risk" },
              { value: "Conflict of Interest", label: "Conflict of Interest" },
              { value: "Correspondence", label: "Correspondence" },
            ] },
          { name: "entry_title", label: "Entry", type: "text", required: true },
          { name: "reference_no", label: "Reference #", type: "text" },
          { name: "entry_date", label: "Date", type: "date" },
          { name: "description", label: "Description", type: "textarea", hideInTable: true },
        ]}
      />
    </AppLayout>
  );
}
