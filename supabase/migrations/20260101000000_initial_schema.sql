-- ============================================================================
-- GUSTOS — esquema inicial
--
-- Estado completo de la base de datos en una sola migración: tablas, tipos,
-- funciones, triggers, índices, Row Level Security y permisos del esquema
-- "public", más los buckets de Storage y sus políticas.
--
-- No contiene datos de escuelas ni de personas. Los catálogos (ingredientes y
-- tipos de intervención) van en la migración siguiente.
-- ============================================================================




SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE TYPE "public"."ingredients_locale" AS ENUM (
    'es',
    'ca',
    'eu',
    'en'
);


ALTER TYPE "public"."ingredients_locale" OWNER TO "postgres";


CREATE TYPE "public"."intervention_color" AS ENUM (
    'green',
    'yellow',
    'blue',
    'pink',
    'purple',
    'orange',
    'teal',
    'gray'
);


ALTER TYPE "public"."intervention_color" OWNER TO "postgres";


CREATE TYPE "public"."interventions_locale" AS ENUM (
    'es',
    'ca',
    'eu',
    'en'
);


ALTER TYPE "public"."interventions_locale" OWNER TO "postgres";


CREATE TYPE "public"."library_locale" AS ENUM (
    'es',
    'ca',
    'eu',
    'en'
);


ALTER TYPE "public"."library_locale" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."check_intervention_link_coherence"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
  q_date     DATE;
  q_school   UUID;
  i_start    DATE;
  i_end      DATE;
  i_school   UUID;
BEGIN
  SELECT record_date, school_id INTO q_date, q_school
  FROM daily_records WHERE id = NEW.quantification_id;

  SELECT start_date, end_date, school_id INTO i_start, i_end, i_school
  FROM interventions WHERE id = NEW.intervention_id;

  IF q_school != i_school THEN
    RAISE EXCEPTION 'Quantification and intervention belong to different schools (% vs %)',
      q_school, i_school;
  END IF;

  IF q_date < i_start OR q_date > i_end THEN
    RAISE EXCEPTION 'Quantification date % is outside intervention range [%, %]',
      q_date, i_start, i_end;
  END IF;

  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."check_intervention_link_coherence"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."check_menu_item_ingredient_coherence"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  IF NEW.secondary_ingredient_id IS NOT NULL THEN
    IF NEW.main_ingredient_id IS NULL THEN
      RAISE EXCEPTION 'Cannot set secondary_ingredient_id without main_ingredient_id';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM ingredient_main_secondary_associations
      WHERE main_ingredient_id      = NEW.main_ingredient_id
        AND secondary_ingredient_id = NEW.secondary_ingredient_id
    ) THEN
      RAISE EXCEPTION 'secondary_ingredient_id % is not associated with main_ingredient_id %',
        NEW.secondary_ingredient_id, NEW.main_ingredient_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."check_menu_item_ingredient_coherence"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_superadmin"() RETURNS boolean
    LANGUAGE "sql" SECURITY DEFINER
    AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'superadmin'
  );
$$;


ALTER FUNCTION "public"."is_superadmin"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."prevent_delete_es_file"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  IF OLD.locale = 'es' THEN
    IF EXISTS (
      SELECT 1 FROM library_document_files
      WHERE document_id = OLD.document_id AND locale <> 'es'
    ) THEN
      RAISE EXCEPTION 'No se puede eliminar el idioma ''es'' mientras existan otros idiomas. Elimine el documento completo o elimine antes los otros idiomas.';
    END IF;
  END IF;
  RETURN OLD;
END;
$$;


ALTER FUNCTION "public"."prevent_delete_es_file"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."prevent_delete_es_intervention_type_translation"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  IF OLD.locale = 'es' THEN
    IF EXISTS (
      SELECT 1 FROM intervention_types_translations
      WHERE intervention_type_id = OLD.intervention_type_id AND locale <> 'es'
    ) THEN
      RAISE EXCEPTION 'No se puede eliminar la traducción en español mientras existan otras. Elimine el tipo completo o las otras traducciones primero.';
    END IF;
  END IF;
  RETURN OLD;
END;
$$;


ALTER FUNCTION "public"."prevent_delete_es_intervention_type_translation"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."prevent_delete_es_main_translation"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  IF OLD.locale = 'es' THEN
    IF EXISTS (
      SELECT 1 FROM ingredients_main_translations
      WHERE ingredient_main_id = OLD.ingredient_main_id AND locale <> 'es'
    ) THEN
      RAISE EXCEPTION 'No se puede eliminar la traducción en español mientras existan otras. Elimine el ingrediente completo o las otras traducciones primero.';
    END IF;
  END IF;
  RETURN OLD;
END;
$$;


ALTER FUNCTION "public"."prevent_delete_es_main_translation"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."prevent_delete_es_menu_item_translation"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  IF OLD.locale = 'es' THEN
    IF EXISTS (
      SELECT 1 FROM menu_item_translations
      WHERE menu_item_id = OLD.menu_item_id
        AND locale <> 'es'
    ) THEN
      RAISE EXCEPTION
        'No se puede eliminar la traducción ''es'' de menu_item_translations mientras existan traducciones en otros idiomas para el mismo plato (menu_item_id: %).',
        OLD.menu_item_id;
    END IF;
  END IF;
  RETURN OLD;
END;
$$;


ALTER FUNCTION "public"."prevent_delete_es_menu_item_translation"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."prevent_delete_es_secondary_translation"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  IF OLD.locale = 'es' THEN
    IF EXISTS (
      SELECT 1 FROM ingredients_secondary_translations
      WHERE ingredient_secondary_id = OLD.ingredient_secondary_id AND locale <> 'es'
    ) THEN
      RAISE EXCEPTION 'No se puede eliminar la traducción en español mientras existan otras. Elimine el ingrediente completo o las otras traducciones primero.';
    END IF;
  END IF;
  RETURN OLD;
END;
$$;


ALTER FUNCTION "public"."prevent_delete_es_secondary_translation"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."prevent_delete_es_translation"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  IF OLD.locale = 'es' THEN
    IF EXISTS (
      SELECT 1 FROM library_document_translations
      WHERE document_id = OLD.document_id AND locale <> 'es'
    ) THEN
      RAISE EXCEPTION 'No se puede eliminar el idioma ''es'' mientras existan otros idiomas. Elimine el documento completo o elimine antes los otros idiomas.';
    END IF;
  END IF;
  RETURN OLD;
END;
$$;


ALTER FUNCTION "public"."prevent_delete_es_translation"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."reconcile_record_periods"("p_school_id" "uuid" DEFAULT NULL::"uuid") RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_count INTEGER;
BEGIN
  -- Guard para llamadas runtime vía RPC (SECURITY DEFINER bypassa RLS).
  IF NOT is_superadmin() THEN
    RAISE EXCEPTION 'forbidden: only superadmin can reconcile record periods';
  END IF;

  WITH best AS (
    SELECT DISTINCT ON (dr.id) dr.id AS record_id, qp.id AS new_period_id
    FROM daily_records dr
    JOIN quantification_periods qp
      ON qp.school_id = dr.school_id
     AND dr.record_date BETWEEN qp.start_date AND qp.end_date
    WHERE (p_school_id IS NULL OR dr.school_id = p_school_id)
      AND NOT EXISTS (
        SELECT 1 FROM quantification_periods cur
        WHERE cur.id = dr.period_id
          AND dr.record_date BETWEEN cur.start_date AND cur.end_date
      )
    ORDER BY dr.id, qp.start_date DESC
  )
  UPDATE daily_records dr
  SET period_id = best.new_period_id
  FROM best
  WHERE dr.id = best.record_id
    AND dr.period_id IS DISTINCT FROM best.new_period_id;

  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;


