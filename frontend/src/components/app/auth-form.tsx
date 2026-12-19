import { useState, type FormEvent, type ComponentProps } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { Sun, Moon, Eye, EyeOff, Wheat, Leaf, MapPin } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { actions } from "@/lib/store";
import { post, setToken } from "@/lib/api";
import { LanguageSwitcher } from "@/components/app/language-switcher";
import { useTheme } from "@/components/app/theme-provider";
import PhoneInput, { isValidPhoneNumber } from "react-phone-number-input";
import "react-phone-number-input/style.css";

interface Auth {
  access_token: string;
  user: {
    id: string;
    username: string | null;
    full_name: string | null;
    email: string | null;
    mobile_number: string | null;
    district: string | null;
  };
}



const NAME_REGEX = /^(?=.{2,120}$)\p{L}+(?:[ .'-]\p{L}+)*$/u;

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const signup = mode === "signup";
  const navigate = useNavigate();
  const { t } = useTranslation();

  const [busy, setBusy] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const darkMode = theme === "dark";
  const [showPassword, setShowPassword] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState<ComponentProps<typeof PhoneInput>["value"]>();

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;

    const fullName = (f["full_name"] ?? "").trim();

    if (!NAME_REGEX.test(fullName)) {
      toast.error(t("auth.invalidName"));
      return;
    }

    if (signup) {
      if (!phoneNumber || !isValidPhoneNumber(phoneNumber)) {
        toast.error(t("auth.invalidMobile"));
        return;
      }
    }
    setBusy(true);

    try {
      const body = signup
        ? {
            full_name: fullName,
            mobile_number: phoneNumber!,
            district: (f["district"] ?? "").trim(),
            password: f["password"] ?? "",
          }
        : {
            full_name: fullName,
            password: f["password"] ?? "",
          };

      const { access_token, user } = await post<Auth>(
        `/auth/${signup ? "register" : "login"}`,
        body,
      );

      setToken(access_token);

      actions.signIn({
        name: user.full_name || "",
        ...(user.mobile_number ? { mobileNumber: user.mobile_number } : {}),
        ...(user.district ? { district: user.district } : {}),
        ...(user.email ? { email: user.email } : {}),
      });

      toast.success(t(signup ? "auth.successSignup" : "auth.successLogin"));

      void navigate({ to: "/dashboard" });
    } catch (err) {
      toast.error((err as Error).message);
      setBusy(false);
    }
  }

  const inputClass = `h-10 rounded-lg ${
    darkMode
      ? "border-white/20 bg-[#344B3B] text-white placeholder:text-white/65 focus-visible:ring-green-300"
      : "border-gray-300 bg-white/90"
  }`;

  return (
    <main
      className={`relative flex min-h-screen w-full items-center justify-center overflow-hidden px-4 py-4 transition-colors duration-300 ${
        darkMode ? "text-white" : "text-[#183b25]"
      }`}
      style={{
        backgroundImage: `
          linear-gradient(
            rgba(10, 28, 14, ${darkMode ? "0.67" : "0.32"}),
            rgba(10, 28, 14, ${darkMode ? "0.72" : "0.38"})
          ),
          url('/images/wheat-background.png')
        `,
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundAttachment: "fixed",
      }}
    >
      {/* Language selector */}
      <div className="absolute left-5 top-5 z-30">
        <LanguageSwitcher />
      </div>

      {/* Theme toggle */}
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={t(darkMode ? "common.switchToLightMode" : "common.switchToDarkMode")}
        className="absolute right-5 top-5 z-30 flex items-center gap-2 rounded-full border border-white/40 bg-black/30 px-4 py-2 text-sm text-white shadow-lg backdrop-blur-md transition hover:bg-black/50"
      >
        {darkMode ? <Sun size={17} /> : <Moon size={17} />}
        {darkMode ? t("auth.lightMode") : t("auth.darkMode")}
      </button>

      {/* Disease labels */}
      <div className="pointer-events-none absolute inset-0 z-[6] hidden xl:block">
        <div className="absolute left-[2%] top-[18%] w-48 rounded-2xl border border-white/40 bg-[#182c12]/70 p-4 text-white shadow-xl backdrop-blur-md">
          <div className="flex items-center gap-2">
            <Leaf size={19} className="text-yellow-300" />
            <span className="font-semibold">{t("auth.yellowRust")}</span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/25">
            <div className="h-full w-2/3 rounded-full bg-yellow-300" />
          </div>
          <p className="mt-2 text-xs text-white/85">{t("auth.yellowRustDescription")}</p>
        </div>

        <div className="absolute bottom-[18%] left-[2%] w-48 rounded-2xl border border-white/40 bg-[#182c12]/70 p-4 text-white shadow-xl backdrop-blur-md">
          <div className="flex items-center gap-2">
            <Leaf size={19} className="text-orange-300" />
            <span className="font-semibold">{t("auth.brownRust")}</span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/25">
            <div className="h-full w-3/4 rounded-full bg-orange-300" />
          </div>
          <p className="mt-2 text-xs text-white/85">{t("auth.brownRustDescription")}</p>
        </div>

        <div className="absolute right-[2%] top-[39%] w-48 rounded-2xl border border-white/40 bg-[#182c12]/70 p-4 text-white shadow-xl backdrop-blur-md">
          <div className="flex items-center gap-2">
            <Wheat size={19} className="text-lime-300" />
            <span className="font-semibold">{t("auth.septoria")}</span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/25">
            <div className="h-full w-3/4 rounded-full bg-lime-300" />
          </div>
          <p className="mt-2 text-xs text-white/85">{t("auth.septoriaDescription")}</p>
        </div>
      </div>

      {/* Central authentication card */}
      <section
        className={`relative z-10 my-auto w-full max-w-[420px] max-h-[calc(100svh-32px)] overflow-y-auto rounded-3xl border p-5 shadow-2xl backdrop-blur-xl transition-colors duration-300 sm:p-6 ${
          darkMode
            ? "border-white/20 bg-[#071F12]/95 text-white shadow-black/40"
            : "border-white/70 bg-[#f8faf1]/90 text-[#183b25]"
        }`}
      >
        {/* Brand */}
        <Link to="/" className="mb-3 flex flex-col items-center">
          <div className="mb-1 flex items-center gap-2">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#075b32] text-white">
              <Wheat size={25} />
            </div>

            <div>
              <h1
                className={`text-2xl font-bold tracking-tight ${
                  darkMode ? "text-white" : "text-[#183b25]"
                }`}
              >
                {t("app.name")}
              </h1>
              <p className={`text-xs ${darkMode ? "text-white/75" : "text-gray-500"}`}>
                {t("app.tagline")}
              </p>
            </div>
          </div>
        </Link>

        {/* Heading */}
        <div className="mb-4 text-center">
          <h2
            className={`text-2xl font-bold tracking-tight sm:text-3xl ${
              darkMode ? "text-white" : "text-[#183b25]"
            }`}
          >
            {signup ? t("auth.createAccount") : t("auth.welcome")}
          </h2>

          <p className={`mt-1.5 text-sm ${darkMode ? "text-white/75" : "text-gray-600"}`}>
            {signup ? t("auth.createDescription") : t("auth.loginDescription")}
          </p>
        </div>

        {/* Authentication form */}
        <form onSubmit={submit} autoComplete="off" className="space-y-3">
          <div>
            <label className="mb-1.5 block text-sm font-medium">{t("auth.fullName")}</label>
            <Input
              name="full_name"
              placeholder={t("auth.fullNamePlaceholder")}
              maxLength={120}
              minLength={2}
              required
              className={inputClass}
              onKeyDown={(e) => {
                if (/[0-9]/.test(e.key)) e.preventDefault();
              }}
              onChange={(e) => {
                e.target.value = e.target.value.replace(/[0-9]/g, "");
              }}
            />
          </div>

          {signup && (
            <>
              <div>
                <label className="mb-1.5 block text-sm font-medium">{t("auth.mobileNumber")}</label>
                <PhoneInput
                  international
                  defaultCountry="IN"
                  countryCallingCodeEditable={false}
                  value={phoneNumber ?? ""}
                  onChange={setPhoneNumber}
                  placeholder={t("auth.mobilePlaceholder")}
                  className="phone-input w-full"
                  numberInputProps={{
                    className: inputClass,
                    onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => {
                      const national = (phoneNumber ?? "").replace(/\D/g, "").slice(2);
                      if (/^[0-9]$/.test(e.key) && national.length >= 10) {
                        e.preventDefault();
                        return;
                      }
                      if (!/[0-9]|Backspace|Delete|ArrowLeft|ArrowRight|Tab/.test(e.key)) {
                        e.preventDefault();
                      }
                    },
                  }}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium">{t("auth.district")}</label>
                <div className="relative">
                  <MapPin
                    size={17}
                    className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 ${
                      darkMode ? "text-white/60" : "text-[#64806a]"
                    }`}
                  />
                  <Input
                    name="district"
                    type="text"
                    placeholder={t("auth.districtPlaceholder")}
                    maxLength={100}
                    minLength={2}
                    required
                    className={`${inputClass} pl-10`}
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="mb-1.5 block text-sm font-medium">{t("auth.password")}</label>

            <div className="relative">
              <Input
                name="password"
                type={showPassword ? "text" : "password"}
                placeholder={t("auth.passwordPlaceholder")}
                required
                {...(signup ? { minLength: 8 } : {})}
                className={`h-10 rounded-lg pr-12 ${
                  darkMode
                    ? "border-white/20 bg-[#344B3B] text-white placeholder:text-white/65 focus-visible:ring-green-300"
                    : "border-gray-300 bg-white/90"
                }`}
              />

              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={t(showPassword ? "auth.hidePassword" : "auth.showPassword")}
                className={`absolute right-3 top-1/2 -translate-y-1/2 ${
                  darkMode ? "text-white/85" : "text-gray-500"
                }`}
              >
                {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            disabled={busy}
            className={`mt-2 h-11 w-full rounded-xl text-base font-semibold text-white shadow-md transition ${
              darkMode ? "bg-[#2F9E35] hover:bg-[#27852E]" : "bg-[#075b32] hover:bg-[#064727]"
            }`}
          >
            {busy ? t("auth.pleaseWait") : signup ? t("auth.createAccount") : t("auth.login")}
          </Button>
        </form>

        {/* Login / signup navigation */}
        <div className="mt-4 text-center text-sm">
          <span className={darkMode ? "text-white/75" : "text-gray-600"}>
            {signup ? t("auth.alreadyAccount") + " " : t("auth.noAccount") + " "}
          </span>

          <Link
            to={signup ? "/login" : "/signup"}
            className={`font-semibold underline-offset-4 hover:underline ${
              darkMode ? "text-[#A8E6A3]" : "text-[#075b32]"
            }`}
          >
            {signup ? t("auth.login") : t("auth.signup")}
          </Link>
        </div>

        {/* Footer */}
        <div
          className={`mt-4 border-t pt-3 text-center text-xs ${
            darkMode ? "border-white/20 text-white/55" : "border-gray-300 text-gray-500"
          }`}
        >
          {t("app.name")} · {t("app.footer")}
        </div>
      </section>
    </main>
  );
}
