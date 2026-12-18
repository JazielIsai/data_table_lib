import { ActionIcon, isActionIconName } from './ActionIcon.jsx';
import { ImageCell } from './ImageCell.jsx';
import { UploadCell } from './UploadCell.jsx';

export function SelectionHeader({ checked, mixed, onChange, label }) {
  return <input type="checkbox" checked={checked} aria-checked={mixed ? 'mixed' : checked}
    aria-label={label} onChange={onChange}
    ref={(node) => { if (node) node.indeterminate = mixed; }} />;
}

export function ActionButton({ action, onClick, disabled }) {
  const icon = action.icon ?? (isActionIconName(action.iconName)
    ? <ActionIcon name={action.iconName} /> : null);
  const accessibleName = action.ariaLabel ?? (typeof action.label === 'string' ? action.label : undefined);
  const iconOnly = Boolean(icon && accessibleName && (action.iconOnly || action.label == null));
  const variant = ['primary', 'danger'].includes(action.variant) ? action.variant : 'default';

  return <button type="button"
    className={`dt-button dt-action-button dt-action-${variant} ${iconOnly ? 'dt-icon-only' : ''} ${action.className ?? ''}`.trim()}
    style={action.style} disabled={disabled || action.disabled}
    aria-label={accessibleName} title={iconOnly ? accessibleName : undefined}
    onClick={onClick}>
    {icon && action.iconPosition !== 'end' && <span className="dt-action-symbol">{icon}</span>}
    {action.label != null && <span className={iconOnly ? 'dt-visually-hidden' : 'dt-action-label'}>{action.label}</span>}
    {icon && action.iconPosition === 'end' && <span className="dt-action-symbol">{icon}</span>}
  </button>;
}

export function cellContent({ row, column, rowIndex, rowId, imageView, imageOpenLabel, onImageOpen,
  editable, saveMode, onEdit, error, errorId, disabled, fileVersion, selectOptionLabel, words, photoUpload }) {
  const value = row?.[column.field];
  const label = column.headerName || column.field;
  const canEdit = editable && column.editable !== false;
  const interactive = canEdit && (saveMode || column.onChange || column.onValueChange);
  if (typeof column.renderCell === 'function') return column.renderCell(value, row, rowIndex);
  if (column.type === 'image' && canEdit && column.upload && photoUpload) return <UploadCell value={value}
    row={row} column={column} view={imageView} openLabel={imageOpenLabel} words={words} label={label}
    disabled={disabled} upload={photoUpload}
    onOpen={column.previewable || column.onImageClick ? () => onImageOpen(value, row, column) : undefined} />;
  if (column.type === 'image') return <ImageCell value={value} row={row} column={column}
    view={imageView} openLabel={imageOpenLabel} labels={words}
    onOpen={column.previewable || column.onImageClick ? () => onImageOpen(value, row, column) : undefined} />;

  if (column.type === 'button') {
    return <ActionButton action={column} disabled={disabled || !column.onClick}
      onClick={(event) => column.onClick?.(event, row)} />;
  }

  if (column.type === 'checkbox' || column.type === 'switch') {
    const checked = Boolean(value);
    return <label className={`dt-boolean dt-boolean-${column.type}`}>
      <input type="checkbox" name={column.field} checked={checked}
        role={column.type === 'switch' ? 'switch' : undefined}
        aria-label={label} aria-invalid={Boolean(error) || undefined}
        aria-describedby={error ? errorId : undefined}
        disabled={!interactive || disabled}
        onChange={(event) => onEdit(event, row, column)} />
      <span aria-hidden="true">{column.type === 'switch' ? '' : checked ? words.yes : words.no}</span>
    </label>;
  }

  if (column.type === 'radio' || column.type === 'checkbox-group') {
    const selected = column.type === 'checkbox-group' && Array.isArray(value) ? value : [];
    return <fieldset className="dt-choice-group" disabled={!interactive || disabled}
      aria-invalid={Boolean(error) || undefined} aria-describedby={error ? errorId : undefined}>
      <legend className="dt-visually-hidden">{label}</legend>
      {(column.options ?? []).map((option) => {
        const checked = column.type === 'radio'
          ? String(value ?? '') === String(option.value)
          : selected.some((item) => String(item) === String(option.value));
        return <label key={String(option.value)} className="dt-choice">
          <input type={column.type === 'radio' ? 'radio' : 'checkbox'}
            name={`${column.field}-${rowId}`} value={option.value} checked={checked}
            disabled={!interactive || disabled}
            onChange={(event) => onEdit(event, row, column)} />
          <span>{option.label}</span>
        </label>;
      })}
    </fieldset>;
  }

  if (!canEdit) {
    if (column.type === 'select') {
      return column.options?.find((option) => String(option.value) === String(value))?.label
        ?? value ?? null;
    }
    if (column.type === 'password') return value ? '••••••••' : null;
    return value ?? null;
  }

  const common = {
    name: column.field,
    'aria-label': label,
    'aria-invalid': Boolean(error) || undefined,
    'aria-describedby': error ? errorId : undefined,
    disabled,
    onChange: (event) => onEdit(event, row, column)
  };

  if (column.type === 'select') {
    return <select {...common} className="dt-control" value={value ?? ''}
      disabled={disabled || !interactive}>
      {value == null && <option value="" disabled>{column.placeholder ?? selectOptionLabel}</option>}
      {(column.options ?? []).map((option) =>
        <option key={String(option.value)} value={option.value}>{option.label}</option>)}
    </select>;
  }
  if (column.type === 'textarea') {
    return <textarea {...common} className="dt-control dt-textarea" rows={column.rows ?? 3}
      maxLength={column.maxLength} placeholder={column.placeholder}
      value={value ?? ''} readOnly={!interactive} />;
  }
  if (['text', 'search', 'email', 'tel', 'url', 'password', 'date', 'time',
    'datetime-local', 'number', 'range', 'color', 'file'].includes(column.type)) {
    if (column.type === 'file') {
      return <input {...common} key={fileVersion} className="dt-control" type="file"
        accept={column.accept} multiple={column.multiple} disabled={disabled || !interactive} />;
    }
    return <input {...common} className="dt-control" type={column.type}
      value={value ?? (column.type === 'color' ? '#000000' : '')}
      min={column.min} max={column.max} step={column.step}
      maxLength={column.maxLength} placeholder={column.placeholder}
      readOnly={!interactive} disabled={disabled || !interactive && ['range', 'color'].includes(column.type)} />;
  }
  return value ?? null;
}
