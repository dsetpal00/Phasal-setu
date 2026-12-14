import { createFileRoute } from "@tanstack/react-router";
import { AuthForm } from "@/components/app/auth-form";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Log in — PhasalSetu" },
      { name: "description", content: "Log in to PhasalSetu to monitor wheat leaf diseases across field visits." },
      { property: "og:title", content: "Log in — PhasalSetu" },
      { property: "og:description", content: "Log in to PhasalSetu to monitor wheat leaf diseases across field visits." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <AuthForm mode="login" />,
});