ALTER FUNCTION "public"."reconcile_record_periods"("p_school_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."replace_quantification_children"("p_record_id" "uuid", "p_menu_items" "jsonb", "p_kitchen" "jsonb", "p_dining_waste" "jsonb", "p_dining_causes" "jsonb", "p_menu_translations" "jsonb") RETURNS "void"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
BEGIN
  -- Borrado total de hijos (atómico con las inserciones siguientes)
  DELETE FROM menu_items     WHERE daily_record_id = p_record_id;
  DELETE FROM kitchen_waste  WHERE daily_record_id = p_record_id;
  DELETE FROM dining_waste   WHERE daily_record_id = p_record_id;
  DELETE FROM dining_causes  WHERE daily_record_id = p_record_id;

  -- menu_items (SENTENCIA INDEPENDIENTE)
  INSERT INTO menu_items (
    daily_record_id, course_type, main_ingredient_id, portion_grams, secondary_ingredient_id
  )
  SELECT
    p_record_id,
    e->>'course_type',
    (e->>'main_ingredient_id')::uuid,
    (e->>'portion_grams')::numeric,
    (e->>'secondary_ingredient_id')::uuid
  FROM jsonb_array_elements(COALESCE(p_menu_items, '[]'::jsonb)) AS e;

  -- Traducciones de food_name (SENTENCIA POSTERIOR: ya ve los menu_items insertados,
  -- tanto en el JOIN como en la subconsulta de la política WITH CHECK)
  INSERT INTO menu_item_translations (menu_item_id, locale, food_name)
  SELECT mi.id, tr->>'locale', tr->>'food_name'
  FROM jsonb_array_elements(COALESCE(p_menu_translations, '[]'::jsonb)) AS tr
  JOIN menu_items mi
    ON mi.daily_record_id = p_record_id
   AND mi.course_type = tr->>'course_type'
  WHERE COALESCE(tr->>'food_name', '') <> '';

  -- kitchen_waste (siempre una fila)
  IF p_kitchen IS NOT NULL AND p_kitchen <> 'null'::jsonb THEN
    INSERT INTO kitchen_waste (
      daily_record_id, spoiled_food_kg, service_surplus_kg,
      spoiled_causes, spoiled_causes_other, surplus_causes, surplus_causes_other,
      donation_kg, donation_temperature
    )
    VALUES (
      p_record_id,
      COALESCE((p_kitchen->>'spoiled_food_kg')::numeric, 0),
      COALESCE((p_kitchen->>'service_surplus_kg')::numeric, 0),
      COALESCE(p_kitchen->'spoiled_causes', '[]'::jsonb),
      NULLIF(p_kitchen->>'spoiled_causes_other', ''),
      COALESCE(p_kitchen->'surplus_causes', '[]'::jsonb),
      NULLIF(p_kitchen->>'surplus_causes_other', ''),
      COALESCE((p_kitchen->>'donation_kg')::numeric, 0),
      NULLIF(p_kitchen->>'donation_temperature', '')
    );
  END IF;

  -- dining_waste (una fila por plato) — SIN columna `cause`
  INSERT INTO dining_waste (
    daily_record_id, course_type, waste_kg, repetitions_count, repetitions_kg
  )
  SELECT
    p_record_id,
    e->>'course_type',
    COALESCE((e->>'waste_kg')::numeric, 0),
    COALESCE((e->>'repetitions_count')::int, 0),
    COALESCE((e->>'repetitions_kg')::numeric, 0)
  FROM jsonb_array_elements(COALESCE(p_dining_waste, '[]'::jsonb)) AS e;

  -- dining_causes (siempre una fila) — único multi-select de causas de comedor
  IF p_dining_causes IS NOT NULL AND p_dining_causes <> 'null'::jsonb THEN
    INSERT INTO dining_causes (daily_record_id, causes, student_testimonials)
    VALUES (
      p_record_id,
      COALESCE(p_dining_causes->'causes', '[]'::jsonb),
      NULLIF(p_dining_causes->>'student_testimonials', '')
    );
  END IF;
END $$;


ALTER FUNCTION "public"."replace_quantification_children"("p_record_id" "uuid", "p_menu_items" "jsonb", "p_kitchen" "jsonb", "p_dining_waste" "jsonb", "p_dining_causes" "jsonb", "p_menu_translations" "jsonb") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_ingredients_main_translations_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;


ALTER FUNCTION "public"."update_ingredients_main_translations_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_ingredients_main_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_ingredients_main_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_ingredients_secondary_translations_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;


ALTER FUNCTION "public"."update_ingredients_secondary_translations_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_ingredients_secondary_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;


ALTER FUNCTION "public"."update_ingredients_secondary_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_intervention_types_translations_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;


ALTER FUNCTION "public"."update_intervention_types_translations_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_intervention_types_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;


ALTER FUNCTION "public"."update_intervention_types_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_interventions_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;


ALTER FUNCTION "public"."update_interventions_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_library_document_files_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_library_document_files_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_library_document_translations_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_library_document_translations_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_library_documents_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_library_documents_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_menu_item_translations_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_menu_item_translations_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_period_templates_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;


ALTER FUNCTION "public"."update_period_templates_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_updated_at_column"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_updated_at_column"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."user_school_id"() RETURNS "uuid"
    LANGUAGE "sql" STABLE SECURITY DEFINER
    AS $$
  SELECT school_id FROM profiles WHERE id = auth.uid();
$$;


ALTER FUNCTION "public"."user_school_id"() OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."app_config" (
    "id" integer DEFAULT 1 NOT NULL,
    "base_url" "text",
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_by" "uuid",
    CONSTRAINT "app_config_id_check" CHECK (("id" = 1))
);


ALTER TABLE "public"."app_config" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."daily_records" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "school_id" "uuid" NOT NULL,
    "period_id" "uuid" NOT NULL,
    "record_date" "date" NOT NULL,
    "shift_name" "text",
    "observations" "text",
    "waste_destination" "text",
    "waste_destination_detail" "text",
    "status" "text" DEFAULT 'draft'::"text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "created_by" "uuid",
    "school_year" "text",
    "trimester" "text",
    "menu_description" "text",
    "is_single_course" boolean DEFAULT false NOT NULL,
    "module_scope" "text" DEFAULT 'both'::"text" NOT NULL,
    "kitchen_comments" "text",
    "dining_comments" "text",
    "kitchen_destination" "text",
    "dining_destination" "text",
    "total_diners" integer DEFAULT 0 NOT NULL,
    "kitchen_donation_kg" numeric(8,3) DEFAULT 0 NOT NULL,
    "kitchen_donation_temperature" "text",
    "kitchen_destination_kg" numeric(8,3) DEFAULT 0 NOT NULL,
    "dining_donation_kg" numeric(8,3) DEFAULT 0 NOT NULL,
    "dining_donation_temperature" "text",
    "dining_destination_kg" numeric(8,3) DEFAULT 0 NOT NULL,
    CONSTRAINT "daily_records_module_scope_check" CHECK (("module_scope" = ANY (ARRAY['kitchen'::"text", 'dining'::"text", 'both'::"text"]))),
    CONSTRAINT "daily_records_status_check" CHECK (("status" = ANY (ARRAY['draft'::"text", 'completed'::"text"]))),
    CONSTRAINT "daily_records_trimester_check" CHECK (("trimester" = ANY (ARRAY['first'::"text", 'second'::"text", 'third'::"text"])))
);


ALTER TABLE "public"."daily_records" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."dining_waste" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "daily_record_id" "uuid" NOT NULL,
    "course_type" "text" NOT NULL,
    "waste_kg" numeric(8,3) DEFAULT 0,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "repetitions_count" integer DEFAULT 0 NOT NULL,
    "repetitions_kg" numeric(8,3) DEFAULT 0 NOT NULL,
    CONSTRAINT "dining_waste_course_type_check" CHECK (("course_type" = ANY (ARRAY['first_course'::"text", 'second_course_garnish'::"text", 'dessert'::"text", 'bread'::"text"])))
);


ALTER TABLE "public"."dining_waste" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."kitchen_waste" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "daily_record_id" "uuid" NOT NULL,
    "spoiled_food_kg" numeric(8,3) DEFAULT 0,
    "service_surplus_kg" numeric(8,3) DEFAULT 0,
    "spoiled_causes" "jsonb" DEFAULT '[]'::"jsonb",
    "spoiled_causes_other" "text",
    "surplus_causes" "jsonb" DEFAULT '[]'::"jsonb",
    "surplus_causes_other" "text",
    "donation_kg" numeric(8,3) DEFAULT 0,
    "donation_temperature" "text",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."kitchen_waste" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."daily_calculations" AS
 SELECT "dr"."id" AS "daily_record_id",
    "dr"."school_id",
    "dr"."period_id",
    "dr"."record_date",
    "dr"."total_diners",
    (COALESCE("kw"."spoiled_food_kg", (0)::numeric) + COALESCE("kw"."service_surplus_kg", (0)::numeric)) AS "kitchen_waste_total_kg",
    COALESCE(( SELECT "sum"("dining_waste"."waste_kg") AS "sum"
           FROM "public"."dining_waste"
          WHERE ("dining_waste"."daily_record_id" = "dr"."id")), (0)::numeric) AS "dining_waste_total_kg",
    ((COALESCE("kw"."spoiled_food_kg", (0)::numeric) + COALESCE("kw"."service_surplus_kg", (0)::numeric)) + COALESCE(( SELECT "sum"("dining_waste"."waste_kg") AS "sum"
           FROM "public"."dining_waste"
          WHERE ("dining_waste"."daily_record_id" = "dr"."id")), (0)::numeric)) AS "total_waste_kg",
        CASE
            WHEN ("dr"."total_diners" > 0) THEN (((COALESCE("kw"."spoiled_food_kg", (0)::numeric) + COALESCE("kw"."service_surplus_kg", (0)::numeric)) + COALESCE(( SELECT "sum"("dining_waste"."waste_kg") AS "sum"
               FROM "public"."dining_waste"
              WHERE ("dining_waste"."daily_record_id" = "dr"."id")), (0)::numeric)) / ("dr"."total_diners")::numeric)
            ELSE (0)::numeric
        END AS "waste_per_diner_kg",
    (((COALESCE("kw"."spoiled_food_kg", (0)::numeric) + COALESCE("kw"."service_surplus_kg", (0)::numeric)) + COALESCE(( SELECT "sum"("dining_waste"."waste_kg") AS "sum"
           FROM "public"."dining_waste"
          WHERE ("dining_waste"."daily_record_id" = "dr"."id")), (0)::numeric)) * 5.1) AS "impact_co2_kg",
    (((COALESCE("kw"."spoiled_food_kg", (0)::numeric) + COALESCE("kw"."service_surplus_kg", (0)::numeric)) + COALESCE(( SELECT "sum"("dining_waste"."waste_kg") AS "sum"
           FROM "public"."dining_waste"
          WHERE ("dining_waste"."daily_record_id" = "dr"."id")), (0)::numeric)) * (168)::numeric) AS "impact_land_pt",
    (((COALESCE("kw"."spoiled_food_kg", (0)::numeric) + COALESCE("kw"."service_surplus_kg", (0)::numeric)) + COALESCE(( SELECT "sum"("dining_waste"."waste_kg") AS "sum"
           FROM "public"."dining_waste"
          WHERE ("dining_waste"."daily_record_id" = "dr"."id")), (0)::numeric)) * 8.4) AS "impact_water_m3",
    (((COALESCE("kw"."spoiled_food_kg", (0)::numeric) + COALESCE("kw"."service_surplus_kg", (0)::numeric)) + COALESCE(( SELECT "sum"("dining_waste"."waste_kg") AS "sum"
           FROM "public"."dining_waste"
          WHERE ("dining_waste"."daily_record_id" = "dr"."id")), (0)::numeric)) / 0.45) AS "impact_meals_equivalent",
    (((COALESCE("kw"."spoiled_food_kg", (0)::numeric) + COALESCE("kw"."service_surplus_kg", (0)::numeric)) + COALESCE(( SELECT "sum"("dining_waste"."waste_kg") AS "sum"
           FROM "public"."dining_waste"
          WHERE ("dining_waste"."daily_record_id" = "dr"."id")), (0)::numeric)) * (3)::numeric) AS "impact_economic_eur"
   FROM ("public"."daily_records" "dr"
     LEFT JOIN "public"."kitchen_waste" "kw" ON (("kw"."daily_record_id" = "dr"."id")));


ALTER VIEW "public"."daily_calculations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."dining_causes" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "daily_record_id" "uuid" NOT NULL,
    "causes" "jsonb" DEFAULT '[]'::"jsonb",
    "causes_other" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "student_testimonials" "text"
);


ALTER TABLE "public"."dining_causes" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."email_config" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "contact_to_email" "text" NOT NULL,
    "provider" "text" DEFAULT 'smtp'::"text" NOT NULL,
    "smtp_host" "text",
    "smtp_port" integer DEFAULT 587,
    "smtp_secure" boolean DEFAULT false,
    "smtp_from_name" "text",
    "smtp_from_email" "text",
    "smtp_password" "text",
    "service_api_key" "text",
    "service_from_email" "text",
    "service_from_name" "text",
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "email_config_provider_check" CHECK (("provider" = ANY (ARRAY['smtp'::"text", 'resend'::"text", 'sendgrid'::"text"])))
);


ALTER TABLE "public"."email_config" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."help_document_files" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "slug" "text" NOT NULL,
    "locale" "text" NOT NULL,
    "file_path" "text" NOT NULL,
    "file_name" "text" NOT NULL,
    "file_size_bytes" bigint,
    "uploaded_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "help_document_files_locale_check" CHECK (("locale" = ANY (ARRAY['es'::"text", 'ca'::"text", 'eu'::"text", 'en'::"text"])))
);


ALTER TABLE "public"."help_document_files" OWNER TO "postgres";


COMMENT ON TABLE "public"."help_document_files" IS 'PDF de cada guía de ayuda por idioma (bucket público help). Lectura pública; escritura solo superadmin.';



