const fieldOf = (issue) => {
  const first = issue?.path?.[0];
  return first != null && typeof first === 'object' ? first.key : first;
};

/**
 * Runs a Standard Schema (Zod, Valibot, ArkType…) on a draft row.
 * Returns field messages, row messages for issues no column owns, and the converted value.
 */
export async function checkSchema(rowSchema, draft, fields) {
  try {
    const result = await rowSchema['~standard'].validate(draft);
    if (!result.issues) return { fields: {}, row: [], value: result.value };
    const byField = {};
    const row = [];
    for (const issue of result.issues) {
      const field = fieldOf(issue);
      if (field != null && fields.has(String(field))) byField[field] ??= issue.message;
      else row.push(issue.message);
    }
    return { fields: byField, row, value: null };
  } catch (cause) {
    return { fields: {}, row: [cause?.message || String(cause)], value: null };
  }
}
