import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignJustify,
  Calendar as CalendarIcon,
  FolderTree,
  LayoutGrid,
  Menu,
  MoveHorizontal,
  MoveVertical,
  PanelLeftOpen,
  PanelRightOpen,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { AnimeFormModal, type AnimeFormInitialPreset } from './components/AnimeFormModal';
import { CalendarModal } from './components/CalendarModal';
import { GridCardView } from './components/GridCardView';
import { InspectorPanel, type InspectorTab } from './components/InspectorPanel';
import { LocalOpenSettingsModal } from './components/LocalOpenSettingsModal';
import { SeriesShelfModal } from './components/SeriesShelfModal';
import { SeriesSourceEditorModal } from './components/SeriesSourceEditorModal';
import { Sidebar } from './components/Sidebar';
import { TableViews } from './components/TableViews';
import { ConfirmDialog, WipeConfirmModal } from './components/WipeConfirmModal';
import type {
  AnimeItem,
  CalendarEvent,
  EnrichedAnime,
  EntryKindFilter,
  EpisodeInfo,
  ExtraEpisodeDetail,
  FilterStatus,
  OpenerConfig,
  SeriesSource,
  SortMode,
  TrackerStore,
  ViewMode,
  VolKind,
} from './types';
import { formatDate, getNowFormatted } from './utils/date';
import {
  downloadTextFile,
  getTauriInvoke,
  LOCAL_OPEN_KEY,
  loadOpenerConfig,
  OPENER_KEY,
} from './utils/links';
import {
  checkAllDoneStatus,
  computeAnimeMetrics,
  isMediaOnlyFormat,
  recalcWatchedEpFromParts,
  resolveLineageInfo,
} from './utils/metrics';
import {
  addSourceVolumeNote,
  bumpSourceKindWatched,
  deleteSourceVolumeNote,
  normalizeVolumes,
  parseSeriesLevels,
  toggleSourceVolumeRead,
} from './utils/series';
import {
  getDefaultAnimeList,
  getDefaultCalendarEvents,
  getDefaultSeriesSources,
  idbGet,
  loadInitialStore,
  STORAGE_KEY,
  wipeAllDataStorage,
  writeStoreNow,
} from './utils/storage';

const NOTIF_STORAGE_KEY = 'anime_tracker_notif_enabled_v1';
const LEFT_PANEL_STORAGE_KEY = 'anime_tracker_left_panel_open_v1';
const RIGHT_PANEL_STORAGE_KEY = 'anime_tracker_right_panel_open_v1';
const CARD_SIZE_STORAGE_KEY = 'anime_tracker_card_size_v1';
const DEFAULT_CARD_WIDTH = 270;
const DEFAULT_CARD_HEIGHT = 310;

interface ImportCandidate {
  animeList: AnimeItem[];
  seriesSources: SeriesSource[];
  calendarEvents: CalendarEvent[];
}

