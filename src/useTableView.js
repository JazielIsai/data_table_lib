import { useEffect, useRef, useState } from 'react';
import { encodeView, loadSavedViews, normalizeView, readViewParam, saveSavedViews,
  withViewParam } from './viewState.js';

export const sameValue = (left, right) => JSON.stringify(left ?? null) === JSON.stringify(right ?? null);

/** The view a shared link or defaultView starts the table with, read once on mount. */
export function useInitialView({ linksEnabled, viewParam, baseView, defaultView, columns, viewOptions }) {
  const [initialView] = useState(() => {
    const fromUrl = linksEnabled ? readViewParam(viewParam) : null;
    const source = fromUrl ? { ...baseView, ...fromUrl } : defaultView;
    return source ? { view: normalizeView(source, columns, viewOptions), fromUrl: Boolean(fromUrl),
      carried: new Set(Object.keys(fromUrl ?? defaultView)) } : null;
  });
  return initialView;
}

/**
 * Saved views, share links, URL sync and onViewChange.
 * `controlled` maps each view key to [controlledValue, onChange]; `actions` are the table's
 * own change handlers, so applying a view takes the same path as the viewer's clicks.
 */
export function useViewActions({
  initialView, currentView, baseView, columns, viewOptions, viewParam, viewsKey,
  syncViewToUrl, onViewChange, controlled, actions, emitViewRef
}) {
  const [storedViews, setStoredViews] = useState(() => ({ key: viewsKey, views: loadSavedViews(viewsKey) }));
  const savedViews = storedViews.key === viewsKey ? storedViews.views : loadSavedViews(viewsKey);
  const viewBatch = useRef(null);
  const initialViewAnnounced = useRef(false);
  const latestApplyView = useRef(null);

  emitViewRef.current = (patch) => {
    if (viewBatch.current) Object.assign(viewBatch.current, patch);
    else onViewChange?.({ ...currentView, ...patch });
  };
  const readOnly = (key) => controlled[key][0] !== undefined && !controlled[key][1];
  /** Applies a saved, shared or controlled view through the same paths as the viewer's own changes. */
  const applyView = (raw) => {
    const next = normalizeView(raw, columns, viewOptions);
    const changed = (key) => key in next && !readOnly(key) && !sameValue(next[key], currentView[key]);
    viewBatch.current = {};
    try {
      if (changed('search')) actions.changeSearch(next.search);
      if (changed('filters')) actions.changeFilters(next.filters);
      if (changed('sort')) actions.applySort(next.sort);
      const columnsPatch = {};
      if (changed('columnOrder')) columnsPatch.order = next.columnOrder;
      if (changed('columnVisibility')) columnsPatch.visibility = next.columnVisibility;
      if (changed('columnWidths')) columnsPatch.widths = next.columnWidths;
      if (Object.keys(columnsPatch).length) actions.commitColumns(columnsPatch);
      if (changed('layout')) actions.changeLayout(next.layout);
      if (changed('imageView')) actions.changeImageView(next.imageView);
    } finally {
      const patch = viewBatch.current;
      viewBatch.current = null;
      if (Object.keys(patch).length) onViewChange?.({ ...currentView, ...patch });
    }
  };
  const encodedViewChanges = () => encodeView(Object.fromEntries(Object.entries(currentView)
    .filter(([key, value]) => !sameValue(value, baseView[key]))));
  const copyViewLink = async () => {
    const href = withViewParam(window.location.href, viewParam, encodedViewChanges());
    try {
      await navigator.clipboard.writeText(href);
      return null;
    } catch {
      return href;
    }
  };
  const updateSavedViews = (next) => {
    setStoredViews({ key: viewsKey, views: next });
    saveSavedViews(viewsKey, next);
  };

  latestApplyView.current = () => applyView({ ...baseView, ...(readViewParam(viewParam) ?? {}) });
  const syncedView = syncViewToUrl ? encodedViewChanges() : null;
  useEffect(() => {
    if (!syncedView || typeof window === 'undefined') return undefined;
    const timer = setTimeout(() => {
      try {
        const next = withViewParam(window.location.href, viewParam, syncedView);
        if (next !== window.location.href) window.history.replaceState(window.history.state, '', next);
      } catch {
        // Some embedded browsers forbid history changes; the table keeps working.
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [syncedView, viewParam]);
  useEffect(() => {
    if (!syncViewToUrl || typeof window === 'undefined') return undefined;
    const onPopState = () => latestApplyView.current?.();
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [syncViewToUrl]);
  useEffect(() => {
    // A shared link or defaultView seeded local state; tell the app so remote data can follow.
    if (!initialView || initialViewAnnounced.current) return;
    initialViewAnnounced.current = true;
    const seeded = initialView.view;
    for (const [key, [value, callback]] of Object.entries(controlled)) {
      if (key in seeded && initialView.carried.has(key) && callback
        && (value === undefined || !sameValue(value, seeded[key]))) {
        callback(seeded[key]);
      }
    }
    if (initialView.fromUrl) onViewChange?.(currentView);
  }, []);

  return { savedViews, applyView, copyViewLink, updateSavedViews };
}
