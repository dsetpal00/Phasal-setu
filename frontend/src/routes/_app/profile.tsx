
import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  UserRound,
  Camera,
  X,
  MapPin,
  Pencil,
  Phone,
  Save,
  Moon,
  Sun,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { actions, useStore } from "@/lib/store";
import { api } from "@/lib/api";
import { useTheme } from "@/components/app/theme-provider";
import { LanguageSwitcher } from "@/components/app/language-switcher";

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

const DISTRICTS = [
  "Agra", "Ahmedabad", "Ajmer", "Aligarh", "Allahabad", "Amravati",
  "Amritsar", "Anand", "Aurangabad", "Bengaluru", "Bhopal", "Bikaner",
  "Bilaspur", "Chandigarh", "Chennai", "Coimbatore", "Cuttack",
  "Dehradun", "Delhi", "Dhanbad", "Dhar", "Durg", "Faridabad",
  "Gandhinagar", "Ghaziabad", "Gorakhpur", "Gurugram", "Gwalior",
  "Haridwar", "Hisar", "Hyderabad", "Indore", "Jabalpur", "Jaipur",
  "Jalandhar", "Jammu", "Jamnagar", "Jodhpur", "Kanpur", "Karnal",
  "Kochi", "Kolhapur", "Kolkata", "Kota", "Lucknow", "Ludhiana",
  "Madurai", "Meerut", "Mumbai", "Mysuru", "Nagpur", "Nashik",
  "Noida", "Patiala", "Patna", "Pune", "Raipur", "Rajkot",
  "Ranchi", "Rohtak", "Sagar", "Satna", "Shimla", "Surat",
  "Thane", "Udaipur", "Ujjain", "Vadodara", "Varanasi", "Visakhapatnam",
];

interface ProfileData {
  id?: string;
  full_name: string | null;
  mobile_number: string | null;
  district: string | null;
}

