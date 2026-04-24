import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { CrudModule } from "@/components/CrudModule";

export const Route = createFileRoute("/_app/claims")({ component: ClaimsPage });

const STATUS_BADGE: Record<string, string> = {
  submitted: "bg-chart-2/15 text-chart-2 border-chart-2/30",
  under_review: "bg-warning/15 text-warning-foreground border-warning/30",
  approved: "bg-success/15 text-success border-success/30",
  rejected: "bg-destructive/15 text-destructive border-destructive/30",
  paid: "bg-primary/10 text-primary border-primary/20",
};

function ClaimsPage() {
  return (
    <AppLayout title="Claims">
      <CrudModule
        table="claims"
        title="Expense & Leave Claims"
        description="Submit, review and approve staff claims with a clear audit trail."
        searchableFields={["claimant", "claim_type", "approver"]}
        fields={[
          { name: "claimant", label: "Claimant", type: "text", required: true },
          { name: "claim_type", label: "Type", type: "select", required: true,
            options: [
              { value: "Expense", label: "Expense" },
              { value: "Travel", label: "Travel" },
              { value: "Leave", label: "Leave" },
              { value: "Allowance", label: "Allowance" },
              { value: "Other", label: "Other" },
            ] },
          { name: "amount", label: "Amount", type: "number" },
          { name: "submitted_on", label: "Submitted", type: "date" },
          { name: "approver", label: "Approver", type: "text" },
          { name: "status", label: "Status", type: "select", badge: STATUS_BADGE,
            options: [
              { value: "submitted", label: "Submitted" },
              { value: "under_review", label: "Under review" },
              { value: "approved", label: "Approved" },
              { value: "rejected", label: "Rejected" },
              { value: "paid", label: "Paid" },
            ] },
          { name: "approved_on", label: "Approved on", type: "date", hideInTable: true },
          { name: "description", label: "Description", type: "textarea", hideInTable: true },
        ]}
      />
    </AppLayout>
  );
}