CREATE TABLE IF NOT EXISTS "public"."ingredient_main_secondary_associations" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "main_ingredient_id" "uuid" NOT NULL,
    "secondary_ingredient_id" "uuid" NOT NULL,
    "display_order" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."ingredient_main_secondary_associations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."ingredients_main" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "slug" "text" NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "display_order" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "course_types" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    CONSTRAINT "ingredients_main_course_types_check" CHECK (("course_types" <@ ARRAY['first_course'::"text", 'second_course'::"text", 'garnish'::"text", 'dessert'::"text", 'bread'::"text"]))
);


ALTER TABLE "public"."ingredients_main" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."ingredients_main_translations" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "ingredient_main_id" "uuid" NOT NULL,
    "locale" "public"."ingredients_locale" NOT NULL,
    "name" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."ingredients_main_translations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."ingredients_secondary" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "slug" "text",
    "is_active" boolean DEFAULT true NOT NULL,
    "display_order" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."ingredients_secondary" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."ingredients_secondary_translations" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "ingredient_secondary_id" "uuid" NOT NULL,
    "locale" "public"."ingredients_locale" NOT NULL,
    "name" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."ingredients_secondary_translations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."intervention_quantification_links" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "intervention_id" "uuid" NOT NULL,
    "quantification_id" "uuid" NOT NULL,
    "auto_added" boolean DEFAULT false NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."intervention_quantification_links" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."intervention_types" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "slug" "text",
    "color" "public"."intervention_color" DEFAULT 'green'::"public"."intervention_color" NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "display_order" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."intervention_types" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."intervention_types_translations" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "intervention_type_id" "uuid" NOT NULL,
    "locale" "public"."interventions_locale" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."intervention_types_translations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."interventions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "school_id" "uuid" NOT NULL,
    "intervention_type_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "start_date" "date" NOT NULL,
    "end_date" "date" NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "chk_interventions_dates" CHECK (("end_date" >= "start_date"))
);


ALTER TABLE "public"."interventions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."invitation_tokens" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "token" "text" NOT NULL,
    "email" "text" NOT NULL,
    "full_name" "text" NOT NULL,
    "role" "text" NOT NULL,
    "school_id" "uuid",
    "locale" "text" DEFAULT 'es'::"text" NOT NULL,
    "uses_remaining" integer DEFAULT 3 NOT NULL,
    "expires_at" timestamp with time zone NOT NULL,
    "accepted_at" timestamp with time zone,
    "invited_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "invitation_tokens_locale_check" CHECK (("locale" = ANY (ARRAY['es'::"text", 'ca'::"text", 'eu'::"text", 'en'::"text"]))),
    CONSTRAINT "invitation_tokens_role_check" CHECK (("role" = ANY (ARRAY['school'::"text", 'superadmin'::"text"])))
);


ALTER TABLE "public"."invitation_tokens" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."library_document_files" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "document_id" "uuid" NOT NULL,
    "locale" "public"."library_locale" NOT NULL,
    "file_path" "text" NOT NULL,
    "file_name" "text" NOT NULL,
    "file_size_bytes" bigint NOT NULL,
    "mime_type" "text" DEFAULT 'application/pdf'::"text" NOT NULL,
    "uploaded_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."library_document_files" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."library_document_translations" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "document_id" "uuid" NOT NULL,
    "locale" "public"."library_locale" NOT NULL,
    "title" "text" NOT NULL,
    "description" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."library_document_translations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."library_documents" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "slug" "text",
    "uploaded_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."library_documents" OWNER TO "postgres";


COMMENT ON TABLE "public"."library_documents" IS 'Documento lógico de la biblioteca. Los textos y archivos por idioma viven en `library_document_translations` y `library_document_files`.';



CREATE TABLE IF NOT EXISTS "public"."menu_item_translations" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "menu_item_id" "uuid" NOT NULL,
    "locale" "text" NOT NULL,
    "food_name" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "menu_item_translations_locale_check" CHECK (("locale" = ANY (ARRAY['es'::"text", 'ca'::"text", 'eu'::"text", 'en'::"text"])))
);


ALTER TABLE "public"."menu_item_translations" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."menu_items" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "daily_record_id" "uuid" NOT NULL,
    "course_type" "text" NOT NULL,
    "portion_grams" numeric(8,2),
    "created_at" timestamp with time zone DEFAULT "now"(),
    "main_ingredient_id" "uuid",
    "secondary_ingredient_id" "uuid",
    CONSTRAINT "menu_items_course_type_check" CHECK (("course_type" = ANY (ARRAY['first_course'::"text", 'second_course'::"text", 'garnish'::"text", 'dessert'::"text", 'bread'::"text"])))
);


ALTER TABLE "public"."menu_items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."password_reset_tokens" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "token" "text" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "uses_remaining" integer DEFAULT 3 NOT NULL,
    "expires_at" timestamp with time zone NOT NULL,
    "used_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."password_reset_tokens" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."period_templates" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "school_year" "text" NOT NULL,
    "period_type" "text" NOT NULL,
    "start_date" "date" NOT NULL,
    "end_date" "date" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "chk_period_template_dates" CHECK (("end_date" >= "start_date")),
    CONSTRAINT "period_templates_period_type_check" CHECK (("period_type" = ANY (ARRAY['before'::"text", 'during'::"text", 'after'::"text"])))
);


ALTER TABLE "public"."period_templates" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "id" "uuid" NOT NULL,
    "role" "text" NOT NULL,
    "school_id" "uuid",
    "full_name" "text",
    "language" "text" DEFAULT 'es'::"text",
    "accepted_terms" boolean DEFAULT false,
    "accepted_terms_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "marketing_opt_in" boolean DEFAULT false NOT NULL,
    "accepted_privacy_at" timestamp with time zone,
    "help_guide_seen_at" timestamp with time zone,
    CONSTRAINT "profiles_language_check" CHECK (("language" = ANY (ARRAY['es'::"text", 'ca'::"text", 'eu'::"text", 'en'::"text"]))),
    CONSTRAINT "profiles_role_check" CHECK (("role" = ANY (ARRAY['superadmin'::"text", 'school'::"text"])))
);


ALTER TABLE "public"."profiles" OWNER TO "postgres";


COMMENT ON COLUMN "public"."profiles"."help_guide_seen_at" IS 'Primera vez que el usuario abrió la guía de uso. NULL = no la ha abierto: el panel de la escuela (/dashboard) muestra la pastilla de la guía.';



CREATE TABLE IF NOT EXISTS "public"."quantification_periods" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "school_id" "uuid" NOT NULL,
    "period_type" "text" NOT NULL,
    "start_date" "date" NOT NULL,
    "end_date" "date" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "school_year" "text",
    "trimester" "text",
    CONSTRAINT "quantification_periods_period_type_check" CHECK (("period_type" = ANY (ARRAY['before'::"text", 'during'::"text", 'after'::"text"]))),
    CONSTRAINT "quantification_periods_trimester_check" CHECK (("trimester" = ANY (ARRAY['first'::"text", 'second'::"text", 'third'::"text"])))
);


ALTER TABLE "public"."quantification_periods" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."record_photos" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "daily_record_id" "uuid" NOT NULL,
    "storage_path" "text" NOT NULL,
    "file_name" "text",
    "file_size" integer,
    "mime_type" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "module" "text" DEFAULT 'general'::"text" NOT NULL,
    CONSTRAINT "record_photos_module_check" CHECK (("module" = ANY (ARRAY['kitchen'::"text", 'dining'::"text", 'general'::"text"])))
);


ALTER TABLE "public"."record_photos" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."school_documents" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "school_id" "uuid" NOT NULL,
    "document_name" "text" NOT NULL,
    "storage_path" "text" NOT NULL,
    "file_size" integer,
    "mime_type" "text",
    "uploaded_by" "uuid",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."school_documents" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."schools" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "location" "text",
    "kitchen_type" "text",
    "default_student_diners" integer DEFAULT 0,
    "default_adult_diners" integer DEFAULT 0,
    "storage_path" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "postal_code" "text",
    "autonomous_community" "text",
    "province" "text",
    "city" "text",
    "language" "text" DEFAULT 'es'::"text",
    CONSTRAINT "schools_kitchen_type_check" CHECK (("kitchen_type" = ANY (ARRAY['in_situ'::"text", 'transported'::"text"]))),
    CONSTRAINT "schools_language_check" CHECK (("language" = ANY (ARRAY['es'::"text", 'ca'::"text", 'eu'::"text", 'en'::"text"])))
);


ALTER TABLE "public"."schools" OWNER TO "postgres";


ALTER TABLE ONLY "public"."app_config"
    ADD CONSTRAINT "app_config_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."daily_records"
    ADD CONSTRAINT "daily_records_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."daily_records"
    ADD CONSTRAINT "daily_records_school_id_record_date_shift_name_key" UNIQUE ("school_id", "record_date", "shift_name");



ALTER TABLE ONLY "public"."dining_causes"
    ADD CONSTRAINT "dining_causes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."dining_waste"
    ADD CONSTRAINT "dining_waste_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."dining_waste"
    ADD CONSTRAINT "dining_waste_record_course_uniq" UNIQUE ("daily_record_id", "course_type");



ALTER TABLE ONLY "public"."email_config"
    ADD CONSTRAINT "email_config_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."help_document_files"
    ADD CONSTRAINT "help_document_files_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."help_document_files"
    ADD CONSTRAINT "help_document_files_slug_locale_key" UNIQUE ("slug", "locale");



ALTER TABLE ONLY "public"."ingredient_main_secondary_associations"
    ADD CONSTRAINT "ingredient_main_secondary_associations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."ingredients_main"
    ADD CONSTRAINT "ingredients_main_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."ingredients_main"
    ADD CONSTRAINT "ingredients_main_slug_key" UNIQUE ("slug");



ALTER TABLE ONLY "public"."ingredients_main_translations"
    ADD CONSTRAINT "ingredients_main_translations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."ingredients_secondary"
    ADD CONSTRAINT "ingredients_secondary_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."ingredients_secondary_translations"
    ADD CONSTRAINT "ingredients_secondary_translations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."intervention_quantification_links"
    ADD CONSTRAINT "intervention_quantification_links_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."intervention_types"
    ADD CONSTRAINT "intervention_types_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."intervention_types_translations"
    ADD CONSTRAINT "intervention_types_translations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."interventions"
    ADD CONSTRAINT "interventions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."invitation_tokens"
    ADD CONSTRAINT "invitation_tokens_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."invitation_tokens"
    ADD CONSTRAINT "invitation_tokens_token_key" UNIQUE ("token");



ALTER TABLE ONLY "public"."kitchen_waste"
    ADD CONSTRAINT "kitchen_waste_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."library_document_files"
    ADD CONSTRAINT "library_document_files_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."library_document_translations"
    ADD CONSTRAINT "library_document_translations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."library_documents"
    ADD CONSTRAINT "library_documents_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."menu_item_translations"
    ADD CONSTRAINT "menu_item_translations_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."menu_items"
    ADD CONSTRAINT "menu_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."menu_items"
    ADD CONSTRAINT "menu_items_record_course_uniq" UNIQUE ("daily_record_id", "course_type");



