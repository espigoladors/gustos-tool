import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SchoolDetailClient } from "./school-detail-client";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function SchoolDetailPage({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: school } = await supabase
    .from("schools")
    .select("*")
    .eq("id", id)
    .single();

  if (!school) {
    notFound();
  }

  const { data: users } = await supabase
    .from("profiles")
    .select("*")
    .eq("school_id", id)
    .order("created_at", { ascending: false });

  const { data: periods } = await supabase
    .from("quantification_periods")
    .select("*")
    .eq("school_id", id)
    .order("start_date", { ascending: true });

  return (
    <SchoolDetailClient
      school={school}
      users={users ?? []}
      periods={periods ?? []}
    />
  );
}
