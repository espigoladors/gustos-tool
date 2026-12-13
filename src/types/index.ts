export type KitchenType = "in_situ" | "transported";

export type UserRole = "superadmin" | "school";

export type PeriodType = "before" | "during" | "after";
export type Trimester = "first" | "second" | "third";

export type School = {
  id: string;
  name: string;
  location: string | null;
  postal_code: string | null;
  autonomous_community: string | null;
  province: string | null;
  city: string | null;
  kitchen_type: KitchenType | null;
  default_student_diners: number;
  default_adult_diners: number;
  storage_path: string | null;
  language: string;
  created_at: string;
  updated_at: string;
};

export type Profile = {
  id: string;
  role: UserRole;
  school_id: string | null;
  full_name: string | null;
  language: string;
  accepted_terms: boolean;
  accepted_terms_at: string | null;
  created_at: string;
};

export type QuantificationPeriod = {
  id: string;
  school_id: string;
  period_type: PeriodType;
  school_year: string | null;
  trimester: Trimester | null;
  start_date: string;
  end_date: string;
  created_at: string;
};

export type PeriodTemplate = {
  id: string;
  school_year: string;
  period_type: PeriodType;
  start_date: string;
  end_date: string;
  created_at: string;
  updated_at: string;
};

export type SchoolDocument = {
  id: string;
  school_id: string;
  document_name: string;
  storage_path: string;
  file_size: number | null;
  mime_type: string | null;
  uploaded_by: string | null;
  created_at: string;
};

export type ModuleScope = "kitchen" | "dining" | "both";

export type DailyRecord = {
  id: string;
  school_id: string;
  period_id: string;
  record_date: string;
  shift_name: string | null;
  school_year: string | null;
  trimester: Trimester | null;
  total_diners: number;
  observations: string | null;
  waste_destination: string | null;
  waste_destination_detail: string | null;
  status: "draft" | "completed";
  // Campos añadidos por migración 018 (P1 enhancements)
  menu_description: string | null;
  is_single_course: boolean;
  module_scope: ModuleScope;
  kitchen_comments: string | null;
  dining_comments: string | null;
  kitchen_destination: string | null;
  dining_destination: string | null;
  // Bloque «Donación + destino del MA» por módulo (migración 044, DARPA-08)
  kitchen_donation_kg: number;
  kitchen_donation_temperature: string | null;
  kitchen_destination_kg: number;
  dining_donation_kg: number;
  dining_donation_temperature: string | null;
  dining_destination_kg: number;
  created_at: string;
  updated_at: string;
  created_by: string | null;
};

export type MenuItemTranslation = {
  id: string;
  menu_item_id: string;
  locale: 'es' | 'ca' | 'eu' | 'en';
  food_name: string;
  created_at: string;
  updated_at: string;
};

/** Cursos del menú. Fuente única para menu_items.course_type e ingredients_main.course_types. */
export type IngredientCourseType =
  | "first_course"
  | "second_course"
  | "garnish"
  | "dessert"
  | "bread";

export type MenuItem = {
  id: string;
  daily_record_id: string;
  course_type: IngredientCourseType;
  main_ingredient_id: string | null;
  secondary_ingredient_id: string | null;
  portion_grams: number | null;
  created_at: string;
  translations?: MenuItemTranslation[];
};

// -------------------------------------------------------
// Sistema de ingredientes
// -------------------------------------------------------

export type IngredientsLocale = 'es' | 'ca' | 'eu' | 'en';

export type IngredientMainTranslation = {
  id: string;
  ingredient_main_id: string;
  locale: IngredientsLocale;
  name: string;
  created_at: string;
  updated_at: string;
};

export type IngredientSecondaryTranslation = {
  id: string;
  ingredient_secondary_id: string;
  locale: IngredientsLocale;
  name: string;
  created_at: string;
  updated_at: string;
};

export type IngredientMain = {
  id: string;
  slug: string;
  is_active: boolean;
  display_order: number;
  /** Cursos del wizard en los que aparece este principal (data-driven, migración 039). */
  course_types: IngredientCourseType[];
  created_at: string;
  updated_at: string;
  translations: IngredientMainTranslation[];
};

