import { createFileRoute } from "@tanstack/react-router";
import { AppLayout } from "@/components/AppLayout";
import { CrudModule } from "@/components/CrudModule";

export const Route = createFileRoute("/_app/meetings")({ component: MeetingsPage });

function MeetingsPage() {
  return (
    <AppLayout title="Meetings">
      <CrudModule
        table="meetings"
        title="Meetings & Minutes"
        description="Schedule meetings, capture agendas and record minutes for the team."
        searchableFields={["title", "organizer", "location"]}
        defaultSort={{ column: "meeting_at", ascending: false }}
        fields={[
          { name: "title", label: "Title", type: "text", required: true },
          { name: "meeting_at", label: "Date & time", type: "datetime", required: true },
          { name: "location", label: "Location", type: "text", placeholder: "Boardroom / Teams" },
          { name: "organizer", label: "Organiser", type: "text" },
          { name: "agenda", label: "Agenda", type: "textarea", hideInTable: true },
          { name: "minutes", label: "Minutes", type: "textarea", hideInTable: true },
        ]}
      />
    </AppLayout>
  );
}