ALTER TABLE ONLY "public"."password_reset_tokens"
    ADD CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."password_reset_tokens"
    ADD CONSTRAINT "password_reset_tokens_token_key" UNIQUE ("token");



ALTER TABLE ONLY "public"."period_templates"
    ADD CONSTRAINT "period_templates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."quantification_periods"
    ADD CONSTRAINT "quantification_periods_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."record_photos"
    ADD CONSTRAINT "record_photos_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."school_documents"
    ADD CONSTRAINT "school_documents_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."schools"
    ADD CONSTRAINT "schools_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."ingredients_main_translations"
    ADD CONSTRAINT "uq_ingredients_main_translation" UNIQUE ("ingredient_main_id", "locale");



ALTER TABLE ONLY "public"."ingredients_secondary_translations"
    ADD CONSTRAINT "uq_ingredients_secondary_translation" UNIQUE ("ingredient_secondary_id", "locale");



ALTER TABLE ONLY "public"."intervention_quantification_links"
    ADD CONSTRAINT "uq_intervention_quantification" UNIQUE ("intervention_id", "quantification_id");



ALTER TABLE ONLY "public"."intervention_types_translations"
    ADD CONSTRAINT "uq_intervention_type_translation" UNIQUE ("intervention_type_id", "locale");



ALTER TABLE ONLY "public"."library_document_files"
    ADD CONSTRAINT "uq_library_file" UNIQUE ("document_id", "locale");



ALTER TABLE ONLY "public"."library_document_translations"
    ADD CONSTRAINT "uq_library_translation" UNIQUE ("document_id", "locale");



ALTER TABLE ONLY "public"."ingredient_main_secondary_associations"
    ADD CONSTRAINT "uq_main_secondary_association" UNIQUE ("main_ingredient_id", "secondary_ingredient_id");



ALTER TABLE ONLY "public"."menu_item_translations"
    ADD CONSTRAINT "uq_menu_item_translation" UNIQUE ("menu_item_id", "locale");



ALTER TABLE ONLY "public"."period_templates"
    ADD CONSTRAINT "uq_period_template" UNIQUE ("school_year", "period_type");



CREATE INDEX "idx_daily_records_period_id" ON "public"."daily_records" USING "btree" ("period_id");



CREATE INDEX "idx_daily_records_record_date" ON "public"."daily_records" USING "btree" ("record_date");



CREATE INDEX "idx_daily_records_school_date" ON "public"."daily_records" USING "btree" ("school_id", "record_date");



CREATE INDEX "idx_daily_records_school_id" ON "public"."daily_records" USING "btree" ("school_id");



CREATE INDEX "idx_dining_causes_daily_record_id" ON "public"."dining_causes" USING "btree" ("daily_record_id");



CREATE INDEX "idx_dining_waste_daily_record_id" ON "public"."dining_waste" USING "btree" ("daily_record_id");



CREATE INDEX "idx_ingredient_assoc_main_order" ON "public"."ingredient_main_secondary_associations" USING "btree" ("main_ingredient_id", "display_order");



CREATE INDEX "idx_ingredient_assoc_secondary" ON "public"."ingredient_main_secondary_associations" USING "btree" ("secondary_ingredient_id");



CREATE INDEX "idx_ingredients_main_active_order" ON "public"."ingredients_main" USING "btree" ("is_active", "display_order");



CREATE INDEX "idx_ingredients_main_translations_main_locale" ON "public"."ingredients_main_translations" USING "btree" ("ingredient_main_id", "locale");



CREATE INDEX "idx_ingredients_secondary_active_order" ON "public"."ingredients_secondary" USING "btree" ("is_active", "display_order");



CREATE UNIQUE INDEX "idx_ingredients_secondary_slug_unique" ON "public"."ingredients_secondary" USING "btree" ("slug") WHERE ("slug" IS NOT NULL);



CREATE INDEX "idx_ingredients_secondary_translations_secondary_locale" ON "public"."ingredients_secondary_translations" USING "btree" ("ingredient_secondary_id", "locale");



CREATE INDEX "idx_intervention_qlinks_intervention" ON "public"."intervention_quantification_links" USING "btree" ("intervention_id");



CREATE INDEX "idx_intervention_qlinks_quantification" ON "public"."intervention_quantification_links" USING "btree" ("quantification_id");



CREATE INDEX "idx_intervention_type_trans_type_locale" ON "public"."intervention_types_translations" USING "btree" ("intervention_type_id", "locale");



CREATE INDEX "idx_intervention_types_active_order" ON "public"."intervention_types" USING "btree" ("is_active", "display_order");



CREATE UNIQUE INDEX "idx_intervention_types_slug_unique" ON "public"."intervention_types" USING "btree" ("slug") WHERE ("slug" IS NOT NULL);



CREATE INDEX "idx_interventions_school_active" ON "public"."interventions" USING "btree" ("school_id", "is_active");



CREATE INDEX "idx_interventions_school_dates" ON "public"."interventions" USING "btree" ("school_id", "start_date", "end_date");



CREATE INDEX "idx_interventions_type" ON "public"."interventions" USING "btree" ("intervention_type_id");



CREATE INDEX "idx_invitation_tokens_email" ON "public"."invitation_tokens" USING "btree" ("email");



CREATE INDEX "idx_invitation_tokens_token" ON "public"."invitation_tokens" USING "btree" ("token");



CREATE INDEX "idx_kitchen_waste_daily_record_id" ON "public"."kitchen_waste" USING "btree" ("daily_record_id");



CREATE INDEX "idx_menu_item_translations_item_locale" ON "public"."menu_item_translations" USING "btree" ("menu_item_id", "locale");



CREATE INDEX "idx_menu_items_daily_record_id" ON "public"."menu_items" USING "btree" ("daily_record_id");



CREATE INDEX "idx_menu_items_main_ingredient_id" ON "public"."menu_items" USING "btree" ("main_ingredient_id");



CREATE INDEX "idx_menu_items_secondary_ingredient_id" ON "public"."menu_items" USING "btree" ("secondary_ingredient_id");



CREATE INDEX "idx_password_reset_tokens_token" ON "public"."password_reset_tokens" USING "btree" ("token");



CREATE INDEX "idx_password_reset_tokens_user" ON "public"."password_reset_tokens" USING "btree" ("user_id");



CREATE INDEX "idx_period_templates_year" ON "public"."period_templates" USING "btree" ("school_year");



CREATE INDEX "idx_profiles_school_id" ON "public"."profiles" USING "btree" ("school_id");



CREATE INDEX "idx_quantification_periods_school_id" ON "public"."quantification_periods" USING "btree" ("school_id");



CREATE INDEX "idx_record_photos_daily_record_id" ON "public"."record_photos" USING "btree" ("daily_record_id");



CREATE INDEX "idx_school_documents_school_id" ON "public"."school_documents" USING "btree" ("school_id");



CREATE INDEX "library_document_files_doc_locale_idx" ON "public"."library_document_files" USING "btree" ("document_id", "locale");



CREATE INDEX "library_document_translations_doc_locale_idx" ON "public"."library_document_translations" USING "btree" ("document_id", "locale");



CREATE INDEX "library_documents_created_at_idx" ON "public"."library_documents" USING "btree" ("created_at" DESC);



CREATE UNIQUE INDEX "library_documents_slug_unique" ON "public"."library_documents" USING "btree" ("slug") WHERE ("slug" IS NOT NULL);



CREATE OR REPLACE TRIGGER "set_updated_at_daily_records" BEFORE UPDATE ON "public"."daily_records" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "set_updated_at_schools" BEFORE UPDATE ON "public"."schools" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "trg_ingredients_main_translations_updated_at" BEFORE UPDATE ON "public"."ingredients_main_translations" FOR EACH ROW EXECUTE FUNCTION "public"."update_ingredients_main_translations_updated_at"();



CREATE OR REPLACE TRIGGER "trg_ingredients_main_updated_at" BEFORE UPDATE ON "public"."ingredients_main" FOR EACH ROW EXECUTE FUNCTION "public"."update_ingredients_main_updated_at"();



CREATE OR REPLACE TRIGGER "trg_ingredients_secondary_translations_updated_at" BEFORE UPDATE ON "public"."ingredients_secondary_translations" FOR EACH ROW EXECUTE FUNCTION "public"."update_ingredients_secondary_translations_updated_at"();



CREATE OR REPLACE TRIGGER "trg_ingredients_secondary_updated_at" BEFORE UPDATE ON "public"."ingredients_secondary" FOR EACH ROW EXECUTE FUNCTION "public"."update_ingredients_secondary_updated_at"();



CREATE OR REPLACE TRIGGER "trg_intervention_link_coherence" BEFORE INSERT OR UPDATE ON "public"."intervention_quantification_links" FOR EACH ROW EXECUTE FUNCTION "public"."check_intervention_link_coherence"();



CREATE OR REPLACE TRIGGER "trg_intervention_types_translations_updated_at" BEFORE UPDATE ON "public"."intervention_types_translations" FOR EACH ROW EXECUTE FUNCTION "public"."update_intervention_types_translations_updated_at"();



CREATE OR REPLACE TRIGGER "trg_intervention_types_updated_at" BEFORE UPDATE ON "public"."intervention_types" FOR EACH ROW EXECUTE FUNCTION "public"."update_intervention_types_updated_at"();



CREATE OR REPLACE TRIGGER "trg_interventions_updated_at" BEFORE UPDATE ON "public"."interventions" FOR EACH ROW EXECUTE FUNCTION "public"."update_interventions_updated_at"();



CREATE OR REPLACE TRIGGER "trg_library_document_files_updated_at" BEFORE UPDATE ON "public"."library_document_files" FOR EACH ROW EXECUTE FUNCTION "public"."update_library_document_files_updated_at"();



CREATE OR REPLACE TRIGGER "trg_library_document_translations_updated_at" BEFORE UPDATE ON "public"."library_document_translations" FOR EACH ROW EXECUTE FUNCTION "public"."update_library_document_translations_updated_at"();



CREATE OR REPLACE TRIGGER "trg_library_documents_updated_at" BEFORE UPDATE ON "public"."library_documents" FOR EACH ROW EXECUTE FUNCTION "public"."update_library_documents_updated_at"();



CREATE OR REPLACE TRIGGER "trg_menu_item_ingredient_coherence" BEFORE INSERT OR UPDATE ON "public"."menu_items" FOR EACH ROW EXECUTE FUNCTION "public"."check_menu_item_ingredient_coherence"();



CREATE OR REPLACE TRIGGER "trg_menu_item_translations_updated_at" BEFORE UPDATE ON "public"."menu_item_translations" FOR EACH ROW EXECUTE FUNCTION "public"."update_menu_item_translations_updated_at"();



