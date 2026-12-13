import { z } from "zod";

const menuItemSchema = z.object({
  mainIngredient: z.string().optional().default(""),
  mainIngredientId: z.string().uuid().nullable().optional().default(null),
  foodName: z.string().optional().default(""),
  portionGrams: z.number().min(0, "validation.min_zero").optional().default(0),
  secondaryIngredientId: z.string().uuid().nullable().optional().default(null),
});

// Plato obligatorio: el principal es requerido (usado para 1º, 2º y postre)
const requiredCourseSchema = menuItemSchema.extend({
  mainIngredient: z.string().min(1, "quantification.step2.mainIngredientRequired"),
});

// Guarnición solo captura mainIngredient: foodName y portionGrams se ignoran y se
// persisten vacíos (se registran con la del segundo plato).
const garnishSchema = z.object({
  mainIngredient: z.string().optional().default(""),
  mainIngredientId: z.string().uuid().nullable().optional().default(null),
  foodName: z.string().optional().default(""),
  portionGrams: z.number().min(0, "validation.min_zero").optional().default(0),
  secondaryIngredientId: z.string().uuid().nullable().optional().default(null),
});

const platePlateSchema = z.object({
  kg: z.number().min(0, "validation.min_zero").default(0),
  repetitionsCount: z.number().int().min(0, "validation.min_zero").default(0),
  // Gramos por repetición: el usuario los introduce y la herramienta calcula
  // los kg totales (repetitionsKg = repetitionsCount × repetitionsGrams ÷ 1000).
  repetitionsGrams: z.number().min(0, "validation.min_zero").default(0),
  repetitionsKg: z.number().min(0, "validation.min_zero").default(0),
});

export const step1Schema = z.object({
  date: z.string().min(1, "validation.required"),
  shift: z.string().min(1, "validation.required"),
  moduleScope: z.enum(["kitchen", "dining", "both"]).default("both"),
  // Obligatorio y > 0: con 0 comensales no hay registro válido (revisión socios).
  totalDiners: z.number().int().min(1, "validation.min_one"),
});

export const step2Schema = z.object({
  isSingleCourse: z.boolean().default(false),
  menuDescription: z.string().optional().default(""),
  firstCourse: menuItemSchema,
  secondCourse: menuItemSchema,
  garnish: garnishSchema,
  dessert: menuItemSchema,
  bread: menuItemSchema,
});

export const step3Schema = z.object({
  spoiledFoodKg: z.number().min(0, "validation.min_zero").default(0),
  spoiledCauses: z.array(z.string()).default([]),
  spoiledCausesOther: z.string().optional().default(""),
  serviceSurplusKg: z.number().min(0, "validation.min_zero").default(0),
  surplusCauses: z.array(z.string()).default([]),
  surplusCausesOther: z.string().optional().default(""),
  // Bloques «Destino del excedente» (donación + temperatura) y «Destino del MA»
  // (desplegable) de cocina — BUG 01/DARPA-08 v2. El kg por destino ya no se
  // captura a mano: se deriva del DA total del día. Únicos por registro (el
  // bloque del comedor se eliminó; las columnas dining_* quedan como histórico).
  kitchenDonationKg: z.number().min(0, "validation.min_zero").default(0),
  kitchenDonationTemperature: z.string().optional().default(""),
  kitchenDestination: z.string().optional().default(""),
  kitchenComments: z.string().optional().default(""),
});

export const step4Schema = z.object({
  plateFirst: platePlateSchema,
  plateSecond: platePlateSchema,
  plateDessert: platePlateSchema,
  plateBread: platePlateSchema,
  diningCauses: z.array(z.string()).default([]),
  studentTestimonials: z.string().optional().default(""),
  diningComments: z.string().optional().default(""),
});

export const step5Schema = z.object({
  observations: z.string().optional().default(""),
});

export const step6Schema = z.object({
  wasteDestinationDetail: z.string().optional().default(""),
});

export const quantificationSchema = step1Schema
  .merge(step2Schema)
  .merge(step3Schema)
  .merge(step4Schema)
  .merge(step5Schema)
  .merge(step6Schema);

export type QuantificationFormData = z.infer<typeof quantificationSchema>;

// Schemas agrupados para el wizard
export const wizardStep1Schema = step1Schema.extend({
  menuDescription: step2Schema.shape.menuDescription,
  isSingleCourse: step2Schema.shape.isSingleCourse,
});