export default function App() {
  const initialStore = useMemo(() => loadInitialStore(), []);
  const [animeList, setAnimeList] = useState<AnimeItem[]>(initialStore.animeList);
  const [seriesSources, setSeriesSources] = useState<SeriesSource[]>(initialStore.seriesSources);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>(initialStore.calendarEvents);
  const [undoStack, setUndoStack] = useState<TrackerStore[]>([]);

  // Workspace navigation & filter states
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [sortBy, setSortBy] = useState<SortMode>('updatedDesc');
  const [currentFilter, setCurrentFilter] = useState<FilterStatus>('all');
  const [entryKindFilter, setEntryKindFilter] = useState<EntryKindFilter>('all');
  const [seriesFilter, setSeriesFilter] = useState<string>('all');
  const [seriesOnly, setSeriesOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [verticalShowcase, setVerticalShowcase] = useState(true);
  const [cardScale, setCardScale] = useState(32);
  const [cardWidth, setCardWidth] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(CARD_SIZE_STORAGE_KEY);
      if (!raw) return DEFAULT_CARD_WIDTH;
      const parsed = JSON.parse(raw) as { width?: number };
      const w = Number(parsed?.width);
      return Number.isFinite(w) ? Math.max(180, Math.min(640, Math.round(w))) : DEFAULT_CARD_WIDTH;
    } catch {
      return DEFAULT_CARD_WIDTH;
    }
  });
  const [cardHeight, setCardHeight] = useState<number>(() => {
    try {
      const raw = localStorage.getItem(CARD_SIZE_STORAGE_KEY);
      if (!raw) return DEFAULT_CARD_HEIGHT;
      const parsed = JSON.parse(raw) as { height?: number };
      const h = Number(parsed?.height);
      return Number.isFinite(h) ? Math.max(200, Math.min(640, Math.round(h))) : DEFAULT_CARD_HEIGHT;
    } catch {
      return DEFAULT_CARD_HEIGHT;
    }
  });
  const [cardSizeMenuOpen, setCardSizeMenuOpen] = useState(false);
  const cardSizeMenuRef = useRef<HTMLDivElement | null>(null);

  // Selection & Inspector states
  const [selectedId, setSelectedId] = useState<string>(initialStore.animeList[0]?.id || '');
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('overview');
  const [mobileInspectorOpen, setMobileInspectorOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [leftSidebarOpen, setLeftSidebarOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem(LEFT_PANEL_STORAGE_KEY) !== '0';
    } catch {
      return true;
    }
  });
  const [rightInspectorOpen, setRightInspectorOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem(RIGHT_PANEL_STORAGE_KEY) !== '0';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(LEFT_PANEL_STORAGE_KEY, leftSidebarOpen ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [leftSidebarOpen]);

  useEffect(() => {
    try {
      localStorage.setItem(RIGHT_PANEL_STORAGE_KEY, rightInspectorOpen ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }, [rightInspectorOpen]);

  useEffect(() => {
    try {
      localStorage.setItem(
        CARD_SIZE_STORAGE_KEY,
        JSON.stringify({ width: cardWidth, height: cardHeight })
      );
    } catch {
      // ignore storage errors
    }
  }, [cardWidth, cardHeight]);

  useEffect(() => {
    if (!cardSizeMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (cardSizeMenuRef.current && !cardSizeMenuRef.current.contains(e.target as Node)) {
        setCardSizeMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [cardSizeMenuOpen]);

  // Clock & Notifications
  const [nowFormatted, setNowFormatted] = useState<string>(getNowFormatted());
  const [tickVersion, setTickVersion] = useState(0);
  const [notifEnabled, setNotifEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(NOTIF_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const notifiedKeysRef = useRef<Set<string>>(new Set());

  // Local Opener Settings
  const [localOpenMode, setLocalOpenMode] = useState<string>(() => {
    try {
      return localStorage.getItem(LOCAL_OPEN_KEY) || 'app';
    } catch {
      return 'app';
    }
  });
  const [openerCfg, setOpenerCfg] = useState<OpenerConfig>(() => loadOpenerConfig());

  // Modals
  const [formPreset, setFormPreset] = useState<AnimeFormInitialPreset | null>(null);
  const [shelfOpen, setShelfOpen] = useState(false);
  const [shelfInitialDetailId, setShelfInitialDetailId] = useState<string | null>(null);
  const [sourceEditorState, setSourceEditorState] = useState<{
    open: boolean;
    seriesScope: string | null;
    editSourceId: string | null;
  }>({ open: false, seriesScope: null, editSourceId: null });
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [localSettingsOpen, setLocalSettingsOpen] = useState(false);
  const [wipeOpen, setWipeOpen] = useState(false);

  // In-App Confirmations & Import Prompt
  const [pendingDeleteItem, setPendingDeleteItem] = useState<EnrichedAnime | null>(null);
  const [pendingResetDemo, setPendingResetDemo] = useState(false);
  const [importCandidate, setImportCandidate] = useState<ImportCandidate | null>(null);

  // Toast
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 3200);
  }, []);

  // Persist helper
  const commitStore = useCallback(
    (nextAnime: AnimeItem[], nextSources: SeriesSource[], nextEvents: CalendarEvent[], recordUndo = true) => {
      if (recordUndo) {
        setUndoStack((prev) => [
          ...prev.slice(-19),
          {
            animeList,
            seriesSources,
            calendarEvents,
          },
        ]);
      }
      setAnimeList(nextAnime);
      setSeriesSources(nextSources);
      setCalendarEvents(nextEvents);
      void writeStoreNow({
        animeList: nextAnime,
        seriesSources: nextSources,
        calendarEvents: nextEvents,
      });
    },
    [animeList, seriesSources, calendarEvents]
  );

  // Async restore from IndexedDB / Tauri disk if newer
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        let best: TrackerStore | null = null;
        const invoke = getTauriInvoke();
        if (invoke) {
          const rawDisk = (await invoke('cmd_load_data')) as string | null;
          if (rawDisk) {
            const parsed = JSON.parse(rawDisk) as TrackerStore;
            if (parsed && Array.isArray(parsed.animeList)) best = parsed;
          }
        }
        const idbRaw = await idbGet(STORAGE_KEY);
        if (idbRaw && typeof idbRaw === 'string') {
          const parsedIdb = JSON.parse(idbRaw) as TrackerStore;
          if (parsedIdb && Array.isArray(parsedIdb.animeList)) {
            if (!best || (parsedIdb.savedAt || 0) > (best.savedAt || 0)) {
              best = parsedIdb;
            }
          }
        }
        const localSavedAt = initialStore.savedAt || 0;
        if (active && best && (best.savedAt || 0) > localSavedAt && best.animeList.length > 0) {
          setAnimeList(best.animeList);
          setSeriesSources(best.seriesSources || []);
          setCalendarEvents(best.calendarEvents || []);
        }
      } catch {
        // Ignore async restore failures cleanly
      }
    })();
    return () => {
      active = false;
    };
  }, [initialStore.savedAt]);

  // Undo action
  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setAnimeList(last.animeList);
      setSeriesSources(last.seriesSources);
      setCalendarEvents(last.calendarEvents);
      void writeStoreNow(last);
      showToast('已撤销上一步操作');
      return prev.slice(0, -1);
    });
  }, [showToast]);

  // Keyboard shortcuts: Ctrl+Z undo, / focus search, Escape closes top-most modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !inInput) {
        e.preventDefault();
        handleUndo();
        return;
      }

      if (e.key === '/' && !inInput) {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if (e.key === 'Escape') {
        if (pendingDeleteItem) setPendingDeleteItem(null);
        else if (pendingResetDemo) setPendingResetDemo(false);
        else if (importCandidate) setImportCandidate(null);
        else if (wipeOpen) setWipeOpen(false);
        else if (localSettingsOpen) setLocalSettingsOpen(false);
        else if (sourceEditorState.open)
          setSourceEditorState({ open: false, seriesScope: null, editSourceId: null });
        else if (formPreset) setFormPreset(null);
        else if (calendarOpen) setCalendarOpen(false);
        else if (shelfOpen) setShelfOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    handleUndo,
    pendingDeleteItem,
    pendingResetDemo,
    importCandidate,
    wipeOpen,
    localSettingsOpen,
    sourceEditorState.open,
    formPreset,
    calendarOpen,
    shelfOpen,
  ]);

  // Live clock + notification tick (every 15s)
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowFormatted(getNowFormatted());
      setTickVersion((v) => v + 1);
    }, 15000);
    return () => window.clearInterval(timer);
  }, []);

  // Derived Enriched Data
  const sourceMap = useMemo(() => new Map(seriesSources.map((s) => [s.id, s])), [seriesSources]);

  const enrichedAll = useMemo(() => {
    void tickVersion;
    const list = animeList.map((item) => computeAnimeMetrics(item, sourceMap));
    resolveLineageInfo(list);
    return list;
  }, [animeList, sourceMap, tickVersion]);

  // Notification check
  useEffect(() => {
    if (!notifEnabled || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    const todayStr = formatDate(new Date());
    enrichedAll.forEach((item) => {
      if (item.isUpdatingToday && item.todayUpdateAiredNow) {
        const key = `${todayStr}:${item.id}:${item.todayUpdateLabel}`;
        if (!notifiedKeysRef.current.has(key)) {
          notifiedKeysRef.current.add(key);
          try {
            new Notification(`追番更新提醒：${item.title}`, {
              body: `今日已更新 ${item.todayUpdateLabel} (${item.todayUpdateTime})`,
            });
          } catch {
            // Ignore notification errors in sandboxed frames
          }
        }
      }
    });
  }, [notifEnabled, enrichedAll]);

  const handleToggleNotif = async () => {
    if (notifEnabled) {
      setNotifEnabled(false);
      localStorage.setItem(NOTIF_STORAGE_KEY, '0');
      showToast('已关闭桌面更新提醒');
      return;
    }
    if (typeof Notification === 'undefined') {
      showToast('当前浏览器环境不支持桌面通知');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      setNotifEnabled(true);
      localStorage.setItem(NOTIF_STORAGE_KEY, '1');
      showToast('已开启开播桌面提醒');
    } else {
      showToast('未授予浏览器通知权限');
    }
  };

  // Counts & Series Statistics
  const seriesCountsMap = useMemo(() => {
    const m = new Map<string, number>();
    enrichedAll.forEach((a) => {
      if (a.seriesName) m.set(a.seriesName, (m.get(a.seriesName) || 0) + 1);
    });
    return m;
  }, [enrichedAll]);

  const stats = useMemo(() => {
    return {
      all: enrichedAll.length,
      today: enrichedAll.filter((x) => x.isUpdatingToday).length,
      fattening: enrichedAll.filter((x) => x.status === '养肥中').length,
      watching: enrichedAll.filter((x) => x.status === '追更中').length,
      ready: enrichedAll.filter((x) => x.isReadyToBinge).length,
      finished: enrichedAll.filter((x) => x.status === '已看完').length,
      paused: enrichedAll.filter((x) => x.status === '搁置').length,
      main: enrichedAll.filter((x) => x.entryKind === 'main').length,
      spinoff: enrichedAll.filter((x) => x.entryKind === 'spinoff').length,
      subSpinoff: enrichedAll.filter((x) => x.entryKind === 'sub_spinoff').length,
      movie: enrichedAll.filter((x) => x.entryKind === 'movie').length,
      mediaOnly: enrichedAll.filter((x) => x.isMediaOnly).length,
      seriesCount: enrichedAll.filter((x) => x.seriesName && (seriesCountsMap.get(x.seriesName) || 0) > 1).length,
      sourceCount: seriesSources.length,
      calendarCount: calendarEvents.length,
    };
  }, [enrichedAll, seriesCountsMap, seriesSources.length, calendarEvents.length]);

  const todayUpdatingItems = useMemo(() => enrichedAll.filter((x) => x.isUpdatingToday), [enrichedAll]);

  const allSeriesNames = useMemo(
    () => Array.from(new Set(enrichedAll.map((a) => a.seriesName).filter(Boolean))).sort(),
    [enrichedAll]
  );

  // Filtered & Sorted Items
  const displayedItems = useMemo(() => {
    const kw = searchQuery.trim().toLowerCase();
    const list = enrichedAll.filter((item) => {
      if (currentFilter === 'today' && !item.isUpdatingToday) return false;
      if (currentFilter === '可开宰' && !item.isReadyToBinge) return false;
      if (
        (currentFilter === '养肥中' ||
          currentFilter === '追更中' ||
          currentFilter === '已看完' ||
          currentFilter === '搁置') &&
        item.status !== currentFilter
      ) {
        return false;
      }

      if (entryKindFilter === 'main' && item.entryKind !== 'main') return false;
      if (entryKindFilter === 'spinoff' && item.entryKind !== 'spinoff') return false;
      if (entryKindFilter === 'sub_spinoff' && item.entryKind !== 'sub_spinoff') return false;
      if (entryKindFilter === 'movie' && item.entryKind !== 'movie') return false;
      if (entryKindFilter === 'media_only' && !item.isMediaOnly) return false;
      if (entryKindFilter === 'all_spinoff' && item.entryKind !== 'spinoff' && item.entryKind !== 'sub_spinoff') {
        return false;
      }

      if (seriesFilter !== 'all') {
        const lvl = parseSeriesLevels(item.seriesName);
        if (item.seriesName !== seriesFilter && lvl.parent !== seriesFilter) return false;
      }

      if (seriesOnly && (!item.seriesName || (seriesCountsMap.get(item.seriesName) || 0) < 2)) {
        return false;
      }

      if (kw) {
        const hay = [
          item.title,
          item.seriesName,
          item.seriesPartLabel,
          item.storyTimelineDesc,
          item.spinoffAnchorNote,
          ...item.displayNotes,
          ...item.adaptations.map((a) => `${a.sourceTitle} ${a.rangeText}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(kw)) return false;
      }

      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'stockDesc') return b.stockEp - a.stockEp;
      if (sortBy === 'endDateAsc') return a.endDateTime.getTime() - b.endDateTime.getTime();
      if (sortBy === 'storyOrderAsc') {
        const oa = a.storyOrder !== null ? a.storyOrder : 999999;
        const ob = b.storyOrder !== null ? b.storyOrder : 999999;
        if (oa !== ob) return oa - ob;
      }
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
  }, [
    enrichedAll,
    currentFilter,
    entryKindFilter,
    seriesFilter,
    seriesOnly,
    searchQuery,
    sortBy,
    seriesCountsMap,
  ]);

  const selectedItem = useMemo(
    () => enrichedAll.find((x) => x.id === selectedId) || displayedItems[0] || enrichedAll[0] || null,
    [enrichedAll, displayedItems, selectedId]
  );

  // Item Mutation Actions
  const mutateAnime = useCallback(
    (id: string, updater: (item: AnimeItem, metrics: EnrichedAnime) => AnimeItem) => {
      const target = animeList.find((x) => x.id === id);
      if (!target) return;
      const metrics = computeAnimeMetrics(target, sourceMap);
      const updated = checkAllDoneStatus({ ...updater(target, metrics), updatedAt: Date.now() });
      const next = animeList.map((x) => (x.id === id ? updated : x));
      commitStore(next, seriesSources, calendarEvents);
    },
    [animeList, seriesSources, calendarEvents, sourceMap, commitStore]
  );

  const handlePlusMain = (id: string) => {
    mutateAnime(id, (it, m) => {
      if (it.seasonParts && it.seasonParts.length > 0) {
        const firstSegTot = m.progressTracks[0]?.total || it.totalEp;
        const curFirst = Number(it.firstSegWatchedEp ?? it.watchedEp) || 0;
        return recalcWatchedEpFromParts({ ...it, firstSegWatchedEp: Math.min(firstSegTot, curFirst + 1) });
      }
      return { ...it, watchedEp: Math.min(it.totalEp, (Number(it.watchedEp) || 0) + 1) };
    });
  };

  const handleCatchUpMain = (id: string) => {
    mutateAnime(id, (it, m) => {
      if (it.seasonParts && it.seasonParts.length > 0) {
        const firstSegAired = m.progressTracks[0]?.aired || 0;
        return recalcWatchedEpFromParts({ ...it, firstSegWatchedEp: firstSegAired });
      }
      return { ...it, watchedEp: Math.max(it.watchedEp, m.airedEp) };
    });
  };

  const handlePlusPart = (id: string, partIdx: number) => {
    mutateAnime(id, (it) => {
      const parts = (it.seasonParts || []).map((p, i) =>
        i === partIdx - 1 ? { ...p, watchedCount: Math.min(p.epCount, (Number(p.watchedCount) || 0) + 1) } : p
      );
      return recalcWatchedEpFromParts({ ...it, seasonParts: parts });
    });
  };

  const handleCatchUpPart = (id: string, partIdx: number) => {
    mutateAnime(id, (it, m) => {
      const tr = m.progressTracks.find((t) => t.partIdx === partIdx);
      const parts = (it.seasonParts || []).map((p, i) =>
        i === partIdx - 1 && tr ? { ...p, watchedCount: Math.max(p.watchedCount, tr.aired) } : p
      );
      return recalcWatchedEpFromParts({ ...it, seasonParts: parts });
    });
  };

  const handlePlusTrackType = (id: string, trackType: string) => {
    mutateAnime(id, (it, m) => {
      const exList = [...(it.extraEpisodes || [])];
      const match = m.extraEpisodes.find((ex) => ex.type === trackType && ex.watched < ex.airedCount);
      if (match && exList[match.idx]) {
        exList[match.idx] = { ...exList[match.idx], watched: Math.min(match.count, match.watched + 1) };
      }
      return { ...it, extraEpisodes: exList };
    });
  };

  const handleFinishTrackType = (id: string, trackType: string) => {
    mutateAnime(id, (it, m) => {
      const exList = [...(it.extraEpisodes || [])];
      m.extraEpisodes.forEach((ex) => {
        if (ex.type === trackType && exList[ex.idx]) {
          exList[ex.idx] = { ...exList[ex.idx], watched: Math.max(ex.watched, ex.airedCount) };
        }
      });
      return { ...it, extraEpisodes: exList };
    });
  };

  const handleToggleExtra = (id: string, exIdx: number) => {
    mutateAnime(id, (it) => {
      const exList = [...(it.extraEpisodes || [])];
      const ex = exList[exIdx];
      if (!ex) return it;
      const cnt = Math.max(1, Number(ex.count) || 1);
      const curW = Math.max(0, Number(ex.watched) || 0);
      exList[exIdx] = { ...ex, watched: curW >= cnt ? 0 : curW + 1 };
      return { ...it, extraEpisodes: exList };
    });
  };

  const handlePlusLit = (id: string, litKey: 'primary' | 'manga') => {
    mutateAnime(id, (it) => {
      if (litKey === 'manga') {
        const tot = Math.max(1, Number(it.litMangaTotalCount) || 1);
        return { ...it, litMangaWatchedCount: Math.min(tot, (Number(it.litMangaWatchedCount) || 0) + 1) };
      }
      const tot = Math.max(1, Number(it.litTotalCount) || 1);
      const nextW = Math.min(tot, (Number(it.litWatchedCount) || 0) + 1);
      return { ...it, litWatchedCount: nextW, watchedEp: nextW };
    });
  };

  const handleFinishLit = (id: string, litKey: 'primary' | 'manga') => {
    mutateAnime(id, (it) => {
      if (litKey === 'manga') {
        const tot = Math.max(1, Number(it.litMangaTotalCount) || 1);
        return { ...it, litMangaWatchedCount: tot };
      }
      const tot = Math.max(1, Number(it.litTotalCount) || 1);
      return { ...it, litWatchedCount: tot, watchedEp: tot };
    });
  };

  const handleSetWatchedEp = (id: string, nextWatched: number) => {
    mutateAnime(id, (it) => {
      const clamped = Math.min(it.totalEp, Math.max(0, nextWatched));
      return { ...it, watchedEp: clamped, firstSegWatchedEp: clamped };
    });
  };

  const handleUpdateEpisodeInfo = (
    animeId: string,
    epNo: number,
    updater: (prev: EpisodeInfo) => EpisodeInfo
  ) => {
    mutateAnime(animeId, (it) => {
      const list = Array.isArray(it.episodes) ? [...it.episodes] : [];
      const idx = list.findIndex((e) => Number(e.epNo) === epNo);
      const base: EpisodeInfo =
        idx >= 0 ? list[idx] : { epNo, title: '', intro: '', links: [], notes: [] };
      const updated = updater(base);
      if (idx >= 0) list[idx] = updated;
      else list.push(updated);
      return { ...it, episodes: list };
    });
  };

  const handleSetExtraWatched = (animeId: string, extraIdx: number, nextWatched: number) => {
    mutateAnime(animeId, (it) => {
      const exList = [...(it.extraEpisodes || [])];
      const ex = exList[extraIdx];
      if (!ex) return it;
      const cnt = Math.max(1, Number(ex.count) || 1);
      const clamped = Math.min(cnt, Math.max(0, nextWatched));
      exList[extraIdx] = { ...ex, watched: clamped };
      return { ...it, extraEpisodes: exList };
    });
  };

  const handleUpdateExtraEpisodeDetail = (
    animeId: string,
    extraIdx: number,
    subIdx: number,
    updater: (prev: ExtraEpisodeDetail) => ExtraEpisodeDetail
  ) => {
    mutateAnime(animeId, (it) => {
      const exList = [...(it.extraEpisodes || [])];
      const ex = exList[extraIdx];
      if (!ex) return it;
      const cnt = Math.max(1, Number(ex.count) || 1);
      const curDetails = { ...(ex.episodeDetails || {}) };
      const existing = curDetails[subIdx];
      const base: ExtraEpisodeDetail = existing || {
        title: cnt === 1 && subIdx === 0 ? String(ex.title || '') : '',
        intro: '',
        links: [],
        notes: [],
      };
      const updated = updater(base);
      curDetails[subIdx] = updated;
      exList[extraIdx] = {
        ...ex,
        ...(cnt === 1 && subIdx === 0 ? { title: updated.title } : {}),
        episodeDetails: curDetails,
      };
      return { ...it, extraEpisodes: exList };
    });
  };

  // Series Source Mutations
  const handlePlusSourceKind = (srcId: string, kind: VolKind) => {
    const nextSources = seriesSources.map((s) => (s.id === srcId ? bumpSourceKindWatched(s, kind) : s));
    commitStore(animeList, nextSources, calendarEvents);
  };

  const handleToggleVolumeRead = (srcId: string, kind: VolKind, volNo: number) => {
    const nextSources = seriesSources.map((s) => (s.id === srcId ? toggleSourceVolumeRead(s, kind, volNo) : s));
    commitStore(animeList, nextSources, calendarEvents);
  };

  const handleAddVolumeNote = (srcId: string, kind: VolKind, volNo: number, noteText: string) => {
    const nextSources = seriesSources.map((s) => (s.id === srcId ? addSourceVolumeNote(s, kind, volNo, noteText) : s));
    commitStore(animeList, nextSources, calendarEvents);
  };

  const handleDeleteVolumeNote = (srcId: string, kind: VolKind, volNo: number, noteIdx: number) => {
    const nextSources = seriesSources.map((s) =>
      s.id === srcId ? deleteSourceVolumeNote(s, kind, volNo, noteIdx) : s
    );
    commitStore(animeList, nextSources, calendarEvents);
  };

  const handleMoveSource = (srcId: string, dir: -1 | 1) => {
    const idx = seriesSources.findIndex((s) => s.id === srcId);
    if (idx < 0) return;
    const curParent = parseSeriesLevels(seriesSources[idx].seriesName).parent;
    let swapIdx = idx + dir;
    while (swapIdx >= 0 && swapIdx < seriesSources.length) {
      if (parseSeriesLevels(seriesSources[swapIdx].seriesName).parent === curParent) break;
      swapIdx += dir;
    }
    if (swapIdx < 0 || swapIdx >= seriesSources.length) return;
    const copy = [...seriesSources];
    [copy[idx], copy[swapIdx]] = [copy[swapIdx], copy[idx]];
    commitStore(animeList, copy, calendarEvents);
  };

  const handleJumpSource = (sourceId: string, sourceTitle: string) => {
    const found =
      seriesSources.find((s) => s.id === sourceId) ||
      seriesSources.find((s) => s.title === sourceTitle) ||
      null;
    setShelfInitialDetailId(found ? found.id : null);
    setShelfOpen(true);
  };

  // Export & Import JSON Backup
  const handleExport = () => {
    const payload = {
      version: 10,
      exportedAt: new Date().toISOString(),
      seriesSources,
      animeList,
      calendarEvents,
    };
    downloadTextFile(`追番养肥看板备份_${formatDate(new Date())}.json`, JSON.stringify(payload, null, 2));
    showToast('已导出 JSON 完整备份');
  };

  const handleImportFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const nextAnime: AnimeItem[] = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed.animeList)
          ? parsed.animeList
          : [];
        const nextSources: SeriesSource[] = Array.isArray(parsed.seriesSources) ? parsed.seriesSources : [];
        const nextEvents: CalendarEvent[] = Array.isArray(parsed.calendarEvents) ? parsed.calendarEvents : [];
        if (nextAnime.length === 0 && nextSources.length === 0 && nextEvents.length === 0) {
          showToast('备份文件中未检测到有效数据');
          return;
        }
        setImportCandidate({ animeList: nextAnime, seriesSources: nextSources, calendarEvents: nextEvents });
      } catch {
        showToast('备份文件解析失败，请确认是否为有效的 JSON 文件');
      }
    };
    reader.readAsText(file);
  };

  const applyImport = (mode: 'merge' | 'overwrite') => {
    if (!importCandidate) return;
    if (mode === 'overwrite') {
      commitStore(importCandidate.animeList, importCandidate.seriesSources, importCandidate.calendarEvents);
      setSelectedId(importCandidate.animeList[0]?.id || '');
      showToast(`已覆盖导入 ${importCandidate.animeList.length} 部作品`);
    } else {
      const aMap = new Map(animeList.map((a) => [a.id, a]));
      importCandidate.animeList.forEach((a) => aMap.set(a.id, a));
      const sMap = new Map(seriesSources.map((s) => [s.id, s]));
      importCandidate.seriesSources.forEach((s) =>
        sMap.set(s.id, { ...s, volumes: normalizeVolumes(s.volumes) })
      );
      const eMap = new Map(calendarEvents.map((e) => [e.id, e]));
      importCandidate.calendarEvents.forEach((e) => eMap.set(e.id, e));
      commitStore(Array.from(aMap.values()), Array.from(sMap.values()), Array.from(eMap.values()));
      showToast(`已合并导入（当前共 ${aMap.size} 部作品）`);
    }
    setImportCandidate(null);
  };

  const handleSaveAnime = (savedItem: AnimeItem, newSourcesToAdd: SeriesSource[]) => {
    const nextSources = newSourcesToAdd.length > 0 ? [...seriesSources, ...newSourcesToAdd] : seriesSources;
    const exists = animeList.some((x) => x.id === savedItem.id);
    const nextAnime = exists
      ? animeList.map((x) => (x.id === savedItem.id ? savedItem : x))
      : [savedItem, ...animeList];
    commitStore(nextAnime, nextSources, calendarEvents);
    setSelectedId(savedItem.id);
    showToast(exists ? `已更新「${savedItem.title}」` : `已添加「${savedItem.title}」`);
  };

  return (
    <div className="h-screen w-screen overflow-hidden bg-[#f8f8f7] text-zinc-900 flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      {leftSidebarOpen && (
        <div className="hidden lg:flex h-full">
          <Sidebar
            stats={stats}
            currentFilter={currentFilter}
            onSelectFilter={(f) => {
              setCurrentFilter(f);
              setSeriesFilter('all');
            }}
            entryKindFilter={entryKindFilter}
            onSelectEntryKind={setEntryKindFilter}
            seriesOnly={seriesOnly}
            onToggleSeriesOnly={() => setSeriesOnly((v) => !v)}
            onOpenShelf={() => {
              setShelfInitialDetailId(null);
              setShelfOpen(true);
            }}
            onOpenCalendar={() => setCalendarOpen(true)}
            onOpenSourceManager={() =>
              setSourceEditorState({ open: true, seriesScope: null, editSourceId: null })
            }
            onOpenLocalSettings={() => setLocalSettingsOpen(true)}
            onExport={handleExport}
            onImportFile={handleImportFile}
            onUndo={handleUndo}
            canUndo={undoStack.length > 0}
            onResetDemo={() => setPendingResetDemo(true)}
            onOpenWipeModal={() => setWipeOpen(true)}
            onRefreshSync={() => {
              setNowFormatted(getNowFormatted());
              setTickVersion((v) => v + 1);
              showToast('已刷新当前时间与播映排期');
            }}
            onCollapseSidebar={() => setLeftSidebarOpen(false)}
            onToast={showToast}
          />
        </div>
      )}

      {/* Mobile Sidebar Drawer */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/40 lg:hidden flex"
          onClick={() => setMobileSidebarOpen(false)}
        >
          <div onClick={(e) => e.stopPropagation()} className="h-full">
            <Sidebar
              stats={stats}
              currentFilter={currentFilter}
              onSelectFilter={(f) => {
                setCurrentFilter(f);
                setMobileSidebarOpen(false);
              }}
              entryKindFilter={entryKindFilter}
              onSelectEntryKind={(k) => {
                setEntryKindFilter(k);
                setMobileSidebarOpen(false);
              }}
              seriesOnly={seriesOnly}
              onToggleSeriesOnly={() => setSeriesOnly((v) => !v)}
              onOpenShelf={() => {
                setMobileSidebarOpen(false);
                setShelfInitialDetailId(null);
                setShelfOpen(true);
              }}
              onOpenCalendar={() => {
                setMobileSidebarOpen(false);
                setCalendarOpen(true);
              }}
              onOpenSourceManager={() => {
                setMobileSidebarOpen(false);
                setSourceEditorState({ open: true, seriesScope: null, editSourceId: null });
              }}
              onOpenLocalSettings={() => {
                setMobileSidebarOpen(false);
                setLocalSettingsOpen(true);
              }}
              onExport={handleExport}
              onImportFile={handleImportFile}
              onUndo={handleUndo}
              canUndo={undoStack.length > 0}
              onResetDemo={() => setPendingResetDemo(true)}
              onOpenWipeModal={() => setWipeOpen(true)}
              onRefreshSync={() => {
                setNowFormatted(getNowFormatted());
                setTickVersion((v) => v + 1);
                showToast('已刷新当前时间与播映排期');
              }}
              onCollapseSidebar={() => setMobileSidebarOpen(false)}
              onToast={showToast}
            />
          </div>
        </div>
      )}

      {/* Center Workspace Column (matching Anyway.Fonts center stage) */}
      <main className="flex-1 min-w-0 flex flex-col h-full overflow-hidden bg-[#f8f8f7]">
        {/* Top Utility & Editorial Header Bar */}
        <header className="bg-white border-b border-zinc-200/90 px-4 sm:px-6 pt-3.5 pb-3 space-y-3 shrink-0">
          {/* Top Bar Row 1: Mobile Menu + Search Input + Today's Update Quick Strip + Clock + Primary Add CTA */}
          <div className="flex items-center gap-3 flex-wrap lg:flex-nowrap">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-50"
              aria-label="打开菜单"
            >
              <Menu className="w-4 h-4" />
            </button>

            {!leftSidebarOpen && (
              <button
                type="button"
                onClick={() => setLeftSidebarOpen(true)}
                className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-white border border-zinc-200 rounded-lg text-zinc-700 hover:border-indigo-300 hover:bg-indigo-50/60 transition-colors whitespace-nowrap shrink-0"
                title="展开左侧分类栏"
              >
                <PanelLeftOpen className="w-3.5 h-3.5 text-indigo-600" />
                <span>分类栏</span>
              </button>
            )}

            {/* Search Input matching top-left "搜索字体" */}
            <div className="relative flex-1 min-w-[200px] lg:max-w-[290px]">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索番剧、系列、改编原作… (/)"
                className="w-full pl-8 pr-7 py-1.5 text-xs bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:border-zinc-400 focus:bg-white transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-800"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Today Update Quick Preview Bar (mirrors the editorial specimen strip next to search in screenshot) */}
            <div className="hidden xl:flex flex-1 min-w-0 items-center gap-2 px-3 py-1.5 bg-zinc-50/90 border border-zinc-200/80 rounded-lg overflow-hidden">
              <span className="text-[11px] font-medium text-zinc-500 shrink-0 inline-flex items-center gap-1">
                <Sparkles className={`w-3.5 h-3.5 ${todayUpdatingItems.length > 0 ? 'text-rose-500' : 'text-amber-500/70'}`} />
                今日更新
              </span>
              {todayUpdatingItems.length === 0 ? (
                <span className="text-xs text-zinc-400 truncate">今日暂无新播集数，可点选卡片查看囤积进度</span>
              ) : (
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar text-xs">
                  {todayUpdatingItems.map((it) => (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(it.id);
                        setInspectorTab('overview');
                        setRightInspectorOpen(true);
                        setMobileInspectorOpen(true);
                      }}
                      className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-zinc-200 hover:border-rose-400 text-zinc-800 transition-colors"
                    >
                      <span className="font-medium truncate max-w-[130px]">{it.title}</span>
                      <span className="font-mono-num text-[11px] text-rose-600">{it.todayUpdateTime}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 ml-auto shrink-0">
              <span className="hidden sm:inline text-[11px] font-mono-num text-zinc-400">{nowFormatted}</span>
              <button
                type="button"
                onClick={() => setCalendarOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-zinc-200 text-teal-600 hover:bg-teal-50"
                title="追番日历"
              >
                <CalendarIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setFormPreset({ mode: 'create' })}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-zinc-900 text-white rounded-lg hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-400" /> 新增番剧 / 外传
              </button>
              {!rightInspectorOpen && (
                <button
                  type="button"
                  onClick={() => setRightInspectorOpen(true)}
                  className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-white border border-zinc-200 rounded-lg text-zinc-700 hover:border-sky-300 hover:bg-sky-50/60 transition-colors whitespace-nowrap shrink-0"
                  title="展开右侧详细信息"
                >
                  <PanelRightOpen className="w-3.5 h-3.5 text-sky-600" />
                  <span>详情</span>
                </button>
              )}
            </div>
          </div>

          {/* Top Bar Row 2: View Switcher + Sort/Series Filters + Typography Showcase Scale Controls */}
          <div className="flex items-center justify-between flex-wrap gap-3 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              {/* View Mode Switcher */}
              <div className="inline-flex items-center bg-zinc-100 p-0.5 rounded-lg border border-zinc-200/70">
                {(
                  [
                    { id: 'grid', label: '卡片网格', icon: LayoutGrid, color: 'text-indigo-600' },
                    { id: 'year', label: '年份分区', icon: AlignJustify, color: 'text-amber-600' },
                    { id: 'series', label: '系列聚合树', icon: FolderTree, color: 'text-emerald-600' },
                  ] as const
                ).map((v) => {
                  const IconComp = v.icon;
                  const active = viewMode === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setViewMode(v.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                        active ? 'bg-white text-zinc-900 shadow-xs' : 'text-zinc-500 hover:text-zinc-900'
                      }`}
                    >
                      <IconComp className={`w-3.5 h-3.5 ${active ? v.color : 'text-zinc-400'}`} />
                      <span>{v.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Series Dropdown */}
              <select
                value={seriesFilter}
                onChange={(e) => setSeriesFilter(e.target.value)}
                className="px-2.5 py-1 bg-white border border-zinc-200 rounded-lg text-zinc-700 focus:outline-none max-w-[170px]"
              >
                <option value="all">全部系列 ({allSeriesNames.length})</option>
                {allSeriesNames.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              {/* Sort Dropdown */}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortMode)}
                className="px-2.5 py-1 bg-white border border-zinc-200 rounded-lg text-zinc-700 focus:outline-none"
              >
                <option value="updatedDesc">最近更新 ↓</option>
                <option value="storyOrderAsc">观看顺序 ↑</option>
                <option value="endDateAsc">预计完结 ↑</option>
                <option value="stockDesc">囤积集数 ↓</option>
              </select>

              {(currentFilter !== 'all' || entryKindFilter !== 'all' || seriesFilter !== 'all' || seriesOnly || searchQuery) && (
                <button
                  type="button"
                  onClick={() => {
                    setCurrentFilter('all');
                    setEntryKindFilter('all');
                    setSeriesFilter('all');
                    setSeriesOnly(false);
                    setSearchQuery('');
                  }}
                  className="px-2 py-1 text-[11px] text-red-600 hover:bg-red-50 rounded-md"
                >
                  重置筛选 ({displayedItems.length}/{enrichedAll.length})
                </button>
              )}
            </div>

            {/* Right Controls: Vertical/Horizontal Showcase + Aa Slider + Custom Card Width/Height */}
            {viewMode === 'grid' && (
              <div className="flex items-center gap-3 text-zinc-600 flex-wrap">
                <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={verticalShowcase}
                    onChange={(e) => setVerticalShowcase(e.target.checked)}
                    className="rounded border-zinc-300"
                  />
                  <span>竖排标题样式</span>
                </label>

                <div className="hidden sm:flex items-center gap-2">
                  <span className="font-editorial text-sm text-zinc-500">Aa</span>
                  <input
                    type="range"
                    min={18}
                    max={48}
                    value={cardScale}
                    onChange={(e) => setCardScale(Number(e.target.value))}
                    className="w-20 accent-zinc-900"
                  />
                  <span className="font-mono-num text-[11px] text-zinc-400 w-8">{cardScale}px</span>
                </div>

                {/* Custom Card Width & Height Popover */}
                <div className="relative" ref={cardSizeMenuRef}>
                  <button
                    type="button"
                    onClick={() => setCardSizeMenuOpen((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs transition-colors whitespace-nowrap ${
                      cardSizeMenuOpen || cardWidth !== DEFAULT_CARD_WIDTH || cardHeight !== DEFAULT_CARD_HEIGHT
                        ? 'bg-indigo-50/70 border-indigo-300 text-indigo-800 font-medium'
                        : 'bg-white border-zinc-200 text-zinc-700 hover:border-zinc-300'
                    }`}
                    title="自定义卡片宽度与高度"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-600" />
                    <span>卡片宽高</span>
                    <span className="font-mono-num text-[11px] text-zinc-500">
                      {cardWidth}×{cardHeight}
                    </span>
                  </button>

                  {cardSizeMenuOpen && (
                    <div className="absolute right-0 top-full mt-2 z-40 w-[290px] bg-white border border-zinc-200 rounded-xl shadow-lg p-3.5 space-y-3 text-xs">
                      <div className="flex items-center justify-between border-b border-zinc-100 pb-2">
                        <span className="font-semibold text-zinc-900">自定义卡片尺寸</span>
                        {(cardWidth !== DEFAULT_CARD_WIDTH || cardHeight !== DEFAULT_CARD_HEIGHT) && (
                          <button
                            type="button"
                            onClick={() => {
                              setCardWidth(DEFAULT_CARD_WIDTH);
                              setCardHeight(DEFAULT_CARD_HEIGHT);
                            }}
                            className="inline-flex items-center gap-1 text-[11px] text-indigo-600 hover:text-indigo-800"
                          >
                            <RotateCcw className="w-3 h-3" /> 恢复默认
                          </button>
                        )}
                      </div>

                      {/* Width Slider + Exact Numeric Input */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-zinc-700 font-medium">
                            <MoveHorizontal className="w-3.5 h-3.5 text-sky-600" />
                            宽度
                          </span>
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="number"
                              min={180}
                              max={640}
                              step={10}
                              value={cardWidth}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                if (Number.isFinite(val)) setCardWidth(val);
                              }}
                              onBlur={() =>
                                setCardWidth((w) => Math.max(180, Math.min(640, Math.round(w || DEFAULT_CARD_WIDTH))))
                              }
                              className="w-16 px-1.5 py-0.5 text-right font-mono-num bg-zinc-50 border border-zinc-200 rounded text-zinc-800 focus:outline-none focus:border-sky-400"
                            />
                            <span className="text-[11px] text-zinc-400">px</span>
                          </div>
                        </div>
                        <input
                          type="range"
                          min={180}
                          max={560}
                          step={10}
                          value={Math.min(560, Math.max(180, cardWidth))}
                          onChange={(e) => setCardWidth(Number(e.target.value))}
                          className="w-full accent-sky-600"
                        />
                      </div>

                      {/* Height Slider + Exact Numeric Input */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-zinc-700 font-medium">
                            <MoveVertical className="w-3.5 h-3.5 text-emerald-600" />
                            高度
                          </span>
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="number"
                              min={200}
                              max={640}
                              step={10}
                              value={cardHeight}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                if (Number.isFinite(val)) setCardHeight(val);
                              }}
                              onBlur={() =>
                                setCardHeight((h) => Math.max(200, Math.min(640, Math.round(h || DEFAULT_CARD_HEIGHT))))
                              }
                              className="w-16 px-1.5 py-0.5 text-right font-mono-num bg-zinc-50 border border-zinc-200 rounded text-zinc-800 focus:outline-none focus:border-emerald-400"
                            />
                            <span className="text-[11px] text-zinc-400">px</span>
                          </div>
                        </div>
                        <input
                          type="range"
                          min={200}
                          max={560}
                          step={10}
                          value={Math.min(560, Math.max(200, cardHeight))}
                          onChange={(e) => setCardHeight(Number(e.target.value))}
                          className="w-full accent-emerald-600"
                        />
                      </div>

                      {/* Quick Presets */}
                      <div className="pt-1.5 border-t border-zinc-100">
                        <div className="text-[11px] text-zinc-400 mb-1.5">快速比例预设</div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {(
                            [
                              { label: '紧凑', w: 210, h: 230 },
                              { label: '标准', w: 270, h: 310 },
                              { label: '宽幅', w: 360, h: 290 },
                              { label: '竖长', w: 240, h: 400 },
                            ] as const
                          ).map((preset) => {
                            const active = cardWidth === preset.w && cardHeight === preset.h;
                            return (
                              <button
                                key={preset.label}
                                type="button"
                                onClick={() => {
                                  setCardWidth(preset.w);
                                  setCardHeight(preset.h);
                                }}
                                className={`px-2 py-1 rounded-md border text-[11px] flex items-center justify-between transition-colors ${
                                  active
                                    ? 'bg-zinc-900 text-white border-zinc-900'
                                    : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                                }`}
                              >
                                <span>{preset.label}</span>
                                <span className={`font-mono-num ${active ? 'text-zinc-300' : 'text-zinc-400'}`}>
                                  {preset.w}×{preset.h}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </header>

        {/* Scrollable Content Stage */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {displayedItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16 text-zinc-400 space-y-3">
              <p className="text-sm">当前筛选条件下暂无符合的作品</p>
              <button
                type="button"
                onClick={() => setFormPreset({ mode: 'create' })}
                className="px-4 py-2 text-xs font-medium bg-zinc-900 text-white rounded-lg hover:bg-zinc-800"
              >
                + 新增第一部作品
              </button>
            </div>
          ) : viewMode === 'grid' ? (
            <GridCardView
              items={displayedItems}
              selectedId={selectedItem?.id || ''}
              onSelect={(id) => {
                setSelectedId(id);
                setRightInspectorOpen(true);
                setMobileInspectorOpen(true);
              }}
              onOpenDetail={(id) => {
                setSelectedId(id);
                setRightInspectorOpen(true);
                setMobileInspectorOpen(true);
              }}
              onEdit={(item) => setFormPreset({ mode: 'edit', item })}
              onPlusMain={handlePlusMain}
              onPlusLit={handlePlusLit}
              verticalShowcase={verticalShowcase}
              cardScale={cardScale}
              cardWidth={cardWidth}
              cardHeight={cardHeight}
            />
          ) : (
            <TableViews
              viewMode={viewMode}
              items={displayedItems}
              seriesSources={seriesSources}
              sortBy={sortBy}
              selectedId={selectedItem?.id || ''}
              nowFormatted={nowFormatted}
              localOpenMode={localOpenMode}
              openerCfg={openerCfg}
              onSelect={(id, openEpTab) => {
                setSelectedId(id);
                if (openEpTab) {
                  setInspectorTab('episodes');
                }
                setRightInspectorOpen(true);
                setMobileInspectorOpen(true);
              }}
              onEdit={(item) => setFormPreset({ mode: 'edit', item })}
              onDelete={(item) => setPendingDeleteItem(item)}
              onAddSubSpinoff={(item) =>
                setFormPreset({
                  mode: 'create',
                  presetSeriesName: item.seriesName || item.title,
                  presetParentAnimeId: item.id,
                  presetEntryKind: item.entryKind === 'spinoff' ? 'sub_spinoff' : 'spinoff',
                })
              }
              onAddPart={(sName) =>
                setFormPreset({
                  mode: 'create',
                  presetSeriesName: sName,
                  presetEntryKind: 'main',
                })
              }
              onFilterBySeries={(sName) => setSeriesFilter(sName)}
              onPlusMain={handlePlusMain}
              onCatchUpMain={handleCatchUpMain}
              onPlusPart={handlePlusPart}
              onCatchUpPart={handleCatchUpPart}
              onPlusTrackType={handlePlusTrackType}
              onFinishTrackType={handleFinishTrackType}
              onPlusLit={handlePlusLit}
              onFinishLit={handleFinishLit}
              onOpenSeriesSourceModal={(sName) =>
                setSourceEditorState({ open: true, seriesScope: sName, editSourceId: null })
              }
              onToast={showToast}
            />
          )}
        </div>
      </main>

      {/* Desktop Right Inspector Column */}
      {rightInspectorOpen && (
        <div className="hidden lg:flex h-full">
          <InspectorPanel
            item={selectedItem}
            seriesSources={seriesSources}
            activeTab={selectedItem?.isMediaOnly && inspectorTab === 'episodes' ? 'overview' : inspectorTab}
            onTabChange={setInspectorTab}
            localOpenMode={localOpenMode}
            openerCfg={openerCfg}
            onEdit={(item) => setFormPreset({ mode: 'edit', item })}
            onDelete={(item) => setPendingDeleteItem(item)}
            onAddSubSpinoff={(item) =>
              setFormPreset({
                mode: 'create',
                presetSeriesName: item.seriesName || item.title,
                presetParentAnimeId: item.id,
                presetEntryKind: item.entryKind === 'spinoff' ? 'sub_spinoff' : 'spinoff',
              })
            }
            onAddPart={(sName) =>
              setFormPreset({
                mode: 'create',
                presetSeriesName: sName,
                presetEntryKind: 'main',
              })
            }
            onSelectAnime={(id) => setSelectedId(id)}
            onPlusMain={handlePlusMain}
            onCatchUpMain={handleCatchUpMain}
            onPlusPart={handlePlusPart}
            onCatchUpPart={handleCatchUpPart}
            onPlusTrackType={handlePlusTrackType}
            onFinishTrackType={handleFinishTrackType}
            onToggleExtra={handleToggleExtra}
            onPlusLit={handlePlusLit}
            onFinishLit={handleFinishLit}
            onSetWatchedEp={handleSetWatchedEp}
            onUpdateEpisodeInfo={handleUpdateEpisodeInfo}
            onSetExtraWatched={handleSetExtraWatched}
            onUpdateExtraEpisodeDetail={handleUpdateExtraEpisodeDetail}
            onJumpSource={handleJumpSource}
            onCollapse={() => setRightInspectorOpen(false)}
            onToast={showToast}
          />
        </div>
      )}

      {/* Mobile Inspector Slide-Over */}
      {mobileInspectorOpen && selectedItem && (
        <div
          className="fixed inset-0 z-50 bg-black/40 lg:hidden flex justify-end"
          onClick={() => setMobileInspectorOpen(false)}
        >
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-[420px] h-full bg-white">
            <InspectorPanel
              item={selectedItem}
              seriesSources={seriesSources}
              activeTab={selectedItem.isMediaOnly && inspectorTab === 'episodes' ? 'overview' : inspectorTab}
              onTabChange={setInspectorTab}
              localOpenMode={localOpenMode}
              openerCfg={openerCfg}
              onEdit={(item) => setFormPreset({ mode: 'edit', item })}
              onDelete={(item) => setPendingDeleteItem(item)}
              onAddSubSpinoff={(item) =>
                setFormPreset({
                  mode: 'create',
                  presetSeriesName: item.seriesName || item.title,
                  presetParentAnimeId: item.id,
                  presetEntryKind: item.entryKind === 'spinoff' ? 'sub_spinoff' : 'spinoff',
                })
              }
              onAddPart={(sName) =>
                setFormPreset({
                  mode: 'create',
                  presetSeriesName: sName,
                  presetEntryKind: 'main',
                })
              }
              onSelectAnime={(id) => setSelectedId(id)}
              onPlusMain={handlePlusMain}
              onCatchUpMain={handleCatchUpMain}
              onPlusPart={handlePlusPart}
              onCatchUpPart={handleCatchUpPart}
              onPlusTrackType={handlePlusTrackType}
              onFinishTrackType={handleFinishTrackType}
              onToggleExtra={handleToggleExtra}
              onPlusLit={handlePlusLit}
              onFinishLit={handleFinishLit}
              onSetWatchedEp={handleSetWatchedEp}
              onUpdateEpisodeInfo={handleUpdateEpisodeInfo}
              onSetExtraWatched={handleSetExtraWatched}
              onUpdateExtraEpisodeDetail={handleUpdateExtraEpisodeDetail}
              onJumpSource={handleJumpSource}
              onCollapse={() => setMobileInspectorOpen(false)}
              onToast={showToast}
            />
          </div>
        </div>
      )}

      {/* Modals */}
      <AnimeFormModal
        open={Boolean(formPreset)}
        onClose={() => setFormPreset(null)}
        preset={formPreset}
        animeList={animeList}
        seriesSources={seriesSources}
        onSave={handleSaveAnime}
        onToast={showToast}
      />

      <SeriesShelfModal
        open={shelfOpen}
        onClose={() => {
          setShelfOpen(false);
          setShelfInitialDetailId(null);
        }}
        seriesSources={seriesSources}
        animeList={animeList}
        initialDetailSourceId={shelfInitialDetailId}
        localOpenMode={localOpenMode}
        openerCfg={openerCfg}
        onPlusSourceKind={handlePlusSourceKind}
        onToggleVolumeRead={handleToggleVolumeRead}
        onAddVolumeNote={handleAddVolumeNote}
        onDeleteVolumeNote={handleDeleteVolumeNote}
        onMoveSource={handleMoveSource}
        onOpenEditor={(seriesScope, editSourceId) =>
          setSourceEditorState({ open: true, seriesScope, editSourceId })
        }
        onFilterBoardBySeries={(sName) => setSeriesFilter(sName)}
        onJumpAnimeOnBoard={(animeId) => {
          setSelectedId(animeId);
          setMobileInspectorOpen(true);
        }}
        onToast={showToast}
      />

      <SeriesSourceEditorModal
        open={sourceEditorState.open}
        onClose={() => setSourceEditorState({ open: false, seriesScope: null, editSourceId: null })}
        seriesSources={seriesSources}
        seriesScope={sourceEditorState.seriesScope}
        editSourceId={sourceEditorState.editSourceId}
        onSaveSources={(nextSources) => commitStore(animeList, nextSources, calendarEvents)}
        onToast={showToast}
      />

      <CalendarModal
        open={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        animeList={animeList}
        seriesSources={seriesSources}
        calendarEvents={calendarEvents}
        onSaveEvent={(ev) => {
          const exists = calendarEvents.some((x) => x.id === ev.id);
          const next = exists
            ? calendarEvents.map((x) => (x.id === ev.id ? ev : x))
            : [...calendarEvents, ev];
          commitStore(animeList, seriesSources, next);
          showToast(exists ? '已更新日历事件' : '已添加日历事件');
        }}
        onDeleteEvent={(evId) => {
          commitStore(
            animeList,
            seriesSources,
            calendarEvents.filter((x) => x.id !== evId)
          );
          showToast('已删除日历事件');
        }}
        onJumpAnime={(animeId) => {
          setSelectedId(animeId);
          setMobileInspectorOpen(true);
        }}
        notifEnabled={notifEnabled}
        onToggleNotif={handleToggleNotif}
        onToast={showToast}
      />

      <LocalOpenSettingsModal
        open={localSettingsOpen}
        onClose={() => setLocalSettingsOpen(false)}
        localOpenMode={localOpenMode}
        onChangeMode={(mode) => {
          setLocalOpenMode(mode);
          localStorage.setItem(LOCAL_OPEN_KEY, mode);
        }}
        openerCfg={openerCfg}
        onChangeOpenerCfg={(cfg) => {
          const next: OpenerConfig = { ...cfg };
          setOpenerCfg(next);
          localStorage.setItem(OPENER_KEY, JSON.stringify(next));
        }}
        onToast={showToast}
      />

      <WipeConfirmModal
        open={wipeOpen}
        onClose={() => setWipeOpen(false)}
        animeCount={animeList.length}
        sourceCount={seriesSources.length}
        eventCount={calendarEvents.length}
        onConfirmWipe={async () => {
          await wipeAllDataStorage();
          setAnimeList([]);
          setSeriesSources([]);
          setCalendarEvents([]);
          setUndoStack([]);
          setSelectedId('');
          showToast('已彻底清空全部数据');
        }}
      />

      {/* Delete Item Confirmation */}
      <ConfirmDialog
        open={Boolean(pendingDeleteItem)}
        title="删除作品确认"
        message={
          pendingDeleteItem
            ? `确定要删除「${pendingDeleteItem.title}」吗？\n删除后可通过右上角或快捷键 Ctrl+Z 撤销。`
            : ''
        }
        confirmLabel="确认删除"
        danger
        onConfirm={() => {
          if (!pendingDeleteItem) return;
          const nextAnime = animeList.filter((x) => x.id !== pendingDeleteItem.id);
          commitStore(nextAnime, seriesSources, calendarEvents);
          if (selectedId === pendingDeleteItem.id) {
            setSelectedId(nextAnime[0]?.id || '');
          }
          showToast(`已删除「${pendingDeleteItem.title}」`);
          setPendingDeleteItem(null);
        }}
        onCancel={() => setPendingDeleteItem(null)}
      />

      {/* Reset Demo Confirmation */}
      <ConfirmDialog
        open={pendingResetDemo}
        title="恢复示例书库"
        message="恢复示例数据将会用预设示例替换当前列表（支持 Ctrl+Z 撤销）。是否继续？"
        confirmLabel="恢复示例"
        onConfirm={() => {
          const demoAnime = getDefaultAnimeList();
          const demoSources = getDefaultSeriesSources();
          const demoEvents = getDefaultCalendarEvents();
          commitStore(demoAnime, demoSources, demoEvents);
          setSelectedId(demoAnime[0]?.id || '');
          setPendingResetDemo(false);
          showToast('已恢复默认示例数据');
        }}
        onCancel={() => setPendingResetDemo(false)}
      />

      {/* Import Merge vs Overwrite Choice Dialog */}
      {importCandidate && (
        <div
          className="fixed inset-0 z-[60] bg-black/45 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setImportCandidate(null)}
        >
          <div
            className="bg-white border border-zinc-200 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-zinc-200 font-semibold text-sm text-zinc-900">
              导入 JSON 备份数据
            </div>
            <div className="p-5 text-xs text-zinc-600 space-y-2">
              <p>已读取备份文件，包含：</p>
              <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-3 font-mono-num text-zinc-800 space-y-0.5">
                <div>· 番剧与衍生条目：{importCandidate.animeList.length} 部</div>
                <div>· 系列原作条目：{importCandidate.seriesSources.length} 部</div>
                <div>· 日历日程事件：{importCandidate.calendarEvents.length} 条</div>
              </div>
              <p className="text-zinc-500">请选择导入方式：</p>
            </div>
            <div className="px-5 py-3 border-t border-zinc-200 bg-zinc-50 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setImportCandidate(null)}
                className="px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-700"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => applyImport('merge')}
                className="px-3.5 py-1.5 text-xs font-medium bg-white border border-zinc-900 text-zinc-900 rounded-lg hover:bg-zinc-100"
              >
                合并保留现有
              </button>
              <button
                type="button"
                onClick={() => applyImport('overwrite')}
                className="px-3.5 py-1.5 text-xs font-medium bg-zinc-900 text-white rounded-lg hover:bg-zinc-800"
              >
                全部覆盖导入
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[70] bg-zinc-900 text-white text-xs px-4 py-2 rounded-lg shadow-lg border border-zinc-700">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