CREATE OR REPLACE TRIGGER "trg_period_templates_updated_at" BEFORE UPDATE ON "public"."period_templates" FOR EACH ROW EXECUTE FUNCTION "public"."update_period_templates_updated_at"();



CREATE OR REPLACE TRIGGER "trg_prevent_delete_es_file" BEFORE DELETE ON "public"."library_document_files" FOR EACH ROW EXECUTE FUNCTION "public"."prevent_delete_es_file"();



CREATE OR REPLACE TRIGGER "trg_prevent_delete_es_intervention_type_translation" BEFORE DELETE ON "public"."intervention_types_translations" FOR EACH ROW EXECUTE FUNCTION "public"."prevent_delete_es_intervention_type_translation"();



CREATE OR REPLACE TRIGGER "trg_prevent_delete_es_main_translation" BEFORE DELETE ON "public"."ingredients_main_translations" FOR EACH ROW EXECUTE FUNCTION "public"."prevent_delete_es_main_translation"();



CREATE OR REPLACE TRIGGER "trg_prevent_delete_es_menu_item_translation" BEFORE DELETE ON "public"."menu_item_translations" FOR EACH ROW EXECUTE FUNCTION "public"."prevent_delete_es_menu_item_translation"();



CREATE OR REPLACE TRIGGER "trg_prevent_delete_es_secondary_translation" BEFORE DELETE ON "public"."ingredients_secondary_translations" FOR EACH ROW EXECUTE FUNCTION "public"."prevent_delete_es_secondary_translation"();



CREATE OR REPLACE TRIGGER "trg_prevent_delete_es_translation" BEFORE DELETE ON "public"."library_document_translations" FOR EACH ROW EXECUTE FUNCTION "public"."prevent_delete_es_translation"();



ALTER TABLE ONLY "public"."app_config"
    ADD CONSTRAINT "app_config_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."daily_records"
    ADD CONSTRAINT "daily_records_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."daily_records"
    ADD CONSTRAINT "daily_records_period_id_fkey" FOREIGN KEY ("period_id") REFERENCES "public"."quantification_periods"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."daily_records"
    ADD CONSTRAINT "daily_records_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."dining_causes"
    ADD CONSTRAINT "dining_causes_daily_record_id_fkey" FOREIGN KEY ("daily_record_id") REFERENCES "public"."daily_records"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."dining_waste"
    ADD CONSTRAINT "dining_waste_daily_record_id_fkey" FOREIGN KEY ("daily_record_id") REFERENCES "public"."daily_records"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."help_document_files"
    ADD CONSTRAINT "help_document_files_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "public"."profiles"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."ingredient_main_secondary_associations"
    ADD CONSTRAINT "ingredient_main_secondary_associat_secondary_ingredient_id_fkey" FOREIGN KEY ("secondary_ingredient_id") REFERENCES "public"."ingredients_secondary"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."ingredient_main_secondary_associations"
    ADD CONSTRAINT "ingredient_main_secondary_associations_main_ingredient_id_fkey" FOREIGN KEY ("main_ingredient_id") REFERENCES "public"."ingredients_main"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."ingredients_main_translations"
    ADD CONSTRAINT "ingredients_main_translations_ingredient_main_id_fkey" FOREIGN KEY ("ingredient_main_id") REFERENCES "public"."ingredients_main"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."ingredients_secondary_translations"
    ADD CONSTRAINT "ingredients_secondary_translations_ingredient_secondary_id_fkey" FOREIGN KEY ("ingredient_secondary_id") REFERENCES "public"."ingredients_secondary"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."intervention_quantification_links"
    ADD CONSTRAINT "intervention_quantification_links_intervention_id_fkey" FOREIGN KEY ("intervention_id") REFERENCES "public"."interventions"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."intervention_quantification_links"
    ADD CONSTRAINT "intervention_quantification_links_quantification_id_fkey" FOREIGN KEY ("quantification_id") REFERENCES "public"."daily_records"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."intervention_types_translations"
    ADD CONSTRAINT "intervention_types_translations_intervention_type_id_fkey" FOREIGN KEY ("intervention_type_id") REFERENCES "public"."intervention_types"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."interventions"
    ADD CONSTRAINT "interventions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."interventions"
    ADD CONSTRAINT "interventions_intervention_type_id_fkey" FOREIGN KEY ("intervention_type_id") REFERENCES "public"."intervention_types"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."interventions"
    ADD CONSTRAINT "interventions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."invitation_tokens"
    ADD CONSTRAINT "invitation_tokens_invited_by_fkey" FOREIGN KEY ("invited_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."invitation_tokens"
    ADD CONSTRAINT "invitation_tokens_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."kitchen_waste"
    ADD CONSTRAINT "kitchen_waste_daily_record_id_fkey" FOREIGN KEY ("daily_record_id") REFERENCES "public"."daily_records"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."library_document_files"
    ADD CONSTRAINT "library_document_files_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "public"."library_documents"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."library_document_files"
    ADD CONSTRAINT "library_document_files_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."library_document_translations"
    ADD CONSTRAINT "library_document_translations_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "public"."library_documents"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."library_documents"
    ADD CONSTRAINT "library_documents_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "auth"."users"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."menu_item_translations"
    ADD CONSTRAINT "menu_item_translations_menu_item_id_fkey" FOREIGN KEY ("menu_item_id") REFERENCES "public"."menu_items"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."menu_items"
    ADD CONSTRAINT "menu_items_daily_record_id_fkey" FOREIGN KEY ("daily_record_id") REFERENCES "public"."daily_records"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."menu_items"
    ADD CONSTRAINT "menu_items_main_ingredient_id_fkey" FOREIGN KEY ("main_ingredient_id") REFERENCES "public"."ingredients_main"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."menu_items"
    ADD CONSTRAINT "menu_items_secondary_ingredient_id_fkey" FOREIGN KEY ("secondary_ingredient_id") REFERENCES "public"."ingredients_secondary"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."password_reset_tokens"
    ADD CONSTRAINT "password_reset_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id");



ALTER TABLE ONLY "public"."quantification_periods"
    ADD CONSTRAINT "quantification_periods_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."record_photos"
    ADD CONSTRAINT "record_photos_daily_record_id_fkey" FOREIGN KEY ("daily_record_id") REFERENCES "public"."daily_records"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."school_documents"
    ADD CONSTRAINT "school_documents_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "public"."schools"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."school_documents"
    ADD CONSTRAINT "school_documents_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "auth"."users"("id");



ALTER TABLE "public"."app_config" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."daily_records" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."dining_causes" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "dining_causes_delete" ON "public"."dining_causes" FOR DELETE USING (("public"."is_superadmin"() OR ("daily_record_id" IN ( SELECT "daily_records"."id"
   FROM "public"."daily_records"
  WHERE ("daily_records"."school_id" = "public"."user_school_id"())))));



CREATE POLICY "dining_causes_insert" ON "public"."dining_causes" FOR INSERT WITH CHECK (("public"."is_superadmin"() OR ("daily_record_id" IN ( SELECT "daily_records"."id"
   FROM "public"."daily_records"
  WHERE ("daily_records"."school_id" = "public"."user_school_id"())))));



CREATE POLICY "dining_causes_select" ON "public"."dining_causes" FOR SELECT USING (("public"."is_superadmin"() OR ("daily_record_id" IN ( SELECT "daily_records"."id"
   FROM "public"."daily_records"
  WHERE ("daily_records"."school_id" = "public"."user_school_id"())))));



CREATE POLICY "dining_causes_update" ON "public"."dining_causes" FOR UPDATE USING (("public"."is_superadmin"() OR ("daily_record_id" IN ( SELECT "daily_records"."id"
   FROM "public"."daily_records"
  WHERE ("daily_records"."school_id" = "public"."user_school_id"()))))) WITH CHECK (("public"."is_superadmin"() OR ("daily_record_id" IN ( SELECT "daily_records"."id"
   FROM "public"."daily_records"
  WHERE ("daily_records"."school_id" = "public"."user_school_id"())))));



ALTER TABLE "public"."dining_waste" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "dining_waste_delete" ON "public"."dining_waste" FOR DELETE USING (("public"."is_superadmin"() OR ("daily_record_id" IN ( SELECT "daily_records"."id"
   FROM "public"."daily_records"
  WHERE ("daily_records"."school_id" = "public"."user_school_id"())))));



CREATE POLICY "dining_waste_insert" ON "public"."dining_waste" FOR INSERT WITH CHECK (("public"."is_superadmin"() OR ("daily_record_id" IN ( SELECT "daily_records"."id"
   FROM "public"."daily_records"
  WHERE ("daily_records"."school_id" = "public"."user_school_id"())))));



CREATE POLICY "dining_waste_select" ON "public"."dining_waste" FOR SELECT USING (("public"."is_superadmin"() OR ("daily_record_id" IN ( SELECT "daily_records"."id"
   FROM "public"."daily_records"
  WHERE ("daily_records"."school_id" = "public"."user_school_id"())))));



CREATE POLICY "dining_waste_update" ON "public"."dining_waste" FOR UPDATE USING (("public"."is_superadmin"() OR ("daily_record_id" IN ( SELECT "daily_records"."id"
   FROM "public"."daily_records"
  WHERE ("daily_records"."school_id" = "public"."user_school_id"()))))) WITH CHECK (("public"."is_superadmin"() OR ("daily_record_id" IN ( SELECT "daily_records"."id"
   FROM "public"."daily_records"
  WHERE ("daily_records"."school_id" = "public"."user_school_id"())))));



CREATE POLICY "documents_delete" ON "public"."school_documents" FOR DELETE USING ("public"."is_superadmin"());



CREATE POLICY "documents_insert" ON "public"."school_documents" FOR INSERT WITH CHECK ("public"."is_superadmin"());



CREATE POLICY "documents_select" ON "public"."school_documents" FOR SELECT USING (("public"."is_superadmin"() OR ("school_id" = "public"."user_school_id"())));



CREATE POLICY "documents_update" ON "public"."school_documents" FOR UPDATE USING ("public"."is_superadmin"());



ALTER TABLE "public"."email_config" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "email_config_superadmin_only" ON "public"."email_config" USING ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."role" = 'superadmin'::"text"))))) WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."role" = 'superadmin'::"text")))));



ALTER TABLE "public"."help_document_files" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "help_document_files_delete" ON "public"."help_document_files" FOR DELETE TO "authenticated" USING ("public"."is_superadmin"());



CREATE POLICY "help_document_files_insert" ON "public"."help_document_files" FOR INSERT TO "authenticated" WITH CHECK ("public"."is_superadmin"());



CREATE POLICY "help_document_files_select" ON "public"."help_document_files" FOR SELECT TO "authenticated", "anon" USING (true);



CREATE POLICY "help_document_files_update" ON "public"."help_document_files" FOR UPDATE TO "authenticated" USING ("public"."is_superadmin"()) WITH CHECK ("public"."is_superadmin"());



