import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";

export function MissingCase() {
  return (
    <div className="py-20 text-center">
      <h1 className="font-display text-2xl font-semibold">Case not found</h1>
      <p className="mt-2 text-muted-foreground">This case may have been deleted.</p>
      <Button asChild className="mt-6"><Link to="/cases">Back to case history</Link></Button>
    </div>
  );
}
