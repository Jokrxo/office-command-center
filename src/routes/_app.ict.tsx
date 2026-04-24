import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { CrudModule } from "@/components/CrudModule";

export const Route = createFileRoute("/_app/ict")({ component: IctPage });

const STATUS_BADGE: Record<string, string> = {
  in_use: "bg-success/15 text-success border-success/30",
  in_storage: "bg-muted text-muted-foreground",
  repair: "bg-warning/15 text-warning-foreground border-warning/30",
  retired: "bg-destructive/15 text-destructive border-destructive/30",
};

function IctPage() {
  return (
    <AppLayout title="ICT Assets">
      <CrudModule
        table="ict_assets"
        title="ICT Asset Register"
        description="Track hardware, assignments, warranty and lifecycle status."
        searchableFields={["asset_tag", "asset_type", "model", "assigned_to", "serial_number"]}
        fields={[
          { name: "asset_tag", label: "Asset tag", type: "text", required: true },
          { name: "asset_type", label: "Type", type: "select", required: true,
            options: [
              { value: "Laptop", label: "Laptop" },
              { value: "Desktop", label: "Desktop" },
              { value: "Monitor", label: "Monitor" },
              { value: "Phone", label: "Phone" },
              { value: "Printer", label: "Printer" },
              { value: "Network", label: "Network" },
              { value: "Other", label: "Other" },
            ] },
          { name: "model", label: "Model", type: "text" },
          { name: "serial_number", label: "Serial #", type: "text", hideInTable: true },
          { name: "assigned_to", label: "Assigned to", type: "text" },
          { name: "status", label: "Status", type: "select", badge: STATUS_BADGE,
            options: [
              { value: "in_use", label: "In use" },
              { value: "in_storage", label: "In storage" },
              { value: "repair", label: "Repair" },
              { value: "retired", label: "Retired" },
            ] },
          { name: "purchase_date", label: "Purchased", type: "date", hideInTable: true },
          { name: "warranty_expires", label: "Warranty", type: "date" },
          { name: "notes", label: "Notes", type: "textarea", hideInTable: true },
        ]}
      />
    </AppLayout>
  );
}