CREATE POLICY "ingredient_assoc_delete" ON "public"."ingredient_main_secondary_associations" FOR DELETE TO "authenticated" USING ("public"."is_superadmin"());



CREATE POLICY "ingredient_assoc_insert" ON "public"."ingredient_main_secondary_associations" FOR INSERT TO "authenticated" WITH CHECK ("public"."is_superadmin"());



CREATE POLICY "ingredient_assoc_select" ON "public"."ingredient_main_secondary_associations" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "ingredient_assoc_update" ON "public"."ingredient_main_secondary_associations" FOR UPDATE TO "authenticated" USING ("public"."is_superadmin"());



ALTER TABLE "public"."ingredient_main_secondary_associations" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."ingredients_main" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "ingredients_main_delete" ON "public"."ingredients_main" FOR DELETE TO "authenticated" USING ("public"."is_superadmin"());



CREATE POLICY "ingredients_main_insert" ON "public"."ingredients_main" FOR INSERT TO "authenticated" WITH CHECK ("public"."is_superadmin"());



CREATE POLICY "ingredients_main_select" ON "public"."ingredients_main" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "ingredients_main_t_delete" ON "public"."ingredients_main_translations" FOR DELETE TO "authenticated" USING ("public"."is_superadmin"());



CREATE POLICY "ingredients_main_t_insert" ON "public"."ingredients_main_translations" FOR INSERT TO "authenticated" WITH CHECK ("public"."is_superadmin"());



CREATE POLICY "ingredients_main_t_select" ON "public"."ingredients_main_translations" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "ingredients_main_t_update" ON "public"."ingredients_main_translations" FOR UPDATE TO "authenticated" USING ("public"."is_superadmin"());



ALTER TABLE "public"."ingredients_main_translations" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "ingredients_main_update" ON "public"."ingredients_main" FOR UPDATE TO "authenticated" USING ("public"."is_superadmin"());



ALTER TABLE "public"."ingredients_secondary" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "ingredients_secondary_delete" ON "public"."ingredients_secondary" FOR DELETE TO "authenticated" USING ("public"."is_superadmin"());



CREATE POLICY "ingredients_secondary_insert" ON "public"."ingredients_secondary" FOR INSERT TO "authenticated" WITH CHECK ("public"."is_superadmin"());



CREATE POLICY "ingredients_secondary_select" ON "public"."ingredients_secondary" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "ingredients_secondary_t_delete" ON "public"."ingredients_secondary_translations" FOR DELETE TO "authenticated" USING ("public"."is_superadmin"());



CREATE POLICY "ingredients_secondary_t_insert" ON "public"."ingredients_secondary_translations" FOR INSERT TO "authenticated" WITH CHECK ("public"."is_superadmin"());



CREATE POLICY "ingredients_secondary_t_select" ON "public"."ingredients_secondary_translations" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "ingredients_secondary_t_update" ON "public"."ingredients_secondary_translations" FOR UPDATE TO "authenticated" USING ("public"."is_superadmin"());



ALTER TABLE "public"."ingredients_secondary_translations" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "ingredients_secondary_update" ON "public"."ingredients_secondary" FOR UPDATE TO "authenticated" USING ("public"."is_superadmin"());



CREATE POLICY "intervention_qlinks_delete" ON "public"."intervention_quantification_links" FOR DELETE TO "authenticated" USING (("public"."is_superadmin"() OR (EXISTS ( SELECT 1
   FROM "public"."interventions" "i"
  WHERE (("i"."id" = "intervention_quantification_links"."intervention_id") AND ("i"."school_id" = "public"."user_school_id"()))))));



CREATE POLICY "intervention_qlinks_insert" ON "public"."intervention_quantification_links" FOR INSERT TO "authenticated" WITH CHECK (("public"."is_superadmin"() OR ((EXISTS ( SELECT 1
   FROM "public"."interventions" "i"
  WHERE (("i"."id" = "intervention_quantification_links"."intervention_id") AND ("i"."school_id" = "public"."user_school_id"())))) AND (EXISTS ( SELECT 1
   FROM "public"."daily_records" "dr"
  WHERE (("dr"."id" = "intervention_quantification_links"."quantification_id") AND ("dr"."school_id" = "public"."user_school_id"())))))));



CREATE POLICY "intervention_qlinks_select" ON "public"."intervention_quantification_links" FOR SELECT TO "authenticated" USING (("public"."is_superadmin"() OR (EXISTS ( SELECT 1
   FROM "public"."interventions" "i"
  WHERE (("i"."id" = "intervention_quantification_links"."intervention_id") AND ("i"."school_id" = "public"."user_school_id"()))))));



ALTER TABLE "public"."intervention_quantification_links" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."intervention_types" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "intervention_types_delete" ON "public"."intervention_types" FOR DELETE TO "authenticated" USING ("public"."is_superadmin"());



CREATE POLICY "intervention_types_insert" ON "public"."intervention_types" FOR INSERT TO "authenticated" WITH CHECK ("public"."is_superadmin"());



CREATE POLICY "intervention_types_select" ON "public"."intervention_types" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "intervention_types_trans_delete" ON "public"."intervention_types_translations" FOR DELETE TO "authenticated" USING ("public"."is_superadmin"());



CREATE POLICY "intervention_types_trans_insert" ON "public"."intervention_types_translations" FOR INSERT TO "authenticated" WITH CHECK ("public"."is_superadmin"());



CREATE POLICY "intervention_types_trans_select" ON "public"."intervention_types_translations" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "intervention_types_trans_update" ON "public"."intervention_types_translations" FOR UPDATE TO "authenticated" USING ("public"."is_superadmin"());



ALTER TABLE "public"."intervention_types_translations" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "intervention_types_update" ON "public"."intervention_types" FOR UPDATE TO "authenticated" USING ("public"."is_superadmin"());



ALTER TABLE "public"."interventions" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "interventions_insert" ON "public"."interventions" FOR INSERT TO "authenticated" WITH CHECK (("public"."is_superadmin"() OR ("school_id" = "public"."user_school_id"())));



CREATE POLICY "interventions_select" ON "public"."interventions" FOR SELECT TO "authenticated" USING (("public"."is_superadmin"() OR ("school_id" = "public"."user_school_id"())));



CREATE POLICY "interventions_update" ON "public"."interventions" FOR UPDATE TO "authenticated" USING (("public"."is_superadmin"() OR ("school_id" = "public"."user_school_id"())));



ALTER TABLE "public"."invitation_tokens" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."kitchen_waste" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "kitchen_waste_delete" ON "public"."kitchen_waste" FOR DELETE USING (("public"."is_superadmin"() OR ("daily_record_id" IN ( SELECT "daily_records"."id"
   FROM "public"."daily_records"
  WHERE ("daily_records"."school_id" = "public"."user_school_id"())))));



CREATE POLICY "kitchen_waste_insert" ON "public"."kitchen_waste" FOR INSERT WITH CHECK (("public"."is_superadmin"() OR ("daily_record_id" IN ( SELECT "daily_records"."id"
   FROM "public"."daily_records"
  WHERE ("daily_records"."school_id" = "public"."user_school_id"())))));



CREATE POLICY "kitchen_waste_select" ON "public"."kitchen_waste" FOR SELECT USING (("public"."is_superadmin"() OR ("daily_record_id" IN ( SELECT "daily_records"."id"
   FROM "public"."daily_records"
  WHERE ("daily_records"."school_id" = "public"."user_school_id"())))));



CREATE POLICY "kitchen_waste_update" ON "public"."kitchen_waste" FOR UPDATE USING (("public"."is_superadmin"() OR ("daily_record_id" IN ( SELECT "daily_records"."id"
   FROM "public"."daily_records"
  WHERE ("daily_records"."school_id" = "public"."user_school_id"()))))) WITH CHECK (("public"."is_superadmin"() OR ("daily_record_id" IN ( SELECT "daily_records"."id"
   FROM "public"."daily_records"
  WHERE ("daily_records"."school_id" = "public"."user_school_id"())))));



ALTER TABLE "public"."library_document_files" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "library_document_files_delete" ON "public"."library_document_files" FOR DELETE TO "authenticated" USING ("public"."is_superadmin"());



CREATE POLICY "library_document_files_insert" ON "public"."library_document_files" FOR INSERT TO "authenticated" WITH CHECK ("public"."is_superadmin"());



CREATE POLICY "library_document_files_select" ON "public"."library_document_files" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "library_document_files_update" ON "public"."library_document_files" FOR UPDATE TO "authenticated" USING ("public"."is_superadmin"());



ALTER TABLE "public"."library_document_translations" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "library_document_translations_delete" ON "public"."library_document_translations" FOR DELETE TO "authenticated" USING ("public"."is_superadmin"());



CREATE POLICY "library_document_translations_insert" ON "public"."library_document_translations" FOR INSERT TO "authenticated" WITH CHECK ("public"."is_superadmin"());



CREATE POLICY "library_document_translations_select" ON "public"."library_document_translations" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "library_document_translations_update" ON "public"."library_document_translations" FOR UPDATE TO "authenticated" USING ("public"."is_superadmin"());



ALTER TABLE "public"."library_documents" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "library_documents_delete" ON "public"."library_documents" FOR DELETE TO "authenticated" USING ("public"."is_superadmin"());



CREATE POLICY "library_documents_insert" ON "public"."library_documents" FOR INSERT TO "authenticated" WITH CHECK ("public"."is_superadmin"());



CREATE POLICY "library_documents_select" ON "public"."library_documents" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "library_documents_update" ON "public"."library_documents" FOR UPDATE TO "authenticated" USING ("public"."is_superadmin"());



ALTER TABLE "public"."menu_item_translations" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "menu_item_translations_delete" ON "public"."menu_item_translations" FOR DELETE USING (("public"."is_superadmin"() OR ("menu_item_id" IN ( SELECT "mi"."id"
   FROM ("public"."menu_items" "mi"
     JOIN "public"."daily_records" "dr" ON (("dr"."id" = "mi"."daily_record_id")))
  WHERE ("dr"."school_id" = "public"."user_school_id"())))));



CREATE POLICY "menu_item_translations_insert" ON "public"."menu_item_translations" FOR INSERT WITH CHECK (("public"."is_superadmin"() OR ("menu_item_id" IN ( SELECT "mi"."id"
   FROM ("public"."menu_items" "mi"
     JOIN "public"."daily_records" "dr" ON (("dr"."id" = "mi"."daily_record_id")))
  WHERE ("dr"."school_id" = "public"."user_school_id"())))));



CREATE POLICY "menu_item_translations_select" ON "public"."menu_item_translations" FOR SELECT USING (("public"."is_superadmin"() OR ("menu_item_id" IN ( SELECT "mi"."id"
   FROM ("public"."menu_items" "mi"
     JOIN "public"."daily_records" "dr" ON (("dr"."id" = "mi"."daily_record_id")))
  WHERE ("dr"."school_id" = "public"."user_school_id"())))));