export const wizardStep2Schema = z.object({
  isSingleCourse: z.boolean().default(false),
  firstCourse: requiredCourseSchema,
  secondCourse: menuItemSchema,  // conditional — validated only if !isSingleCourse
  garnish: step2Schema.shape.garnish,
  dessert: requiredCourseSchema,
  bread: step2Schema.shape.bread,
}).superRefine((data, ctx) => {
  // Segundo plato: principal obligatorio si no es plato único
  if (!data.isSingleCourse && !data.secondCourse.mainIngredient) {
    ctx.addIssue({
      path: ["secondCourse", "mainIngredient"],
      code: "custom",
      message: "quantification.step2.mainIngredientRequired",
    });
  }

  // Primer y segundo plato: secundario OPCIONAL (sin validación de obligatoriedad).

  // Guarnición, postre, pan: secundario debe ser null
  for (const field of ["garnish", "dessert", "bread"] as const) {
    if (data[field].secondaryIngredientId) {
      ctx.addIssue({
        path: [field, "secondaryIngredientId"],
        code: "custom",
        message: "validation.secondary_not_allowed_static_course",
      });
    }
  }
});

// Cocina (mal estado + excedentes + bloque donación/destino) — paso "Cuina"
export const wizardKitchenSchema = step3Schema.pick({
  spoiledFoodKg: true,
  spoiledCauses: true,
  spoiledCausesOther: true,
  serviceSurplusKg: true,
  surplusCauses: true,
  surplusCausesOther: true,
  kitchenDonationKg: true,
  kitchenDonationTemperature: true,
  kitchenDestination: true,
});
// Repeticiones servidas por plato (nº + gramos/repetición) — paso "Repeticions".
// Va antes del MA porque es "servido", no desperdicio (revisión socios 20/07).
export const wizardRepetitionsSchema = step4Schema.pick({
  plateFirst: true,
  plateSecond: true,
  plateDessert: true,
  plateBread: true,
});
// Comedor (solo platos; el bloque donación/destino se eliminó) — paso "Menjador"
export const wizardDiningSchema = step4Schema.pick({
  plateFirst: true,
  plateSecond: true,
  plateDessert: true,
  plateBread: true,
});
// Multi-select de causas de comedor — paso "Causes"
export const wizardDiningCausesSchema = step4Schema.pick({ diningCauses: true });
// Comentarios + observaciones — paso "Comentaris"
export const wizardCommentsSchema = z.object({
  kitchenComments: step3Schema.shape.kitchenComments,
  diningComments: step4Schema.shape.diningComments,
  observations: step5Schema.shape.observations,
});
// Opinión del alumnado — paso "Opinió de l'alumnat"
export const wizardTestimonialsSchema = step4Schema.pick({ studentTestimonials: true });
// Malbaratament global (solo lectura) — paso de cierre, sin validación
export const wizardSummarySchema = z.object({});

export const WIZARD_STEP_SCHEMAS = [
  wizardStep1Schema, // 0 · Dades generals
  wizardStep2Schema, // 1 · Menú
  wizardRepetitionsSchema, // 2 · Repeticions (servit)
  wizardKitchenSchema, // 3 · Cuina
  wizardDiningSchema, // 4 · Menjador
  wizardDiningCausesSchema, // 5 · Causes (comedor)
  wizardCommentsSchema, // 6 · Comentaris
  wizardTestimonialsSchema, // 7 · Opinió de l'alumnat
  wizardSummarySchema, // 8 · Malbaratament global
] as const;

const emptyPlate = { kg: 0, repetitionsCount: 0, repetitionsGrams: 0, repetitionsKg: 0 };

export const DEFAULT_VALUES: QuantificationFormData = {
  date: "",
  shift: "",
  moduleScope: "both",
  totalDiners: 0,
  isSingleCourse: false,
  menuDescription: "",
  firstCourse: { mainIngredient: "", mainIngredientId: null, foodName: "", portionGrams: 0, secondaryIngredientId: null },
  secondCourse: { mainIngredient: "", mainIngredientId: null, foodName: "", portionGrams: 0, secondaryIngredientId: null },
  garnish: { mainIngredient: "", mainIngredientId: null, foodName: "", portionGrams: 0, secondaryIngredientId: null },
  dessert: { mainIngredient: "", mainIngredientId: null, foodName: "", portionGrams: 0, secondaryIngredientId: null },
  bread: { mainIngredient: "", mainIngredientId: null, foodName: "", portionGrams: 0, secondaryIngredientId: null },
  spoiledFoodKg: 0,
  spoiledCauses: [],
  spoiledCausesOther: "",
  serviceSurplusKg: 0,
  surplusCauses: [],
  surplusCausesOther: "",
  kitchenDonationKg: 0,
  kitchenDonationTemperature: "",
  kitchenDestination: "",
  kitchenComments: "",
  plateFirst: { ...emptyPlate },
  plateSecond: { ...emptyPlate },
  plateDessert: { ...emptyPlate },
  plateBread: { ...emptyPlate },
  diningCauses: [],
  studentTestimonials: "",
  diningComments: "",
  observations: "",
  wasteDestinationDetail: "",
};
