import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { CrudModule } from "@/components/CrudModule";

export const Route = createFileRoute("/_app/budget")({ component: BudgetPage });

function BudgetPage() {
  return (
    <AppLayout title="Budget">
      <CrudModule
        table="budget_items"
        title="Budget Lines"
        description="Track allocated vs spent across departments and budget periods."
        searchableFields={["category", "department", "period", "description"]}
        fields={[
          { name: "category", label: "Category", type: "text", required: true },
          { name: "department", label: "Department", type: "text" },
          { name: "period", label: "Period", type: "text", required: true, placeholder: "e.g. FY2026 Q1" },
          { name: "allocated", label: "Allocated", type: "number" },
          { name: "spent", label: "Spent", type: "number" },
          { name: "description", label: "Description", type: "textarea", hideInTable: true },
        ]}
      />
    </AppLayout>
  );
}
