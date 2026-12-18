import { useEffect } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';

/** Rows to render for the table, virtualized when `virtualization` is on. */
export function useVirtualRows({ virtualization, layout, pageRows, getRowId, scrollRef, resetKeys }) {
  const virtualOptions = typeof virtualization === 'object' && virtualization !== null
    ? virtualization : {};
  const virtualEnabled = Boolean(virtualization) && layout === 'table';
  const virtualHeight = Number.isFinite(virtualOptions.height) && virtualOptions.height > 0
    ? virtualOptions.height : 560;
  const estimatedRowHeight = Number.isFinite(virtualOptions.estimateRowHeight)
    && virtualOptions.estimateRowHeight > 0 ? virtualOptions.estimateRowHeight : 56;
  const overscan = Number.isInteger(virtualOptions.overscan) && virtualOptions.overscan >= 0
    ? virtualOptions.overscan : 5;
  const rowVirtualizer = useVirtualizer({
    count: virtualEnabled ? pageRows.length : 0,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => estimatedRowHeight,
    getItemKey: (index) => String(getRowId(pageRows[index], index)),
    overscan,
    initialRect: { width: 0, height: virtualHeight },
    useFlushSync: false
  });
  const virtualItems = virtualEnabled ? rowVirtualizer.getVirtualItems() : [];
  const renderedRows = virtualEnabled
    ? virtualItems.map((item) => ({ row: pageRows[item.index], index: item.index, item }))
    : pageRows.map((row, index) => ({ row, index, item: null }));
  const topSpacer = virtualItems[0]?.start ?? 0;
  const bottomSpacer = virtualItems.length
    ? Math.max(0, rowVirtualizer.getTotalSize() - virtualItems[virtualItems.length - 1].end) : 0;
  // Searching, filtering, sorting or paging starts again from the top.
  useEffect(() => {
    if (virtualEnabled) rowVirtualizer.scrollToOffset(0);
  }, [virtualEnabled, ...resetKeys]);

  return { virtualEnabled, virtualHeight, renderedRows, topSpacer, bottomSpacer,
    measureElement: rowVirtualizer.measureElement,
    scrollToRow: (index) => rowVirtualizer.scrollToIndex(index, { align: 'auto' }) };
}
