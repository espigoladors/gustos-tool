"use client";

import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { z } from "zod";
import { useTranslations } from "next-intl";
import { saveEmailConfig, type EmailConfigData } from "@/app/actions/email-config";
import { sendTestEmail } from "@/app/actions/test-email";

const schema = z.object({
  contact_to_email: z.string().email(),
  provider: z.enum(["smtp", "resend", "sendgrid"]),
  smtp_host: z.string().optional().nullable(),
  smtp_port: z.coerce.number().int().min(1).max(65535).optional().nullable(),
  smtp_secure: z.boolean().optional().nullable(),
  smtp_from_name: z.string().optional().nullable(),
  smtp_from_email: z.string().optional().nullable(),
  smtp_password: z.string().optional().nullable(),
  service_api_key: z.string().optional().nullable(),
  service_from_email: z.string().optional().nullable(),
  service_from_name: z.string().optional().nullable(),
});

type FormData = z.infer<typeof schema>;

// Custom resolver para compatibilidad con Zod v4
const zodV4Resolver =
  (s: typeof schema) =>
  async (values: unknown) => {
    const result = s.safeParse(values);
    if (result.success) return { values: result.data, errors: {} };
    return {
      values: {},
      errors: result.error.issues.reduce(
        (acc, issue) => {
          const path = issue.path.join(".") || "root";
          acc[path] = { message: issue.message, type: "validation" };
          return acc;
        },
        {} as Record<string, { message: string; type: string }>
      ),
    };
  };

interface EmailConfigFormProps {
  initialData: EmailConfigData | null;
}

