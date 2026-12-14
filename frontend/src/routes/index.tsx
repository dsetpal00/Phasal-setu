import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Camera, FolderPlus, GitCompare, History, LineChart, ScanSearch, ShieldCheck, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/app/logo";
import { DISEASES, DISEASE_ORDER } from "@/lib/diseases";
import hero from "@/assets/hero.jpg.asset.json";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "PhasalSetu — AI wheat disease monitoring for farmers" },
      { name: "description", content: "Photograph wheat leaves on every field visit. PhasalSetu detects rust and Septoria and tracks how disease changes over time." },
      { property: "og:title", content: "PhasalSetu — AI wheat disease monitoring" },
      { property: "og:description", content: "Multi-image, multi-visit wheat leaf disease monitoring for farmers." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

const FEATURES = [
  { Icon: Camera, title: "Multi-image checks", text: "Upload 1–4 leaf photos per visit for a more reliable assessment than a single picture." },
  { Icon: History, title: "Longitudinal tracking", text: "Every visit is saved to a case, building a timeline of your field's health." },
  { Icon: GitCompare, title: "Visit comparison", text: "See previous and latest leaves side by side, and whether disease is stable or progressing." },
  { Icon: BookOpen, title: "Practical guidance", text: "General management advice for each disease, with trusted sources." },
];

const STEPS = [
  { Icon: FolderPlus, title: "Create a case", text: "Add your field, variety and sowing date." },
  { Icon: Camera, title: "Upload leaf photos", text: "Take 1–4 clear photos of wheat leaves." },
  { Icon: ScanSearch, title: "Get an assessment", text: "AI classifies the leaves and shows confidence." },
  { Icon: LineChart, title: "Revisit & compare", text: "Add visits over weeks and watch the trend." },
];

function Landing() {
  return (
    <div className="bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          <Button asChild variant="ghost"><Link to="/login">Log in</Link></Button>
          <Button asChild><Link to="/signup">Get started</Link></Button>
        </nav>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-8 lg:grid-cols-2 lg:pt-16">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-secondary-foreground">
            <ShieldCheck className="size-3.5" /> AI-based wheat leaf disease monitoring
          </span>
          <h1 className="mt-5 font-display text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
            Catch wheat disease early. <span className="text-primary">Follow it visit by visit.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">
            PhasalSetu helps farmers photograph wheat leaves, identify Yellow Rust, Brown Rust and Septoria,
            and see how their crop changes across repeated field visits.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg"><Link to="/signup">Get started <ArrowRight /></Link></Button>
            <Button asChild size="lg" variant="outline"><Link to="/login">I already have an account</Link></Button>
          </div>
        </div>
        <div className="relative">
          <img src={hero.url} alt="Wheat field at sunrise" fetchPriority="high" className="aspect-[4/3] w-full rounded-3xl object-cover shadow-soft" />
          <div className="absolute -bottom-6 left-6 right-6 rounded-2xl border bg-card/95 p-4 shadow-soft backdrop-blur sm:left-auto sm:w-72">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Latest visit · Demo</p>
            <p className="mt-1 font-semibold">Yellow Rust · 91% confidence</p>
            <p className="text-sm text-destructive">Progressing since last visit</p>
          </div>
        </div>
      </section>

      <section className="border-y bg-muted/50 py-16">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="font-display text-3xl font-semibold">Built for real field monitoring</h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">Disease rarely shows up in one photo or one day. PhasalSetu looks at several leaves and several visits.</p>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(({ Icon, title, text }) => (
              <div key={title} className="rounded-2xl border bg-card p-6 shadow-soft">
                <span className="grid size-11 place-items-center rounded-xl bg-secondary text-primary"><Icon className="size-5" /></span>
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="font-display text-3xl font-semibold">How it works</h2>
        <ol className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ Icon, title, text }, i) => (
            <li key={title} className="relative rounded-2xl border p-6">
              <span className="text-xs font-bold text-primary">STEP {i + 1}</span>
              <Icon className="mt-3 size-6 text-primary" />
              <h3 className="mt-3 font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="bg-sidebar py-16 text-sidebar-foreground">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="font-display text-3xl font-semibold">Four categories the AI recognises</h2>
          <p className="mt-2 max-w-2xl text-sidebar-foreground/70">An image classification model compares leaf patterns — colour, pustule shape and lesion texture — to tell these apart.</p>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {DISEASE_ORDER.map((id) => {
              const d = DISEASES[id];
              return (
                <div key={id} className="overflow-hidden rounded-2xl bg-sidebar-accent">
                  <img src={d.image} alt={`${d.name} wheat leaf`} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                  <div className="p-4">
                    <h3 className="font-semibold">{d.name}</h3>
                    <p className="mt-1 text-sm text-sidebar-foreground/70">{d.short}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16 text-center">
        <h2 className="font-display text-3xl font-semibold">Start your first monitoring case</h2>
        <p className="mx-auto mt-2 max-w-xl text-muted-foreground">It takes a minute to set up a field and upload your first leaf photos.</p>
        <Button asChild size="lg" className="mt-6"><Link to="/signup">Get started <ArrowRight /></Link></Button>
      </section>

      <footer className="border-t py-8 text-center text-sm text-muted-foreground">
        © 2026 PhasalSetu · Results are advisory. Always consult local agriculture experts.
      </footer>
    </div>
  );
}
