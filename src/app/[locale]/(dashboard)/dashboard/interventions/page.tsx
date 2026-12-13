import { createClient } from "@/lib/supabase/server";
import { redirect } from "@/i18n/navigation";
import { listInterventionsForSchool } from "@/app/actions/interventions";
import { listInterventionTypes } from "@/app/actions/intervention-types";
import { InterventionsPageClient } from "@/components/dashboard/interventions/InterventionsPageClient";

export default async function InterventionsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect({ href: "/login", locale: "es" });
    return null;
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("school_id, role")
    .eq("id", user.id)
    .single();

  if (!profile?.school_id) {
    redirect({ href: "/login", locale: "es" });
    return null;
  }

  const [interventionsResult, typesResult] = await Promise.all([
    listInterventionsForSchool(profile.school_id, { onlyActive: false }),
    listInterventionTypes({ onlyActive: false }),
  ]);

  const interventions = interventionsResult.success ? interventionsResult.data : [];
  const types = typesResult.success ? typesResult.data : [];

  return (
    <div className="space-y-6">
      <InterventionsPageClient interventions={interventions} types={types} />
    </div>
  );
}
