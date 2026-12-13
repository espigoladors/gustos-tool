"use client";

import { useRef, useState, useCallback } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Upload, X, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import { validateFile } from "@/lib/storage/file-validation";

interface PdfDropzoneProps {
  value?: File | null;
  onChange: (file: File | null) => void;
  disabled?: boolean;
  error?: string;
  labelText?: string;
  hintText?: string;
  className?: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function PdfDropzone({
  value,
  onChange,
  disabled,
  error,
  labelText = "Arrastra un PDF aquí o haz click",
  hintText = "PDF · máx 20 MB",
  className,
}: PdfDropzoneProps) {
  const t = useTranslations();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleFile = useCallback(
    (file: File | null) => {
      if (!file) return onChange(null);
      // Validación previa unificada: avisa antes de aceptar/subir.
      const err = validateFile(file, "pdf");
      if (err) {
        toast.error(t(err.key, err.values));
        return;
      }
      onChange(file);
    },
    [onChange, t]
  );

  function handleDragOver(e: React.DragEvent) {
    e.preventDefault();
    if (!disabled) setIsDragging(true);
  }

  function handleDragLeave() {
    setIsDragging(false);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    const file = e.dataTransfer.files[0] ?? null;
    handleFile(file);
  }

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement>) {
    handleFile(e.target.files?.[0] ?? null);
    e.target.value = "";
  }

  if (value) {
    return (
      <div
        className={cn(
          "flex items-center gap-3 rounded-xl border border-[#8CD1B2] bg-[#F5E3AE]/20 px-4 py-3",
          className
        )}
      >
        <FileText className="size-8 shrink-0 text-[#1C2F3C]" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium text-[#1C2F3C]">{value.name}</p>
          <p className="text-[11px] text-[#828282]">{formatBytes(value.size)}</p>
        </div>
        {!disabled && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="shrink-0 rounded-full p-1 text-[#828282] hover:bg-[#E0E0E0] hover:text-[#EB5757] transition-colors duration-150"
            aria-label="Quitar archivo"
          >
            <X className="size-4" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={cn("space-y-1", className)}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          "w-full rounded-xl border-dashed border-[1.5px] bg-[#FAFAFA] px-6 py-8 text-center transition-colors duration-150 cursor-pointer",
          isDragging ? "border-[#8CD1B2] bg-[#BDE5D3]/10" : "border-[#E0E0E0] hover:border-[#8CD1B2] hover:bg-[#BDE5D3]/5",
          disabled && "cursor-not-allowed opacity-50",
          error && "border-[#EB5757]"
        )}
      >
        <Upload className="mx-auto mb-2 size-6 text-[#828282]" />
        <p className="text-[13px] font-medium text-[#1C2F3C]">{labelText}</p>
        <p className="mt-1 text-[11px] text-[#828282]">{hintText}</p>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf"
        className="sr-only"
        onChange={handleInputChange}
        disabled={disabled}
      />
      {error && <p className="text-[11px] text-[#EB5757]">{error}</p>}
    </div>
  );
}
