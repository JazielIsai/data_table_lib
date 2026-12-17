import { useEffect, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';

const positive = (value, fallback) => Number.isFinite(value) && value > 0 ? value : fallback;

/**
 * Renders only the rows of gallery cards near the viewport. The column count and gap are
 * read from the real CSS grid, so the gallery keeps its responsive layout.
 */
export function useVirtualGallery({ options, rows, scrollResetKey }) {
  const enabled = Boolean(options);
  const settings = typeof options === 'object' && options !== null ? options : {};
  const height = positive(settings.height, 640);
  const estimate = positive(settings.estimateRowHeight, 320);
  const overscan = Number.isInteger(settings.overscan) && settings.overscan >= 0 ? settings.overscan : 2;
  const scrollRef = useRef(null);
  const [list, setList] = useState(null);
  const [grid, setGrid] = useState({ columns: 1, gap: 16 });
  // Matches the grid's 16px padding in table.css; the virtual spacers replace it.
  const padding = 16;

  useEffect(() => {
    if (!enabled || !list || typeof window === 'undefined') return undefined;
    const measure = () => {
      const style = window.getComputedStyle(list);
      const template = style.gridTemplateColumns;
      const columns = template && template !== 'none' ? template.trim().split(/\s+/).length : 1;
      const gap = Number.parseFloat(style.rowGap);
      setGrid((current) => {
        const next = { columns: Math.max(1, columns), gap: Number.isFinite(gap) ? gap : 16 };
        return next.columns === current.columns && next.gap === current.gap ? current : next;
      });
    };
    measure();
    if (typeof window.ResizeObserver !== 'function') return undefined;
    const observer = new window.ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [enabled, list]);

  const rowCount = Math.ceil(rows.length / grid.columns);
  const virtualizer = useVirtualizer({
    count: enabled ? rowCount : 0,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => estimate,
    overscan,
    gap: grid.gap,
    paddingStart: padding,
    paddingEnd: padding,
    initialRect: { width: 0, height },
    useFlushSync: false
  });
  // Searching, filtering, sorting or paging starts again from the top.
  const lastResetKey = useRef(scrollResetKey);
  useEffect(() => {
    if (lastResetKey.current === scrollResetKey) return;
    lastResetKey.current = scrollResetKey;
    if (enabled) virtualizer.scrollToOffset(0);
  }, [enabled, scrollResetKey]);

  if (!enabled) return { enabled, cards: rows.map((row, index) => ({ row, index })) };

  const items = virtualizer.getVirtualItems();
  const cards = items.flatMap((item) => rows
    .slice(item.index * grid.columns, (item.index + 1) * grid.columns)
    .map((row, offset) => ({ row, index: item.index * grid.columns + offset,
      measure: offset === 0 ? item.index : undefined })));
  const last = items[items.length - 1];
  return {
    enabled, cards, height, scrollRef, listRef: setList,
    measureElement: virtualizer.measureElement,
    listStyle: items.length ? {
      paddingTop: items[0].start,
      paddingBottom: Math.max(padding, virtualizer.getTotalSize() - last.end)
    } : undefined
  };
}
