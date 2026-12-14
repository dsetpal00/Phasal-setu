import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PageHeader, Panel } from "@/components/app/page-header";
import { actions, useStore } from "@/lib/store";

export const Route = createFileRoute("/_app/profile")({
  head: () => ({
    meta: [
      { title: "Profile — PhasalSetu" },
      { name: "description", content: "Your PhasalSetu farmer profile." },
      { property: "og:title", content: "Profile — PhasalSetu" },
      { property: "og:description", content: "Your PhasalSetu farmer profile." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Profile,
});

function Profile() {
  const farmer = useStore((s) => s.farmer);
  const [f, setF] = useState({ name: farmer?.name ?? "", email: farmer?.email ?? "", village: farmer?.village ?? "" });
  return (
    <div className="max-w-2xl">
      <PageHeader title="Profile" description="Your farmer details." />
      <Panel>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); actions.updateFarmer({ name: f.name, email: f.email, ...(f.village ? { village: f.village } : {}) }); toast.success("Profile updated"); }}>
          <div className="space-y-1.5"><Label htmlFor="p-name">Farmer name</Label><Input id="p-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          <div className="space-y-1.5"><Label htmlFor="p-email">Email</Label><Input id="p-email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
          <div className="space-y-1.5"><Label htmlFor="p-village">Village / District</Label><Input id="p-village" value={f.village} onChange={(e) => setF({ ...f, village: e.target.value })} /></div>
          <Button type="submit">Save profile</Button>
        </form>
      </Panel>
    </div>
  );
}
