import { useEffect, useRef, useState } from 'react';
import { decodeView, encodeView, loadSavedViews, normalizeView, readViewParam, saveSavedViews,
  withViewParam } from './viewState.js';

/** `syncViewToUrl={{ value, onChange }}`: a router owns the URL and the table only asks it. */
export const routerUrl = (syncViewToUrl) =>
  syncViewToUrl && typeof syncViewToUrl === 'object' ? syncViewToUrl : null;

export const sameValue = (left, right) => JSON.stringify(left ?? null) === JSON.stringify(right ?? null);

const hasStored = (key) => {
  if (!key || typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
};

/**
 * The view a shared link or defaultView starts the table with, read once on mount.
 * A link wins over everything; defaultView only fills in what the viewer has not saved.
 */
export function useInitialView({ linksEnabled, viewParam, baseView, defaultView, columns, viewOptions,
  columnPreferencesKey, layoutPreferencesKey, router }) {
  const [initialView] = useState(() => {
    const fromUrl = !linksEnabled ? null : router ? decodeView(router.value ?? null) : readViewParam(viewParam);
    let fallback = defaultView;
    if (!fromUrl && defaultView) {
      const skip = new Set([
        ...(hasStored(columnPreferencesKey) ? ['columnOrder', 'columnVisibility', 'columnWidths'] : []),
        ...(hasStored(layoutPreferencesKey) ? ['layout'] : [])
      ]);
      fallback = Object.fromEntries(Object.entries(defaultView).filter(([key]) => !skip.has(key)));
    }
    const source = fromUrl ? { ...baseView, ...fromUrl } : fallback;
    return source ? { view: normalizeView(source, columns, viewOptions), fromUrl: Boolean(fromUrl),
      carried: new Set(Object.keys(fromUrl ?? fallback)) } : null;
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
  // Links leave out layout when this table cannot show a gallery anyway.
  const encodedViewChanges = () => encodeView(Object.fromEntries(Object.entries(currentView)
    .filter(([key, value]) => !sameValue(value, baseView[key])
      && !(key === 'layout' && !viewOptions.galleryAvailable))));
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

  const router = routerUrl(syncViewToUrl);
  const latestRouter = useRef(router);
  latestRouter.current = router;
  const urlMode = router ? 'router' : syncViewToUrl ? 'history' : null;
  latestApplyView.current = () => applyView({ ...baseView,
    ...((latestRouter.current ? decodeView(latestRouter.current.value ?? null) : readViewParam(viewParam)) ?? {}) });
  const syncedView = syncViewToUrl ? encodedViewChanges() : null;
  // The view parameter as this table last read or wrote it.
  const knownParam = useRef(undefined);
  const urlParam = () => {
    try {
      return new URL(window.location.href).searchParams.get(viewParam);
    } catch {
      return null;
    }
  };
  useEffect(() => {
    if (urlMode !== 'router') return undefined;
    const timer = setTimeout(() => {
      // An unchanged view asks to remove the parameter.
      const next = syncedView && syncedView !== encodeView({}) ? syncedView : null;
      if (next === (latestRouter.current?.value ?? null)) return;
      knownParam.current = next;
      latestRouter.current?.onChange(next);
    }, 300);
    return () => clearTimeout(timer);
  }, [urlMode, syncedView]);
  // Back, forward or a router link changed the parameter: show that view. Our own writes come
  // back here too and are recognized by knownParam.
  const routerValue = router ? router.value ?? null : undefined;
  useEffect(() => {
    if (routerValue === undefined) return;
    if (knownParam.current === undefined || routerValue === knownParam.current) {
      knownParam.current = routerValue;
      return;
    }
    knownParam.current = routerValue;
    latestApplyView.current?.();
  }, [routerValue]);
  useEffect(() => {
    if (urlMode !== 'history' || typeof window === 'undefined') return undefined;
    const timer = setTimeout(() => {
      try {
        // An unchanged view removes the parameter instead of leaving an old one behind.
        const next = withViewParam(window.location.href, viewParam, syncedView || null);
        if (next !== window.location.href) window.history.replaceState(window.history.state, '', next);
        knownParam.current = urlParam();
      } catch {
        // Some embedded browsers forbid history changes; the table keeps working.
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [urlMode, syncedView, viewParam]);
  useEffect(() => {
    if (urlMode !== 'history' || typeof window === 'undefined') return undefined;
    knownParam.current = urlParam();
    const onPopState = () => {
      // Jumping to an #anchor also fires popstate; only a different view is applied.
      const current = urlParam();
      if (current === knownParam.current) return;
      knownParam.current = current;
      latestApplyView.current?.();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [urlMode]);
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
    // Report the link's view, not a controlled view that has not adopted it yet.
    if (initialView.fromUrl) {
      onViewChange?.({ ...currentView, ...Object.fromEntries([...initialView.carried]
        .filter((key) => key in seeded && !(key in controlled && readOnly(key)))
        .map((key) => [key, seeded[key]])) });
    }
  }, []);

  return { savedViews, applyView, copyViewLink, updateSavedViews };
}