CREATE POLICY "menu_item_translations_update" ON "public"."menu_item_translations" FOR UPDATE USING (("public"."is_superadmin"() OR ("menu_item_id" IN ( SELECT "mi"."id"
   FROM ("public"."menu_items" "mi"
     JOIN "public"."daily_records" "dr" ON (("dr"."id" = "mi"."daily_record_id")))
  WHERE ("dr"."school_id" = "public"."user_school_id"())))));



ALTER TABLE "public"."menu_items" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "menu_items_delete" ON "public"."menu_items" FOR DELETE USING (("public"."is_superadmin"() OR ("daily_record_id" IN ( SELECT "daily_records"."id"
   FROM "public"."daily_records"
  WHERE ("daily_records"."school_id" = "public"."user_school_id"())))));



CREATE POLICY "menu_items_insert" ON "public"."menu_items" FOR INSERT WITH CHECK (("public"."is_superadmin"() OR ("daily_record_id" IN ( SELECT "daily_records"."id"
   FROM "public"."daily_records"
  WHERE ("daily_records"."school_id" = "public"."user_school_id"())))));



CREATE POLICY "menu_items_select" ON "public"."menu_items" FOR SELECT USING (("public"."is_superadmin"() OR ("daily_record_id" IN ( SELECT "daily_records"."id"
   FROM "public"."daily_records"
  WHERE ("daily_records"."school_id" = "public"."user_school_id"())))));



CREATE POLICY "menu_items_update" ON "public"."menu_items" FOR UPDATE USING (("public"."is_superadmin"() OR ("daily_record_id" IN ( SELECT "daily_records"."id"
   FROM "public"."daily_records"
  WHERE ("daily_records"."school_id" = "public"."user_school_id"()))))) WITH CHECK (("public"."is_superadmin"() OR ("daily_record_id" IN ( SELECT "daily_records"."id"
   FROM "public"."daily_records"
  WHERE ("daily_records"."school_id" = "public"."user_school_id"())))));



ALTER TABLE "public"."password_reset_tokens" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."period_templates" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "period_templates_delete" ON "public"."period_templates" FOR DELETE TO "authenticated" USING ("public"."is_superadmin"());



CREATE POLICY "period_templates_insert" ON "public"."period_templates" FOR INSERT TO "authenticated" WITH CHECK ("public"."is_superadmin"());



CREATE POLICY "period_templates_select" ON "public"."period_templates" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "period_templates_update" ON "public"."period_templates" FOR UPDATE TO "authenticated" USING ("public"."is_superadmin"());



CREATE POLICY "periods_delete" ON "public"."quantification_periods" FOR DELETE USING ("public"."is_superadmin"());



CREATE POLICY "periods_insert" ON "public"."quantification_periods" FOR INSERT WITH CHECK ("public"."is_superadmin"());



CREATE POLICY "periods_select" ON "public"."quantification_periods" FOR SELECT USING (("public"."is_superadmin"() OR ("school_id" = "public"."user_school_id"())));



CREATE POLICY "periods_update" ON "public"."quantification_periods" FOR UPDATE USING ("public"."is_superadmin"());



CREATE POLICY "photos_delete" ON "public"."record_photos" FOR DELETE USING (("public"."is_superadmin"() OR ("daily_record_id" IN ( SELECT "daily_records"."id"
   FROM "public"."daily_records"
  WHERE ("daily_records"."school_id" = "public"."user_school_id"())))));



CREATE POLICY "photos_insert" ON "public"."record_photos" FOR INSERT WITH CHECK (("public"."is_superadmin"() OR ("daily_record_id" IN ( SELECT "daily_records"."id"
   FROM "public"."daily_records"
  WHERE ("daily_records"."school_id" = "public"."user_school_id"())))));



CREATE POLICY "photos_select" ON "public"."record_photos" FOR SELECT USING (("public"."is_superadmin"() OR ("daily_record_id" IN ( SELECT "daily_records"."id"
   FROM "public"."daily_records"
  WHERE ("daily_records"."school_id" = "public"."user_school_id"())))));



ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "profiles_delete" ON "public"."profiles" FOR DELETE USING ("public"."is_superadmin"());



CREATE POLICY "profiles_insert" ON "public"."profiles" FOR INSERT WITH CHECK (("public"."is_superadmin"() OR ("id" = "auth"."uid"())));



CREATE POLICY "profiles_select" ON "public"."profiles" FOR SELECT USING (("public"."is_superadmin"() OR ("id" = "auth"."uid"()) OR ("school_id" = "public"."user_school_id"())));



CREATE POLICY "profiles_update" ON "public"."profiles" FOR UPDATE USING (("public"."is_superadmin"() OR ("id" = "auth"."uid"())));



ALTER TABLE "public"."quantification_periods" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."record_photos" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "records_delete" ON "public"."daily_records" FOR DELETE USING (("public"."is_superadmin"() OR ("school_id" = "public"."user_school_id"())));



CREATE POLICY "records_insert" ON "public"."daily_records" FOR INSERT WITH CHECK (("public"."is_superadmin"() OR ("school_id" = "public"."user_school_id"())));



CREATE POLICY "records_select" ON "public"."daily_records" FOR SELECT USING (("public"."is_superadmin"() OR ("school_id" = "public"."user_school_id"())));



CREATE POLICY "records_update" ON "public"."daily_records" FOR UPDATE USING (("public"."is_superadmin"() OR ("school_id" = "public"."user_school_id"()))) WITH CHECK (("public"."is_superadmin"() OR ("school_id" = "public"."user_school_id"())));



ALTER TABLE "public"."school_documents" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."schools" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "schools_delete" ON "public"."schools" FOR DELETE USING ("public"."is_superadmin"());



CREATE POLICY "schools_insert" ON "public"."schools" FOR INSERT WITH CHECK ("public"."is_superadmin"());



CREATE POLICY "schools_select" ON "public"."schools" FOR SELECT USING (("public"."is_superadmin"() OR ("id" = "public"."user_school_id"())));



CREATE POLICY "schools_update" ON "public"."schools" FOR UPDATE USING ("public"."is_superadmin"());





ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";






















































































































































GRANT ALL ON FUNCTION "public"."check_intervention_link_coherence"() TO "anon";
GRANT ALL ON FUNCTION "public"."check_intervention_link_coherence"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_intervention_link_coherence"() TO "service_role";



GRANT ALL ON FUNCTION "public"."check_menu_item_ingredient_coherence"() TO "anon";
GRANT ALL ON FUNCTION "public"."check_menu_item_ingredient_coherence"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_menu_item_ingredient_coherence"() TO "service_role";



GRANT ALL ON FUNCTION "public"."is_superadmin"() TO "anon";
GRANT ALL ON FUNCTION "public"."is_superadmin"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_superadmin"() TO "service_role";



GRANT ALL ON FUNCTION "public"."prevent_delete_es_file"() TO "anon";
GRANT ALL ON FUNCTION "public"."prevent_delete_es_file"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."prevent_delete_es_file"() TO "service_role";



GRANT ALL ON FUNCTION "public"."prevent_delete_es_intervention_type_translation"() TO "anon";
GRANT ALL ON FUNCTION "public"."prevent_delete_es_intervention_type_translation"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."prevent_delete_es_intervention_type_translation"() TO "service_role";



GRANT ALL ON FUNCTION "public"."prevent_delete_es_main_translation"() TO "anon";
GRANT ALL ON FUNCTION "public"."prevent_delete_es_main_translation"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."prevent_delete_es_main_translation"() TO "service_role";



GRANT ALL ON FUNCTION "public"."prevent_delete_es_menu_item_translation"() TO "anon";
GRANT ALL ON FUNCTION "public"."prevent_delete_es_menu_item_translation"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."prevent_delete_es_menu_item_translation"() TO "service_role";



GRANT ALL ON FUNCTION "public"."prevent_delete_es_secondary_translation"() TO "anon";
GRANT ALL ON FUNCTION "public"."prevent_delete_es_secondary_translation"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."prevent_delete_es_secondary_translation"() TO "service_role";



GRANT ALL ON FUNCTION "public"."prevent_delete_es_translation"() TO "anon";
GRANT ALL ON FUNCTION "public"."prevent_delete_es_translation"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."prevent_delete_es_translation"() TO "service_role";



