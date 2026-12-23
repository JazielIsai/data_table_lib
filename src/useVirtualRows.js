import { useEffect, useMemo } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';

/**
 * Rows to render for the table, virtualized when `virtualization` is on. An open detail is an
 * item of its own, measured like a row, so the scroll height stays right as details come and go.
 */
export function useVirtualRows({ virtualization, layout, pageRows, getRowId, scrollRef, resetKeys,
  isOpen = () => false }) {
  const virtualOptions = typeof virtualization === 'object' && virtualization !== null
    ? virtualization : {};
  const virtualEnabled = Boolean(virtualization) && layout === 'table';
  const virtualHeight = Number.isFinite(virtualOptions.height) && virtualOptions.height > 0
    ? virtualOptions.height : 560;
  const estimatedRowHeight = Number.isFinite(virtualOptions.estimateRowHeight)
    && virtualOptions.estimateRowHeight > 0 ? virtualOptions.estimateRowHeight : 56;
  const overscan = Number.isInteger(virtualOptions.overscan) && virtualOptions.overscan >= 0
    ? virtualOptions.overscan : 5;
  // Rows and open details, in order; rowItem maps a row index to its item index.
  const { items, rowItem } = useMemo(() => {
    const list = [];
    const positions = [];
    if (virtualEnabled) pageRows.forEach((row, index) => {
      const key = String(getRowId(row, index));
      positions.push(list.length);
      list.push({ kind: 'row', index, key });
      if (isOpen(row, key)) list.push({ kind: 'detail', index, key: `${key}:detail` });
    });
    return { items: list, rowItem: positions };
  }, [virtualEnabled, pageRows, getRowId, isOpen]);
  const rowVirtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: (index) => items[index]?.kind === 'detail' ? estimatedRowHeight * 2 : estimatedRowHeight,
    getItemKey: (index) => items[index]?.key ?? index,
    overscan,
    initialRect: { width: 0, height: virtualHeight },
    useFlushSync: false
  });
  const virtualItems = virtualEnabled ? rowVirtualizer.getVirtualItems() : [];
  const renderedRows = virtualEnabled
    ? virtualItems.map((item) => ({ kind: items[item.index].kind, row: pageRows[items[item.index].index],
      index: items[item.index].index, item }))
    : pageRows.map((row, index) => ({ kind: 'row', row, index, item: null }));
  const topSpacer = virtualItems[0]?.start ?? 0;
  const bottomSpacer = virtualItems.length
    ? Math.max(0, rowVirtualizer.getTotalSize() - virtualItems[virtualItems.length - 1].end) : 0;
  // Searching, filtering, sorting or paging starts again from the top.
  useEffect(() => {
    if (virtualEnabled) rowVirtualizer.scrollToOffset(0);
  }, [virtualEnabled, ...resetKeys]);

  return { virtualEnabled, virtualHeight, renderedRows, topSpacer, bottomSpacer,
    measureElement: rowVirtualizer.measureElement,
    scrollToRow: (index) => rowVirtualizer.scrollToIndex(rowItem[index] ?? index, { align: 'auto' }) };
}
