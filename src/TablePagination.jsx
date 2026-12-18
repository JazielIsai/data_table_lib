import { joinClasses } from './classNames.js';
/** Range, rows per page and previous/next buttons. */
export function TablePagination({ className, words, total, pageIndex, pageSize, maxPage, loading, changePage, previousLabel, nextLabel }) {
  return (
<div className={joinClasses('dt-pagination', className)}>
      <span aria-live="polite">{words.range(total === 0 ? 0 : pageIndex * pageSize + 1,
        Math.min((pageIndex + 1) * pageSize, total), total)}</span>
      <div className="dt-page-actions">
        <label>{words.rowsPerPage}
          <select className="dt-control" value={pageSize}
            onChange={(event) => changePage({ pageIndex: 0, pageSize: Number(event.target.value) })}>
            {[10, 25, 50, 100].includes(pageSize) ? [10, 25, 50, 100].map((size) =>
              <option key={size} value={size}>{size}</option>)
              : [pageSize, 10, 25, 50, 100].map((size) =>
                <option key={size} value={size}>{size}</option>)}
          </select>
        </label>
        <button type="button" className="dt-button" disabled={pageIndex === 0 || loading}
          onClick={() => changePage({ pageIndex: pageIndex - 1, pageSize })}>{previousLabel}</button>
        <button type="button" className="dt-button" disabled={pageIndex >= maxPage || loading}
          onClick={() => changePage({ pageIndex: pageIndex + 1, pageSize })}>{nextLabel}</button>
      </div>
    </div>
  );
}
