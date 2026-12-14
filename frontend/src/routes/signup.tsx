import { createFileRoute } from "@tanstack/react-router";
import { AuthForm } from "@/components/app/auth-form";

export const Route = createFileRoute("/signup")({
  head: () => ({
    meta: [
      { title: "Sign up — PhasalSetu" },
      { name: "description", content: "Sign up to PhasalSetu to monitor wheat leaf diseases across field visits." },
      { property: "og:title", content: "Sign up — PhasalSetu" },
      { property: "og:description", content: "Sign up to PhasalSetu to monitor wheat leaf diseases across field visits." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <AuthForm mode="signup" />,
});
