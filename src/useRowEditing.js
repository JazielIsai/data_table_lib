import { useRef, useState } from 'react';

const fieldOf = (issue) => {
  const first = issue?.path?.[0];
  return first != null && typeof first === 'object' ? first.key : first;
};

/**
 * Runs a Standard Schema (Zod, Valibot, ArkType…) on a draft row.
 * Returns field messages, row messages for issues no column owns, and the converted value.
 */
async function checkSchema(rowSchema, draft, fields) {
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

/** Row drafts, validation and saving for TableEdit's save mode and immediate edits. */
export function useRowEditing({ columns, saveMode, onSave, rowSchema, visibleFieldsRef }) {
  const [drafts, setDrafts] = useState({});
  const [validation, setValidation] = useState({});
  const [saving, setSaving] = useState({});
  const [saveErrors, setSaveErrors] = useState({});
  const [fileVersions, setFileVersions] = useState({});
  // Schema messages per row, and the fields each row has shown them for.
  const [schemaErrors, setSchemaErrors] = useState({});
  const [touched, setTouched] = useState({});
  const schemaRequest = useRef({});
  const fields = new Set(columns.map((column) => String(column.field)));
  const runSchema = (key, draft) => {
    const id = (schemaRequest.current[key] ?? 0) + 1;
    schemaRequest.current[key] = id;
    return checkSchema(rowSchema, draft, fields).then((result) => {
      if (schemaRequest.current[key] !== id) return null;
      setSchemaErrors((current) => ({ ...current, [key]: result.fields }));
      return result;
    });
  };
  const updateEdit = (event, originalRow, column, id) => {
    const key = String(id);
    const currentValue = saveMode
      ? drafts[key]?.[column.field] ?? originalRow?.[column.field]
      : originalRow?.[column.field];
    let value;
    if (column.type === 'file') value = column.multiple
      ? Array.from(event.target.files ?? []) : event.target.files?.[0] ?? null;
    else if (column.type === 'checkbox' || column.type === 'switch') {
      value = event.target.checked;
    } else if (column.type === 'radio') {
      value = column.options?.find((option) => String(option.value) === event.target.value)?.value
        ?? event.target.value;
    } else if (column.type === 'checkbox-group') {
      const optionValue = column.options?.find((option) =>
        String(option.value) === event.target.value)?.value ?? event.target.value;
      const previous = Array.isArray(currentValue) ? currentValue : [];
      value = event.target.checked
        ? [...previous.filter((item) => String(item) !== String(optionValue)), optionValue]
        : previous.filter((item) => String(item) !== String(optionValue));
    } else value = event.target.value;
    if (!saveMode) {
      if (column.onValueChange) column.onValueChange(value, originalRow, event);
      else column.onChange?.(event, originalRow);
      return;
    }
    const draft = { ...originalRow, ...drafts[key], [column.field]: value };
    setDrafts((current) => ({ ...current, [key]: draft }));
    setSaveErrors((current) => ({ ...current, [key]: '' }));
    if (column.validate) {
      const message = column.validate(value, draft) || '';
      setValidation((current) => ({
        ...current, [key]: { ...current[key], [column.field]: message }
      }));
    }
    if (rowSchema) {
      setTouched((current) => ({ ...current, [key]: { ...current[key], [column.field]: true } }));
      runSchema(key, draft);
    }
  };
  const clearDraft = (key) => {
    setDrafts((current) => { const next = { ...current }; delete next[key]; return next; });
    setValidation((current) => { const next = { ...current }; delete next[key]; return next; });
    setSaveErrors((current) => { const next = { ...current }; delete next[key]; return next; });
    setFileVersions((current) => ({ ...current, [key]: (current[key] ?? 0) + 1 }));
    setSchemaErrors((current) => { const next = { ...current }; delete next[key]; return next; });
    setTouched((current) => { const next = { ...current }; delete next[key]; return next; });
    schemaRequest.current[key] = (schemaRequest.current[key] ?? 0) + 1;
  };
  const saveRow = async (id, originalRow) => {
    const key = String(id);
    const draft = drafts[key];
    if (!draft || !onSave) return;
    const errors = {};
    for (const column of columns) {
      if (column.validate) {
        const message = column.validate(draft[column.field], draft);
        if (message) errors[column.field] = message;
      }
    }
    let saved = draft;
    if (rowSchema) {
      // Saving shows every message, including fields nobody touched yet.
      setTouched((current) => ({ ...current, [key]: Object.fromEntries([...fields].map((field) => [field, true])) }));
      const result = await runSchema(key, draft);
      if (!result) return;
      const hidden = Object.entries(result.fields).filter(([field]) => visibleFieldsRef?.current && !visibleFieldsRef.current.has(field))
        .map(([field, message]) => `${columns.find((column) => String(column.field) === field)?.headerName ?? field}: ${message}`);
      const rowMessages = [...result.row, ...hidden];
      if (rowMessages.length) setSaveErrors((current) => ({ ...current, [key]: rowMessages.join(' · ') }));
      if (!result.value) {
        if (Object.keys(errors).length) setValidation((current) => ({ ...current, [key]: errors }));
        return;
      }
      // Converted values, without losing fields the schema does not describe, such as id.
      saved = { ...draft, ...result.value };
    }
    if (Object.keys(errors).length) {
      setValidation((current) => ({ ...current, [key]: errors }));
      return;
    }
    setSaving((current) => ({ ...current, [key]: true }));
    try {
      await onSave(saved, originalRow);
      clearDraft(key);
    } catch (cause) {
      setSaveErrors((current) => ({ ...current, [key]: cause?.message || 'No se pudo guardar' }));
    } finally {
      setSaving((current) => ({ ...current, [key]: false }));
    }
  };
  // A column's own validate message wins over the schema's for the same field.
  const shownValidation = rowSchema ? Object.fromEntries([...new Set([
    ...Object.keys(validation), ...Object.keys(schemaErrors)])].map((key) => {
    const fromSchema = Object.fromEntries(Object.entries(schemaErrors[key] ?? {})
      .filter(([field]) => touched[key]?.[field]));
    const fromColumns = Object.fromEntries(Object.entries(validation[key] ?? {}).filter(([, message]) => message));
    return [key, { ...fromSchema, ...fromColumns }];
  })) : validation;
  return { drafts, validation: shownValidation, saving, saveErrors, fileVersions, updateEdit, clearDraft,
    saveRow };
}
