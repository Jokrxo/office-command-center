import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { CrudModule } from "@/components/CrudModule";

export const Route = createFileRoute("/_app/registers")({ component: RegistersPage });

function RegistersPage() {
  return (
    <AppLayout title="Registers");
}
