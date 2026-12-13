import type { FieldValues, Resolver } from "react-hook-form";
import { toNestErrors } from "@hookform/resolvers";
import type { z } from "zod";

/**
 * Custom zodResolver to work around type incompatibilities between
 * zod v4.3 and @hookform/resolvers.
 */
export function zodResolver<T extends FieldValues>(
  schema: z.ZodType<T>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): Resolver<T, any, T> {
  return async (values, _context, options) => {
    const result = schema.safeParse(values);

    if (result.success) {
      return { values: result.data, errors: {} };
    }

    const fieldErrors: Record<string, { message: string; type: string }> = {};
    for (const issue of result.error.issues) {
      const path = issue.path.join(".");
      if (path && !fieldErrors[path]) {
        fieldErrors[path] = { message: issue.message, type: issue.code };
      }
    }

    return {
      values: {},
      errors: toNestErrors(fieldErrors, options),
    };
  };
}
