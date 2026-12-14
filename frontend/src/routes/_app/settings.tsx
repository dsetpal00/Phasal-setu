import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { PageHeader, Panel } from "@/components/app/page-header";
import { actions } from "@/lib/store";

export const Route = createFileRoute("/_app/settings")({
  head: () => ({
    meta: [
      { title: "Settings — PhasalSetu" },
      { name: "description", content: "PhasalSetu app settings." },
      { property: "og:title", content: "Settings — PhasalSetu" },
      { property: "og:description", content: "PhasalSetu app settings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const [reminders, setReminders] = useState(true);
  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title="Settings" description="Preferences for this device." />
      <Panel className="flex items-center justify-between gap-4">
        <div><p className="font-medium">Weekly visit reminder</p><p className="text-sm text-muted-foreground">Remind me to photograph my fields every 7 days.</p></div>
        <Switch checked={reminders} onCheckedChange={setReminders} aria-label="Weekly visit reminder" />
      </Panel>
      <Panel>
        <p className="font-medium">AI model</p>
        <p className="text-sm text-muted-foreground">Currently using simulated demo results. The trained wheat disease model will be connected here.</p>
      </Panel>
      <Panel className="flex items-center justify-between gap-4">
        <div><p className="font-medium">Reset demo data</p><p className="text-sm text-muted-foreground">Restore the sample cases and remove your own.</p></div>
        <Button variant="outline" onClick={() => { actions.resetDemo(); toast.success("Demo data restored"); }}>Reset</Button>
      </Panel>
    </div>
  );
}
