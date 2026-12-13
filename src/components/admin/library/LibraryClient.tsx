"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Plus } from "lucide-react";
import { LibraryTable } from "./LibraryTable";
import { CreateDocumentModal } from "./CreateDocumentModal";
import type { LibraryDocument } from "@/types";

interface LibraryClientProps {
  documents: LibraryDocument[];
  adminLocale: string;
}

export function LibraryClient({ documents, adminLocale }: LibraryClientProps) {
  const t = useTranslations("admin");
  const router = useRouter();
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <>
      {/* Botón "+ Nuevo documento" en el header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-semibold text-[#1C2F3C] leading-tight">
            {t("library.title")}
          </h1>
          <p className="mt-1 text-[13px] text-[#828282]">{t("library.subtitle")}</p>
        </div>
        <button
          onClick={() => setCreateOpen(true)}
          className="flex shrink-0 items-center gap-1.5 rounded-lg bg-[#8CD1B2] px-[18px] py-[9px] text-[13px] font-semibold text-[#1C2F3C] transition-colors duration-150 hover:bg-[#BDE5D3]"
        >
          <Plus className="size-4" />
          {t("library.createButton")}
        </button>
      </div>

      {/* Tabla / lista */}
      <LibraryTable
        documents={documents}
        adminLocale={adminLocale}
        onCreateClick={() => setCreateOpen(true)}
      />

      {/* Modal de creación (gestionado desde el header y desde empty state) */}
      <CreateDocumentModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSuccess={() => {
          setCreateOpen(false);
          router.refresh();
        }}
      />
    </>
  );
}