export function EmailConfigForm({ initialData }: EmailConfigFormProps) {
  const t = useTranslations("admin");
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "success" | "error">("idle");
  const [testEmail, setTestEmail] = useState("");
  const [testStatus, setTestStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [testError, setTestError] = useState("");

  const {
    register,
    handleSubmit,
    watch,
    control,
    formState: { errors },
  } = useForm<FormData>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodV4Resolver(schema) as any,
    defaultValues: {
      contact_to_email: initialData?.contact_to_email ?? "",
      provider: initialData?.provider ?? "smtp",
      smtp_host: initialData?.smtp_host ?? "",
      smtp_port: initialData?.smtp_port ?? 587,
      smtp_secure: initialData?.smtp_secure ?? false,
      smtp_from_name: initialData?.smtp_from_name ?? "",
      smtp_from_email: initialData?.smtp_from_email ?? "",
      smtp_password: initialData?.smtp_password ?? "",
      service_api_key: initialData?.service_api_key ?? "",
      service_from_email: initialData?.service_from_email ?? "",
      service_from_name: initialData?.service_from_name ?? "",
    },
  });

  const provider = watch("provider");

  async function onSubmit(data: FormData) {
    setSaveStatus("saving");
    const result = await saveEmailConfig(data as EmailConfigData);
    setSaveStatus(result.success ? "success" : "error");
    setTimeout(() => setSaveStatus("idle"), 3000);
  }

  async function handleTestEmail() {
    if (!testEmail) return;
    setTestStatus("sending");
    setTestError("");
    const result = await sendTestEmail({ to: testEmail });
    if (result.success) {
      setTestStatus("success");
      setTimeout(() => setTestStatus("idle"), 4000);
    } else {
      setTestStatus("error");
      setTestError(result.error ?? "");
    }
  }

  const inputClass =
    "w-full rounded-lg border border-[#E0E0E0] bg-white px-4 py-2.5 text-sm text-[#1C2F3C] focus:outline-none focus:border-[#8CD1B2] focus:ring-1 focus:ring-[#8CD1B2] transition-colors";
  const labelClass = "block text-xs font-medium text-[#4F4F4F] mb-1.5";
  const errorClass = "mt-1 text-[11px] text-red-500";

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
      {/* Email destino */}
      <section className="rounded-xl border border-[#E0E0E0] p-6 space-y-4">
        <h2 className="text-[15px] font-semibold text-[#1C2F3C]">
          {t("settings_contact_email_section")}
        </h2>
        <div className="max-w-sm">
          <label className={labelClass}>{t("settings_contact_email")}</label>
          <input
            {...register("contact_to_email")}
            type="email"
            className={inputClass}
            placeholder="tecnologia@espigoladors.com"
          />
          {errors.contact_to_email && (
            <p className={errorClass}>{t("settings_field_required")}</p>
          )}
        </div>
      </section>

      {/* Proveedor */}
      <section className="rounded-xl border border-[#E0E0E0] p-6 space-y-5">
        <h2 className="text-[15px] font-semibold text-[#1C2F3C]">
          {t("settings_email_provider_section")}
        </h2>

        {/* Selector de proveedor */}
        <div className="flex gap-3 flex-wrap">
          {(["smtp", "resend", "sendgrid"] as const).map((p) => (
            <label
              key={p}
              className="flex items-center gap-2 cursor-pointer"
            >
              <Controller
                name="provider"
                control={control}
                render={({ field }) => (
                  <input
                    type="radio"
                    value={p}
                    checked={field.value === p}
                    onChange={() => field.onChange(p)}
                    className="accent-[#8CD1B2] w-4 h-4"
                  />
                )}
              />
              <span className="text-sm font-medium text-[#1C2F3C]">
                {p === "smtp" ? t("settings_provider_smtp") : p === "resend" ? "Resend" : "SendGrid"}
              </span>
            </label>
          ))}
        </div>

        {/* Campos SMTP */}
        {provider === "smtp" && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className={labelClass}>{t("settings_smtp_host")}</label>
              <input
                {...register("smtp_host")}
                type="text"
                placeholder="smtp.gmail.com"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>{t("settings_smtp_port")}</label>
              <input
                {...register("smtp_port")}
                type="number"
                placeholder="587"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>{t("settings_smtp_from_name")}</label>
              <input
                {...register("smtp_from_name")}
                type="text"
                placeholder="GUSTOS"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>{t("settings_smtp_from_email")}</label>
              <input
                {...register("smtp_from_email")}
                type="email"
                placeholder="noreply@espigoladors.com"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>{t("settings_smtp_password")}</label>
              <input
                {...register("smtp_password")}
                type="password"
                placeholder="••••••••"
                className={inputClass}
              />
            </div>
            <div className="flex items-center gap-3 pt-6">
              <Controller
                name="smtp_secure"
                control={control}
                render={({ field }) => (
                  <input
                    type="checkbox"
                    checked={!!field.value}
                    onChange={(e) => field.onChange(e.target.checked)}
                    className="accent-[#8CD1B2] w-4 h-4"
                  />
                )}
              />
              <label className="text-sm text-[#4F4F4F]">{t("settings_smtp_secure")}</label>
            </div>
          </div>
        )}

        {/* Campos servicio (Resend / SendGrid) */}
        {(provider === "resend" || provider === "sendgrid") && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={labelClass}>{t("settings_api_key")}</label>
              <input
                {...register("service_api_key")}
                type="password"
                placeholder={provider === "resend" ? "re_..." : "SG.xxx"}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>{t("settings_from_name")}</label>
              <input
                {...register("service_from_name")}
                type="text"
                placeholder="GUSTOS"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>{t("settings_from_email")}</label>
              <input
                {...register("service_from_email")}
                type="email"
                placeholder="noreply@espigoladors.com"
                className={inputClass}
              />
            </div>
          </div>
        )}
      </section>

      {/* Botón guardar */}
      <div className="flex items-center gap-4">
        <button
          type="submit"
          disabled={saveStatus === "saving"}
          className="rounded-lg bg-[#8CD1B2] hover:bg-[#BDE5D3] text-[#1C2F3C] px-6 py-2.5 text-sm font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {saveStatus === "saving" ? t("settings_saving") : t("settings_save")}
        </button>
        {saveStatus === "success" && (
          <span className="text-sm text-green-600 font-medium">{t("settings_save_success")}</span>
        )}
        {saveStatus === "error" && (
          <span className="text-sm text-red-500">{t("settings_save_error")}</span>
        )}
      </div>

      {/* Zona de prueba */}
      <section className="rounded-xl border border-dashed border-[#E0E0E0] p-6 space-y-4 bg-[#F8F9FA]">
        <div>
          <h2 className="text-[15px] font-semibold text-[#1C2F3C]">
            {t("settings_test_section")}
          </h2>
          <p className="text-xs text-[#828282] mt-1">{t("settings_test_description")}</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="email"
            value={testEmail}
            onChange={(e) => setTestEmail(e.target.value)}
            placeholder={t("settings_test_placeholder")}
            className="flex-1 rounded-lg border border-[#E0E0E0] bg-white px-4 py-2.5 text-sm text-[#1C2F3C] focus:outline-none focus:border-[#8CD1B2] focus:ring-1 focus:ring-[#8CD1B2] transition-colors"
          />
          <button
            type="button"
            onClick={handleTestEmail}
            disabled={testStatus === "sending" || !testEmail}
            className="rounded-lg border border-[#1C2F3C] text-[#1C2F3C] hover:bg-[#1C2F3C] hover:text-white px-5 py-2.5 text-sm font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
          >
            {testStatus === "sending" ? t("settings_test_sending") : t("settings_test_send")}
          </button>
        </div>
        {testStatus === "success" && (
          <p className="text-sm text-green-600 font-medium flex items-center gap-1.5">
            <span>✓</span> {t("settings_test_success")}
          </p>
        )}
        {testStatus === "error" && (
          <div>
            <p className="text-sm text-red-500 font-medium">{t("settings_test_error")}</p>
            {testError && (
              <p className="text-xs text-[#828282] mt-1 font-mono break-all">{testError}</p>
            )}
          </div>
        )}
      </section>
    </form>
  );
}
