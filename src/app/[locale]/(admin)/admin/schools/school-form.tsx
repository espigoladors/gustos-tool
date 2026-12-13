"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@/lib/form-resolver";
import { toast } from "sonner";
import { useRouter } from "@/i18n/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  createSchoolSchema,
  type CreateSchoolInput,
} from "@/lib/schemas/school";
import { createSchool, updateSchool } from "@/app/actions/schools";
import {
  AUTONOMOUS_COMMUNITIES,
  PROVINCES_BY_COMMUNITY,
  getLocationByPostalCode,
} from "@/lib/spain-locations";
import type { School } from "@/types";

interface SchoolFormProps {
  school?: School;
}

type PostalStatus = "idle" | "loading" | "found" | "not_found";

export function SchoolForm({ school }: SchoolFormProps) {
  const t = useTranslations("admin");
  const tv = useTranslations("validation");
  const tc = useTranslations("common");
  const router = useRouter();

  const [postalStatus, setPostalStatus] = useState<PostalStatus>("idle");

  const {
    register,
    handleSubmit,
    control,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<CreateSchoolInput>({
    resolver: zodResolver(createSchoolSchema),
    defaultValues: {
      name: school?.name ?? "",
      postal_code: school?.postal_code ?? "",
      autonomous_community: school?.autonomous_community ?? "",
      province: school?.province ?? "",
      city: school?.city ?? "",
      kitchen_type: school?.kitchen_type ?? "in_situ",
      language: (school?.language as "es" | "ca" | "eu" | "en") ?? "es",
      default_student_diners: school?.default_student_diners ?? 0,
      default_adult_diners: school?.default_adult_diners ?? 0,
    },
  });

  const kitchenType = watch("kitchen_type");
  const postalCode = watch("postal_code");
  const selectedCommunity = watch("autonomous_community");

  const availableProvinces = selectedCommunity
    ? (PROVINCES_BY_COMMUNITY[selectedCommunity] ?? [])
    : [];

  const initialCommunity = useRef<string | null>(
    school?.autonomous_community ?? null
  );

  // Auto-detectar idioma por comunidad autónoma (solo si no es edición existente)
  useEffect(() => {
    if (!selectedCommunity) return;
    // En edición no se toca el idioma guardado mientras la comunidad no cambie.
    if (selectedCommunity === initialCommunity.current) return;
    initialCommunity.current = null;
    const comm = selectedCommunity.toLowerCase();
    let detectedLang: "eu" | "ca" | "es" = "es";
    if (comm.includes("vasco") || comm.includes("euskadi") || comm.includes("navarra")) {
      detectedLang = "eu";
    } else if (comm.includes("catalu") || comm.includes("baleares") || comm.includes("balears")) {
      detectedLang = "ca";
    }
    setValue("language", detectedLang, { shouldValidate: false });
  }, [selectedCommunity, setValue]);

  // Auto-fill from postal code
  useEffect(() => {
    if (!postalCode || postalCode.length < 5) {
      setPostalStatus("idle");
      return;
    }
    if (postalCode.length > 5) return;

    // Instant fill from static map (province + community)
    const location = getLocationByPostalCode(postalCode);
    if (location) {
      setValue("autonomous_community", location.community, { shouldValidate: true });
      setValue("province", location.province, { shouldValidate: true });
    }

    // Fetch city from API
    setPostalStatus("loading");
    const controller = new AbortController();

    fetch(`https://api.zippopotam.us/es/${postalCode}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        const placeName = data?.places?.[0]?.["place name"];
        if (placeName) {
          setValue("city", placeName, { shouldValidate: true });
          setPostalStatus("found");
        } else {
          setPostalStatus("not_found");
        }
      })
      .catch((err) => {
        if (err.name !== "AbortError") setPostalStatus("not_found");
      });

    return () => controller.abort();
  }, [postalCode, setValue]);

  async function onSubmit(data: CreateSchoolInput) {
    const result = school
      ? await updateSchool({ id: school.id, ...data })
      : await createSchool(data);

    if (result.success) {
      toast.success(school ? tc("save") : t("new_school"), {
        description: school ? undefined : data.name,
      });
      if (!school && result.data) {
        router.push(`/admin/schools/${result.data.id}`);
      }
    } else {
      toast.error(result.error);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Nombre */}
      <div className="space-y-2">
        <Label htmlFor="name">{t("school_name")} *</Label>
        <Input
          id="name"
          {...register("name")}
          aria-invalid={!!errors.name}
        />
        {errors.name && (
          <p className="text-sm text-destructive">{tv("required")}</p>
        )}
      </div>

      {/* Código postal */}
      <div className="space-y-2">
        <Label htmlFor="postal_code" className="flex items-center gap-2">
          {t("school_postal_code")} *
          <span className="text-[11px] font-normal text-[#828282]">{t("school_postal_hint")}</span>
        </Label>
        <div className="relative">
          <Input
            id="postal_code"
            maxLength={5}
            inputMode="numeric"
            pattern="\d{5}"
            {...register("postal_code")}
            aria-invalid={!!errors.postal_code}
            className="pr-10"
          />
          {postalStatus === "loading" && (
            <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-[#828282] animate-spin" />
          )}
        </div>
        {postalStatus === "not_found" && !errors.postal_code && (
          <p className="text-sm text-[#828282]">{t("school_postal_not_found")}</p>
        )}
        {errors.postal_code && (
          <p className="text-sm text-destructive">{tv("postal_code_length")}</p>
        )}
      </div>

      {/* Comunidad autónoma */}
      <div className="space-y-2">
        <Label htmlFor="autonomous_community">{t("school_autonomous_community")} *</Label>
        <Controller
          name="autonomous_community"
          control={control}
          render={({ field }) => (
            <Select
              value={field.value}
              onValueChange={(val) => {
                field.onChange(val);
                // Reset province when community changes
                setValue("province", "", { shouldValidate: false });
              }}
            >
              <SelectTrigger
                id="autonomous_community"
                className="w-full"
                aria-invalid={!!errors.autonomous_community}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {AUTONOMOUS_COMMUNITIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        {errors.autonomous_community && (
          <p className="text-sm text-destructive">{tv("required")}</p>
        )}
      </div>

      {/* Provincia */}
      <div className="space-y-2">
        <Label htmlFor="province">{t("school_province")} *</Label>
        <Controller
          name="province"
          control={control}
          render={({ field }) => (
            <Select
              value={field.value}
              onValueChange={field.onChange}
              disabled={availableProvinces.length === 0}
            >
              <SelectTrigger
                id="province"
                className="w-full"
                aria-invalid={!!errors.province}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {availableProvinces.map((p) => (
                  <SelectItem key={p} value={p}>
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        {errors.province && (
          <p className="text-sm text-destructive">{tv("required")}</p>
        )}
      </div>

      {/* Ciudad */}
      <div className="space-y-2">
        <Label htmlFor="city">{t("school_city")} *</Label>
        <Input
          id="city"
          {...register("city")}
          aria-invalid={!!errors.city}
        />
        {errors.city && (
          <p className="text-sm text-destructive">{tv("required")}</p>
        )}
      </div>

      {/* Idioma del centro */}
      <div className="space-y-2">
        <Label htmlFor="language">{t("school_language")} *</Label>
        <Controller
          name="language"
          control={control}
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id="language" className="w-full">
                <SelectValue>
                  {(value) =>
                    value ? t(`language_${value as "es" | "ca" | "eu" | "en"}`) : null
                  }
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="es">{t("language_es")}</SelectItem>
                <SelectItem value="ca">{t("language_ca")}</SelectItem>
                <SelectItem value="eu">{t("language_eu")}</SelectItem>
                <SelectItem value="en">{t("language_en")}</SelectItem>
              </SelectContent>
            </Select>
          )}
        />
        <p className="text-[11px] text-[#828282]">{t("school_language_hint")}</p>
      </div>

      {/* Tipo de cocina */}
      <fieldset className="space-y-3">
        <legend className="flex items-center gap-2 text-sm leading-none font-medium">
          {t("school_kitchen_type")} *
        </legend>
        <div className="flex gap-6">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              value="in_situ"
              {...register("kitchen_type")}
              checked={kitchenType === "in_situ"}
              className="size-4 accent-primary"
            />
            <span className="text-sm">{t("kitchen_in_situ")}</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              value="transported"
              {...register("kitchen_type")}
              checked={kitchenType === "transported"}
              className="size-4 accent-primary"
            />
            <span className="text-sm">{t("kitchen_transported")}</span>
          </label>
        </div>
      </fieldset>

      {/* Comensales por defecto */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="default_student_diners">
            {t("default_students")}
          </Label>
          <Input
            id="default_student_diners"
            type="number"
            min={0}
            {...register("default_student_diners", { valueAsNumber: true })}
            aria-invalid={!!errors.default_student_diners}
          />
          {errors.default_student_diners && (
            <p className="text-sm text-destructive">{tv("min_zero")}</p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="default_adult_diners">{t("default_adults")}</Label>
          <Input
            id="default_adult_diners"
            type="number"
            min={0}
            {...register("default_adult_diners", { valueAsNumber: true })}
            aria-invalid={!!errors.default_adult_diners}
          />
          {errors.default_adult_diners && (
            <p className="text-sm text-destructive">{tv("min_zero")}</p>
          )}
        </div>
      </div>

      {/* Botones */}
      <div className="flex gap-3 pt-2">
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? tc("loading") : school ? tc("save") : tc("create")}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.back()}
        >
          {tc("cancel")}
        </Button>
      </div>
    </form>
  );
}
