
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ImagePlus, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ALLOWED_TYPES, MAX_IMAGES } from "@/lib/predict";
import { cn } from "@/lib/utils";

export interface PickedImage {
  file: File;
  preview: string;
}

export function ImageUploader({
  value,
  onChange,
}: {
  value: PickedImage[];
  onChange: (v: PickedImage[]) => void;
}) {
  const { t } = useTranslation();

  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  function add(files: FileList | null) {
    if (!files) return;

    const next = [...value];

    for (const f of Array.from(files)) {
      if (!ALLOWED_TYPES.includes(f.type)) {
        toast.error(
          t("imageUploader.invalidType", { name: f.name })
        );
        continue;
      }

      if (next.length >= MAX_IMAGES) {
        toast.error(
          t("imageUploader.maxImages", { count: MAX_IMAGES })
        );
        break;
      }

      next.push({
        file: f,
        preview: URL.createObjectURL(f),
      });
    }

    onChange(next);
  }

  return (
    <div>
      {/* Compact image upload area */}
      <Button
        type="button"
        variant="ghost"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          add(e.dataTransfer.files);
        }}
        className={cn(
          "h-auto w-full flex-col gap-2 whitespace-normal rounded-xl border-2 border-dashed px-4 py-3 text-center transition-colors [&_svg]:size-5 sm:py-4",
          drag
            ? "border-primary bg-secondary"
            : "border-input bg-muted/50 hover:bg-secondary"
        )}
      >
        <span className="grid size-10 place-items-center rounded-full bg-primary/10 text-primary">
          <ImagePlus className="size-5" />
        </span>

        <span className="text-sm font-semibold">
          {t("imageUploader.dragDrop")}
        </span>

        <span className="text-xs text-muted-foreground">
          {t("imageUploader.imageRequirements", {
            count: value.length,
            max: MAX_IMAGES,
          })}
        </span>
      </Button>

      <input
        ref={input}
        type="file"
        accept={ALLOWED_TYPES.join(",")}
        multiple
        hidden
        aria-label={t("imageUploader.leafImages")}
        onChange={(e) => {
          add(e.target.files);
          e.target.value = "";
        }}
      />

      {/* Image previews */}
      {value.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {value.map((img, i) => (
            <div
              key={img.preview}
              className="group relative aspect-square overflow-hidden rounded-xl border"
            >
              <img
                src={img.preview}
                alt={t("imageUploader.leafAlt", { number: i + 1 })}
                className="size-full object-cover"
              />

              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("imageUploader.removeImage", {
                  number: i + 1,
                })}
                onClick={() => {
                  URL.revokeObjectURL(img.preview);
                  onChange(value.filter((_, j) => j !== i));
                }}
                className="absolute right-1.5 top-1.5 size-7 rounded-full bg-background/90 shadow-soft"
              >
                <X className="size-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