GRANT ALL ON FUNCTION "public"."reconcile_record_periods"("p_school_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."reconcile_record_periods"("p_school_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."reconcile_record_periods"("p_school_id" "uuid") TO "service_role";



REVOKE ALL ON FUNCTION "public"."replace_quantification_children"("p_record_id" "uuid", "p_menu_items" "jsonb", "p_kitchen" "jsonb", "p_dining_waste" "jsonb", "p_dining_causes" "jsonb", "p_menu_translations" "jsonb") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."replace_quantification_children"("p_record_id" "uuid", "p_menu_items" "jsonb", "p_kitchen" "jsonb", "p_dining_waste" "jsonb", "p_dining_causes" "jsonb", "p_menu_translations" "jsonb") TO "anon";
GRANT ALL ON FUNCTION "public"."replace_quantification_children"("p_record_id" "uuid", "p_menu_items" "jsonb", "p_kitchen" "jsonb", "p_dining_waste" "jsonb", "p_dining_causes" "jsonb", "p_menu_translations" "jsonb") TO "authenticated";
GRANT ALL ON FUNCTION "public"."replace_quantification_children"("p_record_id" "uuid", "p_menu_items" "jsonb", "p_kitchen" "jsonb", "p_dining_waste" "jsonb", "p_dining_causes" "jsonb", "p_menu_translations" "jsonb") TO "service_role";



GRANT ALL ON FUNCTION "public"."update_ingredients_main_translations_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_ingredients_main_translations_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_ingredients_main_translations_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_ingredients_main_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_ingredients_main_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_ingredients_main_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_ingredients_secondary_translations_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_ingredients_secondary_translations_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_ingredients_secondary_translations_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_ingredients_secondary_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_ingredients_secondary_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_ingredients_secondary_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_intervention_types_translations_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_intervention_types_translations_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_intervention_types_translations_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_intervention_types_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_intervention_types_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_intervention_types_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_interventions_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_interventions_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_interventions_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_library_document_files_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_library_document_files_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_library_document_files_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_library_document_translations_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_library_document_translations_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_library_document_translations_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_library_documents_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_library_documents_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_library_documents_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_menu_item_translations_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_menu_item_translations_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_menu_item_translations_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_period_templates_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_period_templates_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_period_templates_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "service_role";



GRANT ALL ON FUNCTION "public"."user_school_id"() TO "anon";
GRANT ALL ON FUNCTION "public"."user_school_id"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."user_school_id"() TO "service_role";


















GRANT ALL ON TABLE "public"."app_config" TO "anon";
GRANT ALL ON TABLE "public"."app_config" TO "authenticated";
GRANT ALL ON TABLE "public"."app_config" TO "service_role";



GRANT ALL ON TABLE "public"."daily_records" TO "anon";
GRANT ALL ON TABLE "public"."daily_records" TO "authenticated";
GRANT ALL ON TABLE "public"."daily_records" TO "service_role";



GRANT ALL ON TABLE "public"."dining_waste" TO "anon";
GRANT ALL ON TABLE "public"."dining_waste" TO "authenticated";
GRANT ALL ON TABLE "public"."dining_waste" TO "service_role";



GRANT ALL ON TABLE "public"."kitchen_waste" TO "anon";
GRANT ALL ON TABLE "public"."kitchen_waste" TO "authenticated";
GRANT ALL ON TABLE "public"."kitchen_waste" TO "service_role";



GRANT ALL ON TABLE "public"."daily_calculations" TO "anon";
GRANT ALL ON TABLE "public"."daily_calculations" TO "authenticated";
GRANT ALL ON TABLE "public"."daily_calculations" TO "service_role";



GRANT ALL ON TABLE "public"."dining_causes" TO "anon";
GRANT ALL ON TABLE "public"."dining_causes" TO "authenticated";
GRANT ALL ON TABLE "public"."dining_causes" TO "service_role";



GRANT ALL ON TABLE "public"."email_config" TO "anon";
GRANT ALL ON TABLE "public"."email_config" TO "authenticated";
GRANT ALL ON TABLE "public"."email_config" TO "service_role";



GRANT ALL ON TABLE "public"."help_document_files" TO "anon";
GRANT ALL ON TABLE "public"."help_document_files" TO "authenticated";
GRANT ALL ON TABLE "public"."help_document_files" TO "service_role";



GRANT ALL ON TABLE "public"."ingredient_main_secondary_associations" TO "anon";
GRANT ALL ON TABLE "public"."ingredient_main_secondary_associations" TO "authenticated";
GRANT ALL ON TABLE "public"."ingredient_main_secondary_associations" TO "service_role";



GRANT ALL ON TABLE "public"."ingredients_main" TO "anon";
GRANT ALL ON TABLE "public"."ingredients_main" TO "authenticated";
GRANT ALL ON TABLE "public"."ingredients_main" TO "service_role";



GRANT ALL ON TABLE "public"."ingredients_main_translations" TO "anon";
GRANT ALL ON TABLE "public"."ingredients_main_translations" TO "authenticated";
GRANT ALL ON TABLE "public"."ingredients_main_translations" TO "service_role";



GRANT ALL ON TABLE "public"."ingredients_secondary" TO "anon";
GRANT ALL ON TABLE "public"."ingredients_secondary" TO "authenticated";
GRANT ALL ON TABLE "public"."ingredients_secondary" TO "service_role";



GRANT ALL ON TABLE "public"."ingredients_secondary_translations" TO "anon";
GRANT ALL ON TABLE "public"."ingredients_secondary_translations" TO "authenticated";
GRANT ALL ON TABLE "public"."ingredients_secondary_translations" TO "service_role";



GRANT ALL ON TABLE "public"."intervention_quantification_links" TO "anon";
GRANT ALL ON TABLE "public"."intervention_quantification_links" TO "authenticated";
GRANT ALL ON TABLE "public"."intervention_quantification_links" TO "service_role";



GRANT ALL ON TABLE "public"."intervention_types" TO "anon";
GRANT ALL ON TABLE "public"."intervention_types" TO "authenticated";
GRANT ALL ON TABLE "public"."intervention_types" TO "service_role";



GRANT ALL ON TABLE "public"."intervention_types_translations" TO "anon";
GRANT ALL ON TABLE "public"."intervention_types_translations" TO "authenticated";
GRANT ALL ON TABLE "public"."intervention_types_translations" TO "service_role";



GRANT ALL ON TABLE "public"."interventions" TO "anon";
GRANT ALL ON TABLE "public"."interventions" TO "authenticated";
GRANT ALL ON TABLE "public"."interventions" TO "service_role";



GRANT ALL ON TABLE "public"."invitation_tokens" TO "anon";
GRANT ALL ON TABLE "public"."invitation_tokens" TO "authenticated";
GRANT ALL ON TABLE "public"."invitation_tokens" TO "service_role";



GRANT ALL ON TABLE "public"."library_document_files" TO "anon";
GRANT ALL ON TABLE "public"."library_document_files" TO "authenticated";
GRANT ALL ON TABLE "public"."library_document_files" TO "service_role";



GRANT ALL ON TABLE "public"."library_document_translations" TO "anon";
GRANT ALL ON TABLE "public"."library_document_translations" TO "authenticated";
GRANT ALL ON TABLE "public"."library_document_translations" TO "service_role";



GRANT ALL ON TABLE "public"."library_documents" TO "anon";
GRANT ALL ON TABLE "public"."library_documents" TO "authenticated";
GRANT ALL ON TABLE "public"."library_documents" TO "service_role";



GRANT ALL ON TABLE "public"."menu_item_translations" TO "anon";
GRANT ALL ON TABLE "public"."menu_item_translations" TO "authenticated";
GRANT ALL ON TABLE "public"."menu_item_translations" TO "service_role";



GRANT ALL ON TABLE "public"."menu_items" TO "anon";
GRANT ALL ON TABLE "public"."menu_items" TO "authenticated";
GRANT ALL ON TABLE "public"."menu_items" TO "service_role";



GRANT ALL ON TABLE "public"."password_reset_tokens" TO "anon";
GRANT ALL ON TABLE "public"."password_reset_tokens" TO "authenticated";
GRANT ALL ON TABLE "public"."password_reset_tokens" TO "service_role";



GRANT ALL ON TABLE "public"."period_templates" TO "anon";
GRANT ALL ON TABLE "public"."period_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."period_templates" TO "service_role";



GRANT ALL ON TABLE "public"."profiles" TO "anon";
GRANT ALL ON TABLE "public"."profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."profiles" TO "service_role";



GRANT ALL ON TABLE "public"."quantification_periods" TO "anon";
GRANT ALL ON TABLE "public"."quantification_periods" TO "authenticated";
GRANT ALL ON TABLE "public"."quantification_periods" TO "service_role";



GRANT ALL ON TABLE "public"."record_photos" TO "anon";
GRANT ALL ON TABLE "public"."record_photos" TO "authenticated";
GRANT ALL ON TABLE "public"."record_photos" TO "service_role";



GRANT ALL ON TABLE "public"."school_documents" TO "anon";
GRANT ALL ON TABLE "public"."school_documents" TO "authenticated";
GRANT ALL ON TABLE "public"."school_documents" TO "service_role";



GRANT ALL ON TABLE "public"."schools" TO "anon";
GRANT ALL ON TABLE "public"."schools" TO "authenticated";
GRANT ALL ON TABLE "public"."schools" TO "service_role";









ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";


-- ============================================================================
-- Fila única de configuración global (la aplicación la actualiza, no la crea)
-- ============================================================================

INSERT INTO "public"."app_config" ("id") VALUES (1) ON CONFLICT DO NOTHING;


-- ============================================================================
-- Storage: buckets
--   schools  privado  fotos, logo y documentos de cada escuela
--   library  privado  biblioteca de documentos PDF
--   help     público  guía de uso en PDF
-- ============================================================================

INSERT INTO "storage"."buckets" ("id", "name", "public", "file_size_limit", "allowed_mime_types") VALUES
	('schools', 'schools', false, 20971520, '{image/jpeg,image/png,image/webp,application/pdf}'),
	('library', 'library', false, 20971520, '{application/pdf}'),
	('help', 'help', true, 20971520, '{application/pdf}')
ON CONFLICT ("id") DO NOTHING;


-- ============================================================================
-- Storage: políticas sobre storage.objects
-- ============================================================================

CREATE POLICY "help_storage_delete" ON "storage"."objects" FOR DELETE TO "authenticated" USING ((("bucket_id" = 'help'::"text") AND "public"."is_superadmin"()));

CREATE POLICY "help_storage_insert" ON "storage"."objects" FOR INSERT TO "authenticated" WITH CHECK ((("bucket_id" = 'help'::"text") AND "public"."is_superadmin"()));

CREATE POLICY "help_storage_select" ON "storage"."objects" FOR SELECT TO "authenticated", "anon" USING (("bucket_id" = 'help'::"text"));

CREATE POLICY "help_storage_update" ON "storage"."objects" FOR UPDATE TO "authenticated" USING ((("bucket_id" = 'help'::"text") AND "public"."is_superadmin"()));

CREATE POLICY "library_storage_delete" ON "storage"."objects" FOR DELETE TO "authenticated" USING ((("bucket_id" = 'library'::"text") AND "public"."is_superadmin"()));

CREATE POLICY "library_storage_insert" ON "storage"."objects" FOR INSERT TO "authenticated" WITH CHECK ((("bucket_id" = 'library'::"text") AND "public"."is_superadmin"()));

CREATE POLICY "library_storage_select" ON "storage"."objects" FOR SELECT TO "authenticated" USING (("bucket_id" = 'library'::"text"));

CREATE POLICY "library_storage_update" ON "storage"."objects" FOR UPDATE TO "authenticated" USING ((("bucket_id" = 'library'::"text") AND "public"."is_superadmin"()));

CREATE POLICY "schools_storage_delete" ON "storage"."objects" FOR DELETE TO "authenticated" USING ((("bucket_id" = 'schools'::"text") AND ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."role" = 'superadmin'::"text")))) OR ("name" ~~ (('%'::"text" || ( SELECT ("profiles"."school_id")::"text" AS "school_id"
   FROM "public"."profiles"
  WHERE ("profiles"."id" = "auth"."uid"()))) || '%'::"text")))));

CREATE POLICY "schools_storage_insert" ON "storage"."objects" FOR INSERT TO "authenticated" WITH CHECK ((("bucket_id" = 'schools'::"text") AND ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."role" = 'superadmin'::"text")))) OR ("name" ~~ (('%'::"text" || ( SELECT ("profiles"."school_id")::"text" AS "school_id"
   FROM "public"."profiles"
  WHERE ("profiles"."id" = "auth"."uid"()))) || '%'::"text")))));

CREATE POLICY "schools_storage_select" ON "storage"."objects" FOR SELECT TO "authenticated" USING ((("bucket_id" = 'schools'::"text") AND ((EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."role" = 'superadmin'::"text")))) OR ("name" ~~ (('%'::"text" || ( SELECT ("profiles"."school_id")::"text" AS "school_id"
   FROM "public"."profiles"
  WHERE ("profiles"."id" = "auth"."uid"()))) || '%'::"text")))));

CREATE POLICY "schools_storage_update" ON "storage"."objects" FOR UPDATE TO "authenticated" USING ((("bucket_id" = 'schools'::"text") AND (EXISTS ( SELECT 1
   FROM "public"."profiles"
  WHERE (("profiles"."id" = "auth"."uid"()) AND ("profiles"."role" = 'superadmin'::"text"))))));

