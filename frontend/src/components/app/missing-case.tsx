import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";

export function MissingCase() {
  const { t } = useTranslation();
  return (
    <div className="py-20 text-center">
      <h1 className="font-display text-2xl font-semibold">{t("case.missingTitle")}</h1>
      <p className="mt-2 text-muted-foreground">{t("case.missingDescription")}</p>
      <Button asChild className="mt-6">
        <Link to="/cases">{t("case.backToHistory")}</Link>
      </Button>
    </div>
  );
}
