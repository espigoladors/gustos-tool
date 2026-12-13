"use client";

import { useState, useEffect, useCallback, useTransition } from "react";
import { useForm, FormProvider } from "react-hook-form";
import { useTranslations, useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  ChevronLeft,
  ChevronRight,
  Save,
  Send,
  Check,
  Loader2,
  Eye,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { zodResolver } from "@/lib/form-resolver";
import {
  WIZARD_STEP_SCHEMAS,
  DEFAULT_VALUES,
  quantificationSchema,
  type QuantificationFormData,
} from "@/lib/schemas/quantification";

import { GeneralDataStep } from "./steps/GeneralDataStep";
import { MenuDescriptionCard, MenuItemsStep } from "./steps/MenuStep";
import type { IngredientMainWithChildren } from "@/types";
import { KitchenStep } from "./steps/KitchenStep";
import { RepetitionsStep } from "./steps/RepetitionsStep";
import { DiningStep } from "./steps/DiningStep";
import { DiningCausesStep } from "./steps/DiningCausesStep";
import { CommentsStep } from "./steps/CommentsStep";
import { StudentOpinionStep } from "./steps/StudentOpinionStep";
import {
  ObservationsStep,
  type ExistingPhoto,
} from "./steps/ObservationsStep";
import { SummaryStep } from "./steps/SummaryStep";
import {
  saveQuantification,
  updateQuantification,
  getSchoolStoragePath,
  attachRecordPhotos,
} from "@/app/actions/quantification";
import { createClient as createBrowserClient } from "@/lib/supabase/client";
import { sanitizeStorageFileName } from "@/lib/utils/storage-file-name";
import {
  setInterventionsForQuantification,
  getInterventionsForQuantification,
  reconcileInterventionLinksForQuantification,
} from "@/app/actions/interventions";
import type { InterventionLink } from "@/components/forms/quantification/InterventionsField";

const TOTAL_STEPS = 9;
const LAST_STEP_INDEX = TOTAL_STEPS - 1;

function getTodayLocal(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function QuantificationWizard({
  schoolId,
  periodId,
  recordId,
  initialData,
  existingPhotos = [],
  ingredientsData = [],
}: {
  schoolId: string;
  periodId: string;
  recordId?: string;
  initialData?: QuantificationFormData;
  existingPhotos?: ExistingPhoto[];
  ingredientsData?: IngredientMainWithChildren[];
}) {
  const t = useTranslations();
  const router = useRouter();
  const locale = useLocale();
  const isEditMode = Boolean(recordId);
  const [step, setStep] = useState(0);
  const [maxVisited, setMaxVisited] = useState(isEditMode ? LAST_STEP_INDEX : 0);
  const [stepsWithErrors, setStepsWithErrors] = useState<Set<number>>(new Set());
  const [photos, setPhotos] = useState<File[]>([]);
  const [photosToRemove, setPhotosToRemove] = useState<string[]>([]);
  const [currentExistingPhotos, setCurrentExistingPhotos] = useState<
    ExistingPhoto[]
  >(existingPhotos);
  const [isPending, startTransition] = useTransition();
  const [savedRecordId, setSavedRecordId] = useState<string | null>(null);
  const [interventionLinks, setInterventionLinks] = useState<InterventionLink[]>([]);
  const [initialInterventionLinks, setInitialInterventionLinks] = useState<InterventionLink[]>([]);

  // En modo edición, cargar las intervenciones ya asociadas
  useEffect(() => {
    if (isEditMode && recordId) {
      getInterventionsForQuantification(recordId).then((result) => {
        if (result.success && result.data.length > 0) {
          const links: InterventionLink[] = result.data.map((d) => ({
            intervention_id: d.id,
            auto_added: d.auto_added,
            name: d.name,
            type: d.type,
          }));
          setInitialInterventionLinks(links);
          setInterventionLinks(links);
        }
      });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const today = isEditMode ? undefined : getTodayLocal();
  const methods = useForm<QuantificationFormData>({
    defaultValues: initialData
      ? initialData
      : { ...structuredClone(DEFAULT_VALUES), date: today ?? "" },
    resolver: zodResolver(quantificationSchema),
    mode: "onTouched",
  });

  function toggleRemoveExistingPhoto(storagePath: string) {
    setPhotosToRemove((prev) =>
      prev.includes(storagePath)
        ? prev.filter((p) => p !== storagePath)
        : [...prev, storagePath]
    );
  }

  const { handleSubmit, trigger, getValues } = methods;

  const validateCurrentStep = useCallback(async (): Promise<boolean> => {
    const schema = WIZARD_STEP_SCHEMAS[step];
    const fields = Object.keys(schema.shape) as (keyof QuantificationFormData)[];
    const result = await trigger(fields);
    return result;
  }, [step, trigger]);

  function markStepValid(s: number) {
    setStepsWithErrors((prev) => {
      if (!prev.has(s)) return prev;
      const next = new Set(prev);
      next.delete(s);
      return next;
    });
  }

  function markStepInvalid(s: number) {
    setStepsWithErrors((prev) => {
      if (prev.has(s)) return prev;
      return new Set(prev).add(s);
    });
  }

  async function goNext() {
    const valid = await validateCurrentStep();
    if (!valid) {
      markStepInvalid(step);
      toast.warning(t("quantification.validation_required_fields"));
      return;
    }
    markStepValid(step);
    const next = Math.min(step + 1, LAST_STEP_INDEX);
    setStep(next);
    setMaxVisited((prev) => Math.max(prev, next));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function goPrev() {
    setStep((s) => Math.max(s - 1, 0));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function goToStep(target: number) {
    if (target > maxVisited) return;
    if (target > step) {
      const valid = await validateCurrentStep();
      if (!valid) {
        markStepInvalid(step);
        toast.warning(t("quantification.validation_required_fields"));
        return;
      }
      markStepValid(step);
    }
    setStep(target);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // Sube las fotos nuevas DIRECTAMENTE del navegador a Supabase Storage (los File
  // no caben en el body de un Server Action) y registra las filas vía attachRecordPhotos.
  // Devuelve true si todas las nuevas se subieron (o no había ninguna).
  async function uploadNewPhotos(targetRecordId: string): Promise<boolean> {
    if (photos.length === 0) return true;

    const pathRes = await getSchoolStoragePath(schoolId);
    if (!pathRes.success) {
      toast.warning(t("quantification.photos_upload_failed", { count: photos.length }));
      return false;
    }
    const basePath = pathRes.data.storagePath;
    const supabase = createBrowserClient();

    const metas: {
      storage_path: string;
      file_name: string;
      file_size: number;
      mime_type: string;
    }[] = [];
    const failedNames: string[] = [];
    for (const file of photos) {
      // Clave saneada: Storage rechaza con 400 los nombres con ñ/acentos/
      // espacios (BUG 03 socios). El nombre original se guarda en file_name.
      const key = `${basePath}/fotos/${periodId}/${targetRecordId}/${Date.now()}_${sanitizeStorageFileName(file.name)}`;
      const { error } = await supabase.storage
        .from("schools")
        .upload(key, file, { contentType: file.type, upsert: false });
      if (error) {
        console.error("[uploadNewPhotos] Storage upload failed", {
          fileName: file.name,
          key,
          message: error.message,
        });
        failedNames.push(file.name);
        continue;
      }
      metas.push({
        storage_path: key,
        file_name: file.name,
        file_size: file.size,
        mime_type: file.type,
      });
    }

    if (metas.length > 0) {
      const attachRes = await attachRecordPhotos(targetRecordId, metas);
      if (!attachRes.success) {
        // Evitar huérfanos en Storage si el registro en BD falló.
        await supabase.storage.from("schools").remove(metas.map((m) => m.storage_path));
        toast.warning(t("quantification.photos_upload_failed", { count: photos.length }));
        return false;
      }
    }
    if (failedNames.length > 0) {
      // Feedback con los nombres concretos de las fotos que no subieron.
      toast.warning(
        `${t("quantification.photos_some_failed", { count: failedNames.length })} ${failedNames.join(", ")}`
      );
      return false;
    }
    return true;
  }

  async function performSubmit(
    data: QuantificationFormData,
    options: { showBanner: boolean }
  ) {
    const formData = new FormData();
    formData.append("schoolId", schoolId);
    formData.append("periodId", periodId);
    formData.append("data", JSON.stringify(data));
    formData.append("locale", locale);

    if (isEditMode && recordId) {
      formData.append("recordId", recordId.trim());
      formData.append("photosToRemove", JSON.stringify(photosToRemove));
    }

    const result = isEditMode
      ? await updateQuantification(formData)
      : await saveQuantification(formData);

    if (result.success) {
      toast.success(
        isEditMode
          ? t("quantification.edit_success")
          : t("quantification.submitted_success")
      );

      // Persistir intervenciones asociadas
      const quantificationId = result.data?.id ?? recordId;
      if (quantificationId) {
        const linkResult = await setInterventionsForQuantification(
          quantificationId,
          interventionLinks.map((l) => ({
            intervention_id: l.intervention_id,
            auto_added: l.auto_added,
          }))
        );
        if (!linkResult.success) {
          toast.error(t("quantification.interventions.saveError"));
        }

        // Red de seguridad servidor: si la fecha cambió, reconciliar vínculos
        // (entra/sale de intervenciones) de forma autoritativa al guardar.
        const recon =
          await reconcileInterventionLinksForQuantification(quantificationId);
        if (recon.success && recon.data.removedManual.length > 0) {
          toast.warning(
            t("quantification.interventions.removedOutOfRangeSummary", {
              names: recon.data.removedManual.map((r) => r.name).join(", "),
            })
          );
        }
      }

      // Subir las fotos nuevas (directo a Storage desde el navegador). El registro
      // ya está guardado; los fallos de foto son no bloqueantes (avisan por toast).
      if (quantificationId) {
        await uploadNewPhotos(quantificationId);
      }

      if (isEditMode) {
        // Las fotos marcadas para borrar ya se eliminaron en el servidor; reflejarlo
        // en el estado local sin recargar. Las nuevas aparecerán tras router.refresh().
        setCurrentExistingPhotos((prev) =>
          prev.filter((p) => !photosToRemove.includes(p.storage_path))
        );
        setPhotos([]);
        setPhotosToRemove([]);
      } else {
        setPhotos([]);
      }

      // Refrescar el Router Cache del cliente para que detalle/historial/dashboard
      // muestren los datos recién guardados al navegar.
      router.refresh();

      if (options.showBanner) {
        setSavedRecordId(result.data?.id ?? recordId ?? null);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } else {
      console.error("[QuantificationWizard] save error:", result.error);
      // Translate known server error codes; fall back to generic message
      const errorKeyMap: Record<string, string> = {
        invalid_id: "quantification.error_invalid_id",
        not_authenticated: "quantification.error_not_authenticated",
        record_not_found: "quantification.error_record_not_found",
        forbidden: "quantification.error_forbidden",
        "Missing required fields": "quantification.error_missing_fields",
        "Invalid form data": "quantification.error_invalid_data",
      };
      let key = result.error ? errorKeyMap[result.error] : undefined;
      // El error del servidor puede ser ya una clave i18n (validation.* / quantification.*)
      if (!key && result.error && /^(validation|quantification)\./.test(result.error)) {
        key = result.error;
      }
      // Si no hay traducción conocida, mostramos el mensaje real del servidor como
      // detalle del toast (además de loguearlo arriba) para no ocultar la causa.
      toast.error(key ? t(key) : t("quantification.error_generic"), {
        description: key ? undefined : result.error ?? undefined,
      });
    }
  }

  function handleSavePartial() {
    // Solo en modo edición: guardar en BD sin salir del wizard.
    startTransition(async () => {
      const valid = await trigger();
      if (!valid) {
        toast.error(t("quantification.validation_required_fields"));
        return;
      }
      await performSubmit(getValues(), { showBanner: false });
    });
  }

  async function onSubmit(data: QuantificationFormData) {
    // Blindaje: el submit del formulario (persistencia COMPLETA, incl. fotos) solo
    // debe ejecutarse en el último paso. Evita que un submit implícito/accidental
    // (Enter u otro) persista un estado parcial antes de tiempo. El guardado parcial
    // de edición no pasa por aquí (llama a performSubmit directamente), no se ve afectado.
    if (step !== LAST_STEP_INDEX) return;
    startTransition(async () => {
      await performSubmit(data, { showBanner: true });
    });
  }

  const stepTitles = [
    t("quantification.wizard_step_general"),
    t("quantification.wizard_step_menu"),
    t("quantification.wizard_step_repetitions"),
    t("quantification.wizard_step_kitchen"),
    t("quantification.wizard_step_dining"),
    t("quantification.wizard_step_dining_causes"),
    t("quantification.wizard_step_comments"),
    t("quantification.wizard_step_testimonials"),
    t("quantification.wizard_step_global"),
  ];

  return (
    <FormProvider {...methods}>
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="mx-auto w-full max-w-5xl"
      >
        {/* Progress bar — sticky. Card con el mismo lenguaje visual que el
            resto de bloques; el wrapper usa el gris de fondo REAL del layout
            del dashboard (#F8F9FA, DashboardShell.tsx), no bg-background
            (blanco puro): si no, al hacer scroll se ve un rectángulo blanco
            de esquinas cuadradas asomando por detrás de la card redondeada.
            El pb-4 separa la barra del contenido. */}
        <div className="sticky top-0 z-10 bg-[#F8F9FA] pt-2 pb-4">
          <div className="rounded-xl border border-gustos-gray-200 bg-white px-4 py-3">
          {/* Step title — primary orientation cue */}
          <p className="mb-2 text-center text-[15px] font-semibold text-gustos-primary leading-tight">
            {stepTitles[step]}
          </p>

          {/* Track */}
          <div className="flex gap-1.5">
            {stepTitles.map((title, i) => {
              const hasError = stepsWithErrors.has(i);
              const isCompleted = i < step && !hasError;
              const isCurrent = i === step;

              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => goToStep(i)}
                  disabled={i > maxVisited}
                  title={hasError ? `${title} — campos incompletos` : title}
                  aria-label={title}
                  className={`relative h-1.5 flex-1 rounded-full transition-colors ${
                    hasError
                      ? "bg-gustos-error"
                      : isCompleted
                        ? "bg-gustos-secondary"
                        : isCurrent
                          ? "bg-primary"
                          : i <= maxVisited
                            ? "bg-gustos-gray-300"
                            : "bg-gustos-gray-200"
                  }`}
                >
                  {hasError && (
                    <AlertCircle className="absolute -top-2.5 left-1/2 size-3 -translate-x-1/2 text-gustos-error" />
                  )}
                  {isCompleted && (
                    <Check className="absolute -top-2.5 left-1/2 size-3 -translate-x-1/2 text-gustos-secondary" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Step counter — secondary, subtle */}
          <p
            className="mt-1.5 text-center text-xs text-gustos-gray-500"
            aria-live="polite"
          >
            {t("quantification.step", {
              step: step + 1,
              total: TOTAL_STEPS,
            })}
          </p>
          </div>
        </div>

        {/* Step content */}
        <div className="min-h-[50vh]">
          {step === LAST_STEP_INDEX && savedRecordId && (
            <div className="mb-4 flex items-start gap-3 rounded-xl border border-gustos-secondary/50 bg-gustos-green-light/30 p-4">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-gustos-secondary" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#1C2F3C]">
                  {isEditMode
                    ? t("quantification.edit_success")
                    : t("quantification.submitted_success")}
                </p>
                <p className="text-xs text-[#4F4F4F]">
                  {t("quantification.saved_hint")}
                </p>
              </div>
            </div>
          )}

          {step === 0 && (
            <div className="space-y-6">
              <GeneralDataStep
                schoolId={schoolId}
                isEditMode={isEditMode}
                initialInterventionLinks={isEditMode ? initialInterventionLinks : undefined}
                onInterventionLinksChange={setInterventionLinks}
              />
              <MenuDescriptionCard />
            </div>
          )}
          {step === 1 && <MenuItemsStep ingredientsData={ingredientsData} />}
          {step === 2 && <RepetitionsStep />}
          {step === 3 && <KitchenStep />}
          {step === 4 && <DiningStep />}
          {step === 5 && <DiningCausesStep />}
          {step === 6 && (
            <div className="space-y-6">
              <CommentsStep />
              <ObservationsStep
                photos={photos}
                onPhotosChange={setPhotos}
                existingPhotos={currentExistingPhotos}
                photosToRemove={photosToRemove}
                onToggleRemoveExistingPhoto={
                  isEditMode ? toggleRemoveExistingPhoto : undefined
                }
              />
            </div>
          )}
          {step === 7 && <StudentOpinionStep />}
          {step === 8 && <SummaryStep ingredientsData={ingredientsData} />}
        </div>

        {/* Navigation — sticky above MobileNav (h-16) on mobile. Card con el
            mismo lenguaje visual que el resto de bloques (borde + redondeo),
            en vez de una franja blanca cortada con border-t. */}
        <div className="sticky bottom-16 lg:bottom-0 mt-6 mb-2 rounded-xl border border-gustos-gray-200 bg-white p-3 sm:p-4">
          {savedRecordId ? (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="flex-1 sm:flex-none"
                onClick={() => router.push(`/quantification/history`)}
              >
                <ArrowLeft className="size-4" />
                {t("quantification.back_to_history")}
              </Button>
              <Button
                type="button"
                size="lg"
                className="flex-1 sm:flex-none"
                onClick={() =>
                  router.push(`/quantification/${savedRecordId}`)
                }
              >
                <Eye className="size-4" />
                {t("quantification.view_record")}
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              {step > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={goPrev}
                  size="lg"
                  className="shrink-0"
                >
                  <ChevronLeft className="size-4" />
                  <span className="hidden sm:inline">{t("common.previous")}</span>
                </Button>
              ) : (
                <div className="shrink-0 w-0" />
              )}

              <div className="flex-1" />

              {step === LAST_STEP_INDEX ? (
                <div className="flex gap-2">
                  <Button
                    type="submit"
                    size="lg"
                    disabled={isPending}
                    aria-busy={isPending}
                    className="min-w-[120px]"
                  >
                    {isPending ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Send className="size-4" />
                    )}
                    {isEditMode
                      ? t("common.save")
                      : t("quantification.submit")}
                  </Button>
                </div>
              ) : (
                <div className="flex gap-2">
                  {isEditMode && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleSavePartial}
                      size="lg"
                      disabled={isPending}
                      className="shrink-0"
                    >
                      {isPending ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Save className="size-4" />
                      )}
                      <span className="hidden sm:inline">{t("common.save")}</span>
                    </Button>
                  )}
                  <Button type="button" onClick={goNext} size="lg" className="min-w-[100px]">
                    {t("common.next")}
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </form>
    </FormProvider>
  );
}
