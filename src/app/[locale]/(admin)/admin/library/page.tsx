import { getLocale } from "next-intl/server";
import { listLibraryDocuments } from "@/app/actions/library";
import { LibraryClient } from "@/components/admin/library/LibraryClient";

export default async function LibraryPage() {
  const locale = await getLocale();
  const result = await listLibraryDocuments();
  const documents = result.success ? result.data : [];

  return (
    <div className="space-y-6">
      <LibraryClient documents={documents} adminLocale={locale} />
    </div>
  );
}
