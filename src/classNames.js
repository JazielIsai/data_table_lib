/** Joins class names, skipping empty ones. */
export const joinClasses = (...names) => names.filter(Boolean).join(' ') || undefined;

/** A classNames slot may be text or a function of the row, column, or index. */
export const slotClass = (slot, ...args) => typeof slot === 'function' ? slot(...args) : slot;
