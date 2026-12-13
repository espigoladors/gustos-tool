"use client";

import { useState, useRef, useCallback } from "react";
import { useFormContext } from "react-hook-form";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { AlertCircle, Camera, X, ImagePlus, MessageSquare, RotateCcw } from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { QuantificationFormData } from "@/lib/schemas/quantification";
import { validateFile } from "@/lib/storage/file-validation";

const MAX_PHOTOS = 5;

export type ExistingPhoto = {
  storage_path: string;
  url: string;
  file_name: string | null;
};

export function ObservationsStep({
  photos,
  onPhotosChange,
  existingPhotos = [],
  photosToRemove = [],
  onToggleRemoveExistingPhoto,
}: {
  photos: File[];
  onPhotosChange: (photos: File[]) => void;
  existingPhotos?: ExistingPhoto[];
  photosToRemove?: string[];
  onToggleRemoveExistingPhoto?: (storagePath: string) => void;
}) {
  const t = useTranslations();
  const { register } = useFormContext<QuantificationFormData>();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [previews, setPreviews] = useState<string[]>(() =>
    photos.map((file) => URL.createObjectURL(file))
  );
  // Feedback persistente de la última selección: archivos rechazados y por qué
  // (formato, tamaño, límite de fotos). Los toasts desaparecen; esto queda
  // visible en la card hasta que el usuario lo cierra o vuelve a añadir.
  const [rejected, setRejected] = useState<{ name: string; reason: string }[]>([]);

  const remainingExisting = existingPhotos.filter(
    (p) => !photosToRemove.includes(p.storage_path)
  ).length;
  const totalPhotos = remainingExisting + photos.length;

  const addFiles = useCallback(
    (files: FileList | File[]) => {
      const fileArray = Array.from(files);
      const remaining = MAX_PHOTOS - totalPhotos;
      const newRejected: { name: string; reason: string }[] = [];

      if (remaining <= 0) {
        toast.warning(t("common.max_photos", { max: MAX_PHOTOS }));
        setRejected(
          fileArray.map((f) => ({
            name: f.name,
            reason: t("common.max_photos", { max: MAX_PHOTOS }),
          }))
        );
        return;
      }

      // Validación previa (tipo + tamaño) unificada: avisa ANTES de añadir/subir,
      // con el nombre del archivo y el motivo concreto.
      const valid: File[] = [];
      for (const f of fileArray) {
        const err = validateFile(f, "photo");
        if (err) {
          const reason = t(err.key, err.values);
          newRejected.push({ name: f.name, reason });
          toast.error(`${f.name} — ${reason}`);
          continue;
        }
        valid.push(f);
      }

      // Archivos válidos que no caben por el límite de 5 fotos.
      for (const f of valid.slice(remaining)) {
        newRejected.push({
          name: f.name,
          reason: t("common.max_photos", { max: MAX_PHOTOS }),
        });
      }
      if (valid.length > remaining) {
        toast.warning(t("common.max_photos", { max: MAX_PHOTOS }));
      }

      setRejected(newRejected);
      const toAdd = valid.slice(0, remaining);
      if (toAdd.length === 0) return;

      const newPreviews = toAdd.map((f) => URL.createObjectURL(f));
      setPreviews((prev) => [...prev, ...newPreviews]);
      onPhotosChange([...photos, ...toAdd]);
    },
    [photos, onPhotosChange, totalPhotos, t]
  );

  function removePhoto(index: number) {
    URL.revokeObjectURL(previews[index]);
    setPreviews((prev) => prev.filter((_, i) => i !== index));
    onPhotosChange(photos.filter((_, i) => i !== index));
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files.length > 0) {
      addFiles(e.dataTransfer.files);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm">
            <MessageSquare className="size-4 text-gustos-secondary" />
            {t("quantification.observations")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Textarea
            id="observations"
            aria-label={t("quantification.observations")}
            placeholder={t("quantification.observations_placeholder")}
            rows={4}
            {...register("observations")}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-sm">
              <Camera className="size-4 text-gustos-secondary" />
              {t("quantification.photos")}
            </span>
            {/* Counter chip */}
            <span
              className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                totalPhotos >= MAX_PHOTOS
                  ? "bg-gustos-gray-200 text-gustos-gray-500"
                  : totalPhotos > 0
                    ? "bg-gustos-green-light text-gustos-primary"
                    : "bg-muted text-muted-foreground"
              }`}
            >
              {totalPhotos}/{MAX_PHOTOS}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground">
            {t("quantification.photos_hint")}
          </p>

          {totalPhotos < MAX_PHOTOS && (
            <div
              className={`relative flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-4 transition-colors ${
                dragActive
                  ? "border-gustos-secondary bg-gustos-green-light/20"
                  : "border-border"
              }`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
            >
              <ImagePlus className="size-8 text-muted-foreground" />
              <div className="flex flex-col items-center gap-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  {t("quantification.photos_upload")}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-xs"
                  onClick={() => {
                    const input = document.createElement("input");
                    input.type = "file";
                    input.accept = "image/*";
                    input.capture = "environment";
                    input.onchange = (e) => {
                      const files = (e.target as HTMLInputElement).files;
                      if (files) addFiles(files);
                    };
                    input.click();
                  }}
                >
                  <Camera className="size-3.5" />
                  <span>
                    {t("common.upload")}
                  </span>
                </Button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                aria-label={t("quantification.photos_upload")}
                onChange={(e) => {
                  if (e.target.files) addFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>
          )}

          {totalPhotos >= MAX_PHOTOS && (
            <p className="text-xs text-center text-gustos-gray-500">
              {t("quantification.photos_count", { count: totalPhotos })}
            </p>
          )}

          {/* Feedback persistente: archivos rechazados en la última selección
              (formato no válido, demasiado pesado, límite de fotos) */}
          {rejected.length > 0 && (
            <div
              role="alert"
              className="relative rounded-lg border border-gustos-error/40 bg-gustos-error/5 p-3 pr-8"
            >
              <button
                type="button"
                onClick={() => setRejected([])}
                aria-label={t("common.cancel")}
                className="absolute right-2 top-2 text-gustos-gray-500 hover:text-gustos-gray-700"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
              <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-gustos-error">
                <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
                {t("quantification.photos_rejected_title", { count: rejected.length })}
              </p>
              <ul className="space-y-0.5">
                {rejected.map((r, i) => (
                  <li key={i} className="text-xs text-gustos-gray-700">
                    <span className="font-medium break-all">{r.name}</span> — {r.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {existingPhotos.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {existingPhotos.map((p, i) => {
                const marked = photosToRemove.includes(p.storage_path);
                return (
                  <div key={p.storage_path} className="relative aspect-square">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={p.url}
                      alt={p.file_name ?? `Foto ${i + 1}`}
                      className={`size-full rounded-lg object-cover transition-opacity ${
                        marked ? "opacity-30 grayscale" : ""
                      }`}
                    />
                    {onToggleRemoveExistingPhoto && (
                      <button
                        type="button"
                        onClick={() =>
                          onToggleRemoveExistingPhoto(p.storage_path)
                        }
                        aria-label={
                          marked
                            ? t("common.cancel")
                            : `${t("common.delete")} foto ${i + 1}`
                        }
                        className={`absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full text-white ${
                          marked
                            ? "bg-gustos-secondary text-[#1C2F3C]"
                            : "bg-destructive"
                        }`}
                      >
                        {marked ? (
                          <RotateCcw className="size-3" aria-hidden="true" />
                        ) : (
                          <X className="size-3" aria-hidden="true" />
                        )}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {previews.length > 0 && (
            <div className="grid grid-cols-3 gap-2">
              {previews.map((src, i) => (
                <div key={i} className="relative aspect-square">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={src}
                    alt={`Foto ${i + 1}`}
                    className="size-full rounded-lg object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removePhoto(i)}
                    aria-label={`${t("common.delete")} foto ${i + 1}`}
                    className="absolute -top-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full bg-destructive text-destructive-foreground"
                  >
                    <X className="size-3" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
