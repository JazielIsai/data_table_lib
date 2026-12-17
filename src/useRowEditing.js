import { useState } from 'react';

/** Row drafts, validation and saving for TableEdit's save mode and immediate edits. */
export function useRowEditing({ columns, saveMode, onSave }) {
  const [drafts, setDrafts] = useState({});
  const [validation, setValidation] = useState({});
  const [saving, setSaving] = useState({});
  const [saveErrors, setSaveErrors] = useState({});
  const [fileVersions, setFileVersions] = useState({});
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
  };
  const clearDraft = (key) => {
    setDrafts((current) => { const next = { ...current }; delete next[key]; return next; });
    setValidation((current) => { const next = { ...current }; delete next[key]; return next; });
    setSaveErrors((current) => { const next = { ...current }; delete next[key]; return next; });
    setFileVersions((current) => ({ ...current, [key]: (current[key] ?? 0) + 1 }));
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
    if (Object.keys(errors).length) {
      setValidation((current) => ({ ...current, [key]: errors }));
      return;
    }
    setSaving((current) => ({ ...current, [key]: true }));
    try {
      await onSave(draft, originalRow);
      clearDraft(key);
    } catch (cause) {
      setSaveErrors((current) => ({ ...current, [key]: cause?.message || 'No se pudo guardar' }));
    } finally {
      setSaving((current) => ({ ...current, [key]: false }));
    }
  };
  return { drafts, validation, saving, saveErrors, fileVersions, updateEdit, clearDraft, saveRow };
}