function Profile() {
  const { t } = useTranslation();
  const farmer = useStore((s) => s.farmer);
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  const initialProfile = {
    name: farmer?.name ?? "",
    mobileNumber: farmer?.mobileNumber ?? "",
    district: farmer?.district ?? "",
  };

  const hasExistingProfile = Boolean(
    initialProfile.name ||
    initialProfile.mobileNumber ||
    initialProfile.district
  );

  const [f, setF] = useState(initialProfile);
  const [savedF, setSavedF] = useState(initialProfile);

  const [photo, setPhoto] = useState<string | null>(null);
  const [savedPhoto, setSavedPhoto] = useState<string | null>(null);

  const [hasSavedProfile, setHasSavedProfile] = useState(hasExistingProfile);
  const [isEditing, setIsEditing] = useState(!hasExistingProfile);
  const [busy, setBusy] = useState(false);

  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (photo?.startsWith("blob:")) {
        URL.revokeObjectURL(photo);
      }
    };
  }, [photo]);

  function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];

    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error(t("profile.photoTypeError"));
      e.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error(t("profile.photoSizeError"));
      e.target.value = "";
      return;
    }

    setPhoto(URL.createObjectURL(file));
    e.target.value = "";
  }

  function removePhoto() {
    setPhoto(null);

    if (fileInput.current) {
      fileInput.current.value = "";
    }
  }

  function updateField(
    field: keyof typeof f,
    value: string
  ) {
    setF((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  async function saveProfile(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const fullName = f.name.trim();
    const mobileNumber = f.mobileNumber.replace(/\D/g, "");
    const district = f.district.trim();

    if (fullName.length < 2) {
      toast.error(t("profile.nameRequired"));
      return;
    }

    if (!/^[6-9]\d{9}$/.test(mobileNumber)) {
      toast.error(t("profile.mobileInvalid"));
      return;
    }

    if (district.length < 2) {
      toast.error(t("profile.districtRequired"));
      return;
    }

    setBusy(true);

    try {
      const updated = await api<ProfileData>("/users/me", {
        method: "PATCH",
        body: JSON.stringify({
          full_name: fullName,
          mobile_number: mobileNumber,
          district,
        }),
      });

      const nextProfile = {
        name: updated.full_name ?? fullName,
        mobileNumber: updated.mobile_number ?? mobileNumber,
        district: updated.district ?? district,
      };

      actions.updateFarmer(nextProfile);

      setF(nextProfile);
      setSavedF(nextProfile);
      setSavedPhoto(photo);
      setHasSavedProfile(true);
      setIsEditing(false);

      toast.success(t("profile.saveSuccess"));
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("profile.saveError")
      );
    } finally {
      setBusy(false);
    }
  }

  function editProfile() {
    setF(savedF);
    setPhoto(savedPhoto);
    setIsEditing(true);
  }

  function cancelEditing() {
    setF(savedF);
    setPhoto(savedPhoto);
    setIsEditing(false);
  }

  const filteredDistricts = DISTRICTS.filter((district) =>
    district.toLowerCase().includes(f.district.toLowerCase())
  );

  const cardClass = isDark
    ? "border-[#294a34] bg-[#10251a]/95"
    : "border-[#dce8dc] bg-white/95";

  const headingClass = isDark ? "text-[#e2eee4]" : "text-[#173d26]";
  const bodyClass = isDark ? "text-[#b8cbbc]" : "text-[#526354]";
  const mutedClass = isDark ? "text-[#a4b9a9]" : "text-[#68786b]";
  const dividerClass = isDark ? "border-[#36533d]" : "border-[#e5ece4]";
  const labelClass = isDark ? "text-[#cde2d0]" : "text-[#263b2d]";

  const fieldClass = isDark
    ? "border-[#365b43] bg-[#142d20] text-[#e5eee6] placeholder:text-[#8da495] focus-visible:ring-[#75b984]"
    : "border-[#d9e1d8] bg-white text-[#263b2d] focus-visible:ring-[#43834b]";

  return (
    <div
      className={`relative isolate min-h-screen w-full overflow-hidden transition-colors duration-300 ${
        isDark ? "bg-[#091a10]" : "bg-[#edf3e9]"
      }`}
    >
      {/* Wheat field background */}
      <div
        className="pointer-events-none absolute inset-0 -z-20 bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: "url('/images/wheat-background.png')",
        }}
      />

      {/* Theme overlay */}
      <div
        className={`pointer-events-none absolute inset-0 -z-10 backdrop-blur-[1px] transition-colors duration-300 ${
          isDark ? "bg-[#07130b]/85" : "bg-[#f1f7ef]/85"
        }`}
      />

      {/* Main content */}
      <main className="relative z-10 flex min-h-screen w-full justify-center px-4 py-5 sm:px-6 sm:py-7">
        <div className="w-full max-w-5xl">

          {/* Page heading and controls */}
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h1
                className={`text-2xl font-bold tracking-tight sm:text-3xl ${headingClass}`}
              >
                {t("profile.title")}
              </h1>

              <p className={`mt-1 text-sm sm:text-base ${bodyClass}`}>
                {t("profile.subtitle")}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <LanguageSwitcher />

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={
                  isDark
                    ? t("common.switchToLightMode")
                    : t("common.switchToDarkMode")
                }
                title={
                  isDark
                    ? t("common.switchToLightMode")
                    : t("common.switchToDarkMode")
                }
                className={`flex size-10 shrink-0 items-center justify-center rounded-full border shadow-sm transition hover:scale-105 ${
                  isDark
                    ? "border-[#45624b] bg-[#183523] text-[#f2d58b] hover:bg-[#254630]"
                    : "border-[#d9e1d8] bg-white text-[#173d29] hover:bg-[#edf5ed]"
                }`}
              >
                {isDark ? <Sun size={20} /> : <Moon size={20} />}
              </button>
            </div>
          </div>

          {/* Farmer information card */}
          <section
            className={`overflow-hidden rounded-2xl border shadow-xl transition-colors duration-300 ${cardClass} ${
              isDark ? "shadow-black/20" : "shadow-[#173d26]/10"
            }`}
          >
            {/* Card heading */}
            <div
              className={`flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 sm:px-7 ${dividerClass}`}
            >
              <div>
                <h2 className={`text-lg font-bold sm:text-xl ${headingClass}`}>
                  {t("profile.farmerInformation")}
                </h2>

                <p className={`mt-1 text-sm ${mutedClass}`}>
                  {isEditing
                    ? t("profile.editSubtitle")
                    : t("profile.savedSubtitle")}
                </p>
              </div>

              {!isEditing && hasSavedProfile && (
                <Button
                  type="button"
                  onClick={editProfile}
                  className="h-10 bg-[#075b35] px-5 font-semibold text-white shadow-sm transition hover:bg-[#064a2c]"
                >
                  <Pencil className="mr-2 size-4" />
                  {t("profile.edit")}
                </Button>
              )}
            </div>

            {/* Saved profile view */}
            {!isEditing && (
              <div className="p-5 sm:p-7">
                <div className="flex flex-col gap-6 sm:flex-row sm:items-center">

                  <div
                    className={`flex shrink-0 justify-center sm:w-52 sm:border-r sm:pr-6 ${
                      isDark
                        ? "sm:border-[#36533d]"
                        : "sm:border-[#e5ece4]"
                    }`}
                  >
                    <div
                      className={`flex size-28 items-center justify-center overflow-hidden rounded-full border-4 shadow-sm ${
                        isDark
                          ? "border-[#365b43] bg-[#193b27]"
                          : "border-[#e5efe5] bg-[#edf5e9]"
                      }`}
                    >
                      {savedPhoto ? (
                        <img
                          src={savedPhoto}
                          alt={t("profile.photoPreview")}
                          className="size-full object-cover"
                        />
                      ) : (
                        <UserRound
                          className={`size-14 ${
                            isDark
                              ? "text-[#91c99b]"
                              : "text-[#397c58]"
                          }`}
                        />
                      )}
                    </div>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="grid gap-3">

                      <div
                        className={`grid grid-cols-1 gap-1 border-b pb-3 sm:grid-cols-[190px_minmax(0,1fr)] sm:items-center ${dividerClass}`}
                      >
                        <div
                          className={`flex items-center gap-2 font-semibold ${
                            isDark
                              ? "text-[#a9d6b0]"
                              : "text-[#245b35]"
                          }`}
                        >
                          <UserRound size={17} />
                          {t("profile.fullName")}
                        </div>

                        <p
                          className={`break-words text-sm sm:text-base ${headingClass}`}
                        >
                          {savedF.name}
                        </p>
                      </div>

                      <div
                        className={`grid grid-cols-1 gap-1 border-b pb-3 sm:grid-cols-[190px_minmax(0,1fr)] sm:items-center ${dividerClass}`}
                      >
                        <div
                          className={`flex items-center gap-2 font-semibold ${
                            isDark
                              ? "text-[#a9d6b0]"
                              : "text-[#245b35]"
                          }`}
                        >
                          <Phone size={17} />
                          {t("profile.mobileNumber")}
                        </div>

                        <p
                          className={`break-all text-sm sm:text-base ${headingClass}`}
                        >
                          {savedF.mobileNumber}
                        </p>
                      </div>

                      <div className="grid grid-cols-1 gap-1 sm:grid-cols-[190px_minmax(0,1fr)] sm:items-center">
                        <div
                          className={`flex items-center gap-2 font-semibold ${
                            isDark
                              ? "text-[#a9d6b0]"
                              : "text-[#245b35]"
                          }`}
                        >
                          <MapPin size={17} />
                          {t("profile.district")}
                        </div>

                        <p className={`text-sm sm:text-base ${headingClass}`}>
                          {savedF.district || (
                            <span className={`italic ${mutedClass}`}>
                              {t("profile.notAdded")}
                            </span>
                          )}
                        </p>
                      </div>

                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Edit profile form */}
            {isEditing && (
              <div className="p-5 sm:px-7 sm:py-6">
                <form onSubmit={saveProfile}>

                  {/* Profile photo */}
                  <div
                    className={`mb-5 flex flex-col items-center gap-3 border-b pb-5 sm:flex-row ${dividerClass}`}
                  >
                    <div className="relative">
                      <div
                        className={`flex size-24 items-center justify-center overflow-hidden rounded-full border-4 shadow-sm ${
                          isDark
                            ? "border-[#365b43] bg-[#193b27]"
                            : "border-[#e5efe5] bg-[#edf5e9]"
                        }`}
                      >
                        {photo ? (
                          <img
                            src={photo}
                            alt={t("profile.photoPreview")}
                            className="size-full object-cover"
                          />
                        ) : (
                          <UserRound
                            className={`size-12 ${
                              isDark
                                ? "text-[#91c99b]"
                                : "text-[#397c58]"
                            }`}
                          />
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => fileInput.current?.click()}
                        aria-label={t("profile.uploadPhoto")}
                        className="absolute bottom-0 right-0 flex size-9 items-center justify-center rounded-full border-2 border-white bg-[#075b35] text-white shadow-md transition hover:bg-[#064a2c]"
                      >
                        <Camera size={17} />
                      </button>
                    </div>

                    <div className="text-center sm:ml-3 sm:text-left">
                      <h3 className={`font-semibold ${headingClass}`}>
                        {t("profile.photo")}
                      </h3>

                      <p className={`mt-1 text-xs ${mutedClass}`}>
                        {t("profile.choosePhotoDescription")}
                      </p>

                      <div className="mt-2 flex items-center justify-center gap-2 sm:justify-start">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => fileInput.current?.click()}
                          className={`${
                            isDark
                              ? "border-[#46644d] bg-[#193b27] text-[#cde2d0] hover:bg-[#254630] hover:text-white"
                              : "border-[#b9cdbb] text-[#245b35] hover:bg-[#edf5e9]"
                          }`}
                        >
                          <Camera className="mr-2 size-4" />
                          {photo
                            ? t("profile.changePhoto")
                            : t("profile.uploadPhoto")}
                        </Button>

                        {photo && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={removePhoto}
                            className="text-red-500 hover:bg-red-500/10 hover:text-red-600"
                          >
                            <X className="mr-1 size-4" />
                            {t("common.remove")}
                          </Button>
                        )}
                      </div>

                      <p className={`mt-2 text-xs ${mutedClass}`}>
                        {t("profile.photoHint")}
                      </p>
                    </div>

                    <input
                      ref={fileInput}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      hidden
                      onChange={handlePhotoChange}
                      aria-label={t("profile.choosePhoto")}
                    />
                  </div>

                  {/* Personal information */}
                  <div className="space-y-4">

                    <div className="space-y-1.5">
                      <Label
                        htmlFor="p-name"
                        className={`font-semibold ${labelClass}`}
                      >
                        {t("profile.fullName")}
                      </Label>

                      <Input
                        id="p-name"
                        value={f.name}
                        onChange={(e) =>
                          updateField("name", e.target.value)
                        }
                        placeholder={t("profile.namePlaceholder")}
                        required
                        className={`h-11 ${fieldClass}`}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label
                        htmlFor="p-mobile"
                        className={`font-semibold ${labelClass}`}
                      >
                        {t("profile.mobileNumber")}
                      </Label>

                      <Input
                        id="p-mobile"
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={f.mobileNumber}
                        onChange={(e) =>
                          updateField(
                            "mobileNumber",
                            e.target.value.replace(/\D/g, "").slice(0, 10)
                          )
                        }
                        placeholder={t("profile.mobilePlaceholder")}
                        required
                        className={`h-11 ${fieldClass}`}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <Label
                        htmlFor="p-district"
                        className={`flex items-center gap-2 font-semibold ${labelClass}`}
                      >
                        <MapPin
                          size={15}
                          className={
                            isDark
                              ? "text-[#91c99b]"
                              : "text-[#43834b]"
                          }
                        />
                        {t("profile.district")}
                      </Label>

                      <Input
                        id="p-district"
                        list="profile-districts"
                        value={f.district}
                        onChange={(e) =>
                          updateField("district", e.target.value)
                        }
                        placeholder={t("profile.districtPlaceholder")}
                        autoComplete="off"
                        required
                        className={`h-11 ${fieldClass}`}
                      />

                      <datalist id="profile-districts">
                        {filteredDistricts.map((district) => (
                          <option key={district} value={district} />
                        ))}
                      </datalist>

                      <p className={`text-xs ${mutedClass}`}>
                        {t("profile.districtHint")}
                      </p>
                    </div>
                  </div>

                  {/* Form actions */}
                  <div
                    className={`mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-4 ${dividerClass}`}
                  >
                    {hasSavedProfile ? (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={cancelEditing}
                        disabled={busy}
                        className={`${
                          isDark
                            ? "border-[#46644d] bg-[#193b27] text-[#cde2d0] hover:bg-[#254630] hover:text-white"
                            : "border-[#b9cdbb] text-[#245b35] hover:bg-[#edf5e9]"
                        }`}
                      >
                        {t("common.cancel")}
                      </Button>
                    ) : (
                      <span />
                    )}

                    <Button
                      type="submit"
                      disabled={busy}
                      className="h-11 bg-[#075b35] px-8 font-semibold text-white shadow-sm transition hover:bg-[#064a2c]"
                    >
                      <Save className="mr-2 size-4" />
                      {busy
                        ? t("common.saving")
                        : t("profile.save")}
                    </Button>
                  </div>

                </form>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