export type IngredientSecondary = {
  id: string;
  slug: string | null;
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
  translations: IngredientSecondaryTranslation[];
};

export type IngredientAssociation = {
  id: string;
  main_ingredient_id: string;
  secondary_ingredient_id: string;
  display_order: number;
  created_at: string;
};

export type IngredientMainWithChildren = IngredientMain & {
  secondaries: (IngredientSecondary & { association_display_order: number })[];
};

// -------------------------------------------------------
// Sistema de Intervenciones
// -------------------------------------------------------

export type InterventionsLocale = 'es' | 'ca' | 'eu' | 'en';
export type InterventionColor = 'green' | 'yellow' | 'blue' | 'pink' | 'purple' | 'orange' | 'teal' | 'gray';

export type InterventionTypeTranslation = {
  id: string;
  intervention_type_id: string;
  locale: InterventionsLocale;
  name: string;
  description: string | null;
  created_at: string;
  updated_at: string;
};

export type InterventionType = {
  id: string;
  slug: string | null;
  color: InterventionColor;
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
  translations: InterventionTypeTranslation[];
};

export type Intervention = {
  id: string;
  school_id: string;
  intervention_type_id: string;
  name: string;
  description: string | null;
  start_date: string;
  end_date: string;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export type InterventionWithType = Intervention & {
  type: InterventionType;
};

export type InterventionQuantificationLink = {
  id: string;
  intervention_id: string;
  quantification_id: string;
  auto_added: boolean;
  created_at: string;
};

export type InterventionTypeUsageStats = {
  intervention_type_id: string;
  type: InterventionType;
  intervention_count: number;
  quantification_link_count: number;
};

export type SchoolInterventionStats = {
  school_id: string;
  total_interventions: number;
  active_interventions: number;
  by_type: { type: InterventionType; count: number }[];
};

export type IngredientSecondaryWithParents = IngredientSecondary & {
  parents: {
    main_ingredient_id: string;
    main_ingredient_slug: string | null;
    main_ingredient_name_es: string;
  }[];
};

export type KitchenWaste = {
  id: string;
  daily_record_id: string;
  spoiled_food_kg: number;
  service_surplus_kg: number;
  spoiled_causes: string[] | null;
  spoiled_causes_other: string | null;
  surplus_causes: string[] | null;
  surplus_causes_other: string | null;
  donation_kg: number;
  donation_temperature: string | null;
  created_at: string;
};

export type DiningWasteCourseType =
  | "first_course"
  | "second_course_garnish"
  | "dessert"
  | "bread";

export type DiningWaste = {
  id: string;
  daily_record_id: string;
  course_type: DiningWasteCourseType;
  waste_kg: number;
  repetitions_count: number;
  repetitions_kg: number;
  created_at: string;
};

export type DiningCauses = {
  id: string;
  daily_record_id: string;
  causes: string[];
  causes_other: string | null;
  student_testimonials: string | null;
  created_at: string;
};

export type RecordPhoto = {
  id: string;
  daily_record_id: string;
  storage_path: string;
  file_name: string | null;
  file_size: number | null;
  mime_type: string | null;
  module: "kitchen" | "dining" | "general";
  created_at: string;
};

/** Resultado genérico para Server Actions */
export type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string };

// -------------------------------------------------------
// Biblioteca de documentos
// -------------------------------------------------------

export type LibraryLocale = 'es' | 'ca' | 'eu' | 'en';

export type LibraryDocumentTranslation = {
  id: string;
  document_id: string;
  locale: LibraryLocale;
  title: string;
  description: string | null;
  created_at: string;
  updated_at: string;
};

export type LibraryDocumentFile = {
  id: string;
  document_id: string;
  locale: LibraryLocale;
  file_path: string;
  file_name: string;
  file_size_bytes: number;
  mime_type: string;
  uploaded_by: string | null;
  created_at: string;
  updated_at: string;
};

/** Forma agregada devuelta al cliente. Siempre incluye al menos 'es'. */
export type LibraryDocument = {
  id: string;
  slug: string | null;
  created_at: string;
  updated_at: string;
  translations: LibraryDocumentTranslation[];
  files: LibraryDocumentFile[];
};
