import { getLocale } from "next-intl/server";
import { listMainIngredients, listSecondaryIngredients, listAllIngredientsForDropdowns } from "@/app/actions/ingredients";
import { IngredientsPanel } from "@/components/admin/ingredients/IngredientsPanel";

export default async function IngredientsPage() {
  const locale = await getLocale();

  const [mainResult, secondaryResult, dropdownsResult] = await Promise.all([
    listMainIngredients({ onlyActive: false }),
    listSecondaryIngredients({ onlyActive: false }),
    listAllIngredientsForDropdowns(),
  ]);

  const mainIngredients = mainResult.success ? mainResult.data : [];
  const secondaryIngredients = secondaryResult.success ? secondaryResult.data : [];
  const mainWithChildren = dropdownsResult.success ? dropdownsResult.data : [];

  return (
    <div className="space-y-6">
      <IngredientsPanel
        mainIngredients={mainIngredients}
        secondaryIngredients={secondaryIngredients}
        mainWithChildren={mainWithChildren}
        adminLocale={locale}
      />
    </div>
  );
}
