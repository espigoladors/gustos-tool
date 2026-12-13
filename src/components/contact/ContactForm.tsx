"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { useTranslations } from "next-intl";
import { sendContactEmail } from "@/app/actions/contact";

const schema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  message: z.string().min(10),
});

type FormData = z.infer<typeof schema>;

// Custom resolver for Zod v4 compatibility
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

export function ContactForm() {
  const t = useTranslations("landing");
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } = useForm<FormData>({ resolver: zodV4Resolver(schema) as any });

  async function onSubmit(data: FormData) {
    setStatus("sending");
    const result = await sendContactEmail(data);
    if (result.success) {
      setStatus("success");
      reset();
    } else {
      setStatus("error");
    }
  }

  if (status === "success") {
    return (
      <div className="rounded-xl border border-gustos-secondary/40 bg-gustos-secondary/10 px-6 py-8 text-center">
        <p className="text-xl font-semibold text-gustos-secondary mb-2">
          {t("contact_success_title")}
        </p>
        <p className="text-sm text-white/70">{t("contact_success_text")}</p>
        <button
          onClick={() => setStatus("idle")}
          className="mt-4 text-xs text-white/50 underline hover:text-white transition-colors"
        >
          {t("contact_send_another")}
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {/* Nombre + Email en fila en desktop */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="block text-xs font-medium text-white/60 mb-1.5">
            {t("contact_name")}
          </label>
          <input
            {...register("name")}
            type="text"
            placeholder={t("contact_name_placeholder")}
            className="w-full rounded-lg border border-white/15 bg-white/8 px-4 py-2.5 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-gustos-secondary transition-colors"
          />
          {errors.name && (
            <p className="mt-1 text-[11px] text-red-400">{t("contact_field_required")}</p>
          )}
        </div>
        <div>
          <label className="block text-xs font-medium text-white/60 mb-1.5">
            {t("contact_email_field")}
          </label>
          <input
            {...register("email")}
            type="email"
            placeholder={t("contact_email_placeholder")}
            className="w-full rounded-lg border border-white/15 bg-white/8 px-4 py-2.5 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-gustos-secondary transition-colors"
          />
          {errors.email && (
            <p className="mt-1 text-[11px] text-red-400">{t("contact_field_required")}</p>
          )}
        </div>
      </div>

      {/* Mensaje */}
      <div>
        <label className="block text-xs font-medium text-white/60 mb-1.5">
          {t("contact_message")}
        </label>
        <textarea
          {...register("message")}
          rows={4}
          placeholder={t("contact_message_placeholder")}
          className="w-full rounded-lg border border-white/15 bg-white/8 px-4 py-2.5 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-gustos-secondary transition-colors resize-none"
        />
        {errors.message && (
          <p className="mt-1 text-[11px] text-red-400">{t("contact_field_required")}</p>
        )}
      </div>

      {status === "error" && (
        <p className="text-sm text-red-400">{t("contact_error")}</p>
      )}

      <button
        type="submit"
        disabled={status === "sending"}
        className="w-full sm:w-auto rounded-lg bg-gustos-secondary px-8 py-2.5 text-sm font-semibold text-gustos-primary hover:bg-gustos-green-light transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {status === "sending" ? t("contact_sending") : t("contact_send")}
      </button>
    </form>
  );
}
