import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookMarked,
  Check,
  ChevronDown,
  ChevronRight,
  Columns3,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { AnimeItem, OpenerConfig, SeriesSource, VolKind } from '../types';
import { normalizeLinkList } from '../utils/links';
import {
  assignSeriesThemes,
  getSeriesTheme,
  normalizeVolumes,
  parseSeriesLevels,
  readKindCount,
  readKindTotal,
  sourceProgressVerb,
  srcTotalCount,
  srcTotalWatched,
  VOL_KINDS,
  volumeLabel,
  volumeSummaryText,
} from '../utils/series';
import { ReadLinks } from './ReadLinks';

interface SeriesShelfModalProps {
  open: boolean;
  onClose: () => void;
  seriesSources: SeriesSource[];
  animeList: AnimeItem[];
  initialDetailSourceId: string | null;
  localOpenMode: string;
  openerCfg: OpenerConfig;
  onPlusSourceKind: (srcId: string, kind: VolKind) => void;
  onToggleVolumeRead: (srcId: string, kind: VolKind, volNo: number) => void;
  onAddVolumeNote: (srcId: string, kind: VolKind, volNo: number, noteText: string) => void;
  onDeleteVolumeNote: (srcId: string, kind: VolKind, volNo: number, noteIdx: number) => void;
  onMoveSource: (srcId: string, dir: -1 | 1) => void;
  onOpenEditor: (seriesScope: string | null, editSourceId: string | null) => void;
  onFilterBoardBySeries: (seriesName: string) => void;
  onJumpAnimeOnBoard: (animeId: string) => void;
  onToast: (msg: string) => void;
}

export const SeriesShelfModal: React.FC<SeriesShelfModalProps> = ({
  open,
  onClose,
  seriesSources,
  animeList,
  initialDetailSourceId,
  localOpenMode,
  openerCfg,
  onPlusSourceKind,
  onToggleVolumeRead,
  onAddVolumeNote,
  onDeleteVolumeNote,
  onMoveSource,
  onOpenEditor,
  onFilterBoardBySeries,
  onJumpAnimeOnBoard,
  onToast,
}) => {
  const [search, setSearch] = useState('');
  const [collapsedParents, setCollapsedParents] = useState<Set<string>>(new Set());
  const [compareKeys, setCompareKeys] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [detailSourceId, setDetailSourceId] = useState<string | null>(null);
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});
  const [previewAnimeId, setPreviewAnimeId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDetailSourceId(initialDetailSourceId);
      setPreviewAnimeId(null);
    }
  }, [open, initialDetailSourceId]);

  const filteredSources = useMemo(() => {
    const kw = search.trim().toLowerCase();
    if (!kw) return seriesSources;
    return seriesSources.filter((s) =>
      [s.seriesName, s.title, s.type, s.note].join(' ').toLowerCase().includes(kw)
    );
  }, [seriesSources, search]);

  const parentGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        parent: string;
        children: Map<string, SeriesSource[]>;
      }
    >();
    filteredSources.forEach((src) => {
      const lvl = parseSeriesLevels(src.seriesName);
      if (!map.has(lvl.parent)) {
        map.set(lvl.parent, { parent: lvl.parent, children: new Map() });
      }
      const g = map.get(lvl.parent)!;
      const childKey = lvl.hasChild ? lvl.child : '__root__';
      if (!g.children.has(childKey)) g.children.set(childKey, []);
      g.children.get(childKey)!.push(src);
    });
    return Array.from(map.values());
  }, [filteredSources]);

  const seriesThemeMap = useMemo(
    () => assignSeriesThemes(seriesSources.map((s) => parseSeriesLevels(s.seriesName).parent)),
    [seriesSources]
  );

  if (!open) return null;

  const toggleCompare = (key: string) => {
    setCompareKeys((prev) => {
      if (prev.includes(key)) return prev.filter((k) => k !== key);
      if (prev.length >= 4) {
        onToast('最多同时对比 4 项');
        return prev;
      }
      return [...prev, key];
    });
  };

  const toggleParentCollapse = (p: string) => {
    setCollapsedParents((prev) => {
      const next = new Set(prev);
      if (next.has(p)) next.delete(p);
      else next.add(p);
      return next;
    });
  };

  const detailSource = detailSourceId ? seriesSources.find((s) => s.id === detailSourceId) || null : null;
  const detailSeriesSources = detailSource
    ? seriesSources.filter((s) => parseSeriesLevels(s.seriesName).parent === parseSeriesLevels(detailSource.seriesName).parent)
    : [];
  const detailSourceIdx = detailSource ? detailSeriesSources.findIndex((s) => s.id === detailSource.id) : -1;

  const adaptingAnime = detailSource
    ? animeList.filter((a) => (a.adaptations || []).some((ad) => ad.sourceId === detailSource.id))
    : [];

  const previewAnime = previewAnimeId ? animeList.find((a) => a.id === previewAnimeId) || null : null;

  const resolveCompareData = (key: string) => {
    if (key.startsWith('src:')) {
      const id = key.slice(4);
      const src = seriesSources.find((s) => s.id === id);
      if (!src) return null;
      return {
        key,
        title: src.title,
        subtitle: `${src.seriesName || '独立'} · ${src.type}`,
        sources: [src],
      };
    }
    const matched = seriesSources.filter((s) => {
      const lvl = parseSeriesLevels(s.seriesName);
      return lvl.full === key || lvl.parent === key;
    });
    return {
      key,
      title: key,
      subtitle: `系列聚合 · ${matched.length} 部原作`,
      sources: matched,
    };
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white/95 backdrop-blur-xl border border-zinc-200/90 rounded-2xl w-full max-w-6xl h-[88vh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-200/80 bg-white/80 backdrop-blur-md flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200/80 flex items-center justify-center shrink-0">
              <BookMarked className="w-4.5 h-4.5 text-amber-600" />
            </div>
            <div>
              <h3 className="font-editorial text-lg font-bold text-zinc-900">系列原作书架</h3>
              <p className="text-xs text-zinc-500">
                共 {parentGroups.length} 个大系列 · {seriesSources.length} 部原作（点击条目可查看分卷目录与笔记）
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="搜索书架…"
                className="pl-8 pr-3 py-1.5 text-xs bg-zinc-50 border border-zinc-200 rounded-lg focus:outline-none focus:border-zinc-400 w-44"
              />
            </div>

            <button
              type="button"
              onClick={() => setCollapsedParents(new Set())}
              className="px-2.5 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-700 hover:bg-zinc-50"
            >
              全部展开
            </button>
            <button
              type="button"
              onClick={() => setCollapsedParents(new Set(parentGroups.map((g) => g.parent)))}
              className="px-2.5 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-700 hover:bg-zinc-50"
            >
              全部折叠
            </button>

            {compareKeys.length > 0 && (
              <button
                type="button"
                onClick={() => setCompareOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-red-600 text-white rounded-lg hover:bg-red-700"
              >
                <Columns3 className="w-3.5 h-3.5" /> 对比 ({compareKeys.length}/4)
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenEditor(null, null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-zinc-900 text-white rounded-lg hover:bg-zinc-800"
            >
              <Plus className="w-3.5 h-3.5" /> 管理 / 新增原作
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body with subtle ambient gradient canvas so frosted-glass series panels visibly diffuse soft tones */}
        <div className="relative flex-1 min-h-0 overflow-hidden bg-gradient-to-br from-indigo-100/40 via-stone-50 to-amber-100/35">
          <div
            className="pointer-events-none absolute -top-24 -left-16 w-80 h-80 rounded-full bg-indigo-200/35 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute top-1/3 -right-16 w-96 h-96 rounded-full bg-rose-200/30 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-24 left-1/3 w-80 h-80 rounded-full bg-teal-200/30 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative h-full overflow-y-auto p-6 space-y-5">
          {parentGroups.length === 0 ? (
            <div className="text-center py-16 text-xs text-zinc-400 space-y-2">
              <p>书架为空，点击右上角「管理 / 新增原作」添加小说、漫画或游戏原作。</p>
            </div>
          ) : (
            parentGroups.map((pg) => {
              const isCollapsed = collapsedParents.has(pg.parent);
              const allInParent = Array.from(pg.children.values()).flat();
              const theme = seriesThemeMap.get(pg.parent) || getSeriesTheme(pg.parent);
              const parentCmpKey = pg.parent;
              const isParentCmp = compareKeys.includes(parentCmpKey);

              return (
                <section
                  key={pg.parent}
                  style={{
                    background: theme.sectionBg,
                    borderColor: theme.sectionBorder,
                    boxShadow:
                      'inset 0 1px 0 rgba(255,255,255,0.85), 0 8px 24px -10px rgba(15,23,42,0.1)',
                  }}
                  className="rounded-2xl border-[1.5px] backdrop-blur-md overflow-hidden transition-all"
                >
                  <div
                    style={{
                      backgroundColor: theme.headerBg,
                      borderColor: theme.sectionBorder,
                    }}
                    className="px-4 py-3 border-b backdrop-blur-md flex items-center justify-between flex-wrap gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => toggleParentCollapse(pg.parent)}
                      className="flex items-center gap-2.5 text-left"
                    >
                      {isCollapsed ? (
                        <ChevronRight className="w-4 h-4 text-zinc-600" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-zinc-600" />
                      )}
                      <span
                        className="w-1.5 h-4 rounded-full shrink-0"
                        style={{ backgroundColor: theme.accent }}
                      />
                      <h4 className="font-semibold text-sm text-zinc-900">{pg.parent}</h4>
                      <span
                        style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
                        className="text-[11px] font-mono-num font-medium px-2 py-0.5 rounded-md"
                      >
                        {allInParent.length} 部原作
                      </span>
                    </button>

                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => toggleCompare(parentCmpKey)}
                        className={`px-2.5 py-1 rounded-md border backdrop-blur-xs transition-colors ${
                          isParentCmp
                            ? 'bg-red-50/90 border-red-300 text-red-700 font-medium'
                            : 'bg-white/75 border-white/80 text-zinc-700 hover:bg-white'
                        }`}
                      >
                        {isParentCmp ? '✓ 对比中' : '+ 对比整系'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onFilterBoardBySeries(pg.parent);
                          onClose();
                        }}
                        className="px-2.5 py-1 bg-white/75 hover:bg-white border border-white/80 backdrop-blur-xs rounded-md text-zinc-700 transition-colors"
                      >
                        看板筛选此系
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenEditor(pg.parent, null)}
                        className="px-2.5 py-1 bg-white/75 hover:bg-white border border-white/80 backdrop-blur-xs rounded-md text-zinc-700 transition-colors"
                      >
                        编辑本系
                      </button>
                    </div>
                  </div>

                  {!isCollapsed && (
                    <div className="p-4 space-y-4">
                      {Array.from(pg.children.entries()).map(([childKey, srcs]) => {
                        const childFull = childKey === '__root__' ? '' : `${pg.parent}/${childKey}`;
                        const isChildCmp = childFull ? compareKeys.includes(childFull) : false;

                        return (
                          <div key={childKey} className="space-y-2.5">
                            {childKey !== '__root__' && (
                              <div
                                style={{ borderColor: theme.cardBorder }}
                                className="flex items-center justify-between border-b pb-1.5"
                              >
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-800">
                                  <span
                                    className="w-1.5 h-1.5 rounded-full"
                                    style={{ backgroundColor: theme.accent }}
                                  />
                                  子系列：{childKey}（{srcs.length}）
                                </span>
                                <button
                                  type="button"
                                  onClick={() => toggleCompare(childFull)}
                                  className={`text-[11px] px-2 py-0.5 rounded ${
                                    isChildCmp ? 'text-red-600 font-semibold' : 'text-zinc-600 hover:text-zinc-900'
                                  }`}
                                >
                                  {isChildCmp ? '✓ 已选对比' : '+ 对比子系'}
                                </button>
                              </div>
                            )}

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                              {srcs.map((src) => {
                                const w = srcTotalWatched(src);
                                const tot = srcTotalCount(src);
                                const pct = tot > 0 ? Math.min(100, Math.round((w / tot) * 100)) : 0;
                                const verb = sourceProgressVerb(src.type);
                                const links = normalizeLinkList(src);
                                const srcCmpKey = `src:${src.id}`;
                                const isSrcCmp = compareKeys.includes(srcCmpKey);
                                const volSum = volumeSummaryText(src.volumes);

                                return (
                                  <div
                                    key={src.id}
                                    onClick={() => setDetailSourceId(src.id)}
                                    style={{
                                      backgroundColor: theme.cardBg,
                                      borderColor: theme.cardBorder,
                                      boxShadow:
                                        'inset 0 1px 0 rgba(255,255,255,0.9), 0 2px 10px -4px rgba(15,23,42,0.06)',
                                    }}
                                    className="border backdrop-blur-sm rounded-xl p-4 flex flex-col justify-between gap-3 cursor-pointer transition-all hover:shadow-md hover:-translate-y-0.5"
                                  >
                                    <div className="space-y-1.5">
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="font-semibold text-sm text-zinc-900 leading-snug">
                                          {src.title}
                                        </div>
                                        <span
                                          style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
                                          className="text-[11px] font-medium px-1.5 py-0.5 rounded shrink-0"
                                        >
                                          {src.status}
                                        </span>
                                      </div>

                                      <div className="text-[11px] text-zinc-600 flex items-center flex-wrap gap-1.5">
                                        <span className="font-medium text-zinc-700">{src.type}</span>
                                        <span aria-hidden="true">·</span>
                                        <span className="font-mono-num">
                                          {verb} {w}/{tot}
                                          {src.unit}
                                        </span>
                                        {volSum && (
                                          <>
                                            <span aria-hidden="true">·</span>
                                            <span>{volSum}</span>
                                          </>
                                        )}
                                      </div>

                                      {src.note && (
                                        <p className="text-[11px] text-zinc-500 line-clamp-2">{src.note}</p>
                                      )}

                                      {links.length > 0 && (
                                        <div className="pt-1">
                                          <ReadLinks
                                            links={links}
                                            fallbackLabel="链接"
                                            localOpenMode={localOpenMode}
                                            openerCfg={openerCfg}
                                            onToast={onToast}
                                            maxVisible={2}
                                          />
                                        </div>
                                      )}
                                    </div>

                                    <div className="space-y-2">
                                      <div className="w-full h-1.5 bg-zinc-900/5 rounded-full overflow-hidden">
                                        <div
                                          className="h-full rounded-full transition-all"
                                          style={{ width: `${pct}%`, backgroundColor: theme.barBg }}
                                        />
                                      </div>

                                      <div
                                        className="flex items-center justify-between gap-1 text-xs"
                                        onClick={(e) => e.stopPropagation()}
                                      >
                                        <div className="flex items-center gap-1">
                                          <button
                                            type="button"
                                            onClick={() => onPlusSourceKind(src.id, '正卷')}
                                            className="px-2 py-0.5 text-[11px] font-mono-num bg-white/90 border border-zinc-200/80 hover:bg-zinc-900 hover:text-white hover:border-zinc-900 rounded text-zinc-800 transition-colors"
                                          >
                                            +1正卷
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setDetailSourceId(src.id)}
                                            className="px-2 py-0.5 text-[11px] text-zinc-600 hover:text-zinc-950 font-medium"
                                          >
                                            分卷详情
                                          </button>
                                        </div>

                                        <div className="flex items-center gap-0.5">
                                          <button
                                            type="button"
                                            onClick={() => toggleCompare(srcCmpKey)}
                                            className={`px-1.5 py-0.5 text-[11px] rounded ${
                                              isSrcCmp ? 'text-red-600 font-semibold' : 'text-zinc-400 hover:text-zinc-900'
                                            }`}
                                          >
                                            {isSrcCmp ? '✓对比' : '+对比'}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => onMoveSource(src.id, -1)}
                                            className="p-1 text-zinc-400 hover:text-zinc-800"
                                            title="同系上移"
                                          >
                                            <ArrowUp className="w-3 h-3" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => onMoveSource(src.id, 1)}
                                            className="p-1 text-zinc-400 hover:text-zinc-800"
                                            title="同系下移"
                                          >
                                            <ArrowDown className="w-3 h-3" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => onOpenEditor(null, src.id)}
                                            className="p-1 text-zinc-400 hover:text-sky-600"
                                            title="编辑原作"
                                          >
                                            <Pencil className="w-3 h-3" />
                                          </button>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })
          )}
          </div>
        </div>

        {/* Compare Sub-Modal */}
        {compareOpen && (
          <div
            className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4"
            onClick={() => setCompareOpen(false)}
          >
            <div
              className="bg-white border border-zinc-200 rounded-2xl w-full max-w-5xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
                <h4 className="font-editorial text-base font-bold text-zinc-900">
                  原作与系列横向对比（{compareKeys.length} 项）
                </h4>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setCompareKeys([]);
                      setCompareOpen(false);
                    }}
                    className="text-xs text-zinc-500 hover:text-zinc-900"
                  >
                    清空选择
                  </button>
                  <button
                    type="button"
                    onClick={() => setCompareOpen(false)}
                    className="p-1 text-zinc-400 hover:text-zinc-900"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {compareKeys.map((ck) => {
                  const data = resolveCompareData(ck);
                  if (!data) return null;
                  const totalW = data.sources.reduce((s, x) => s + srcTotalWatched(x), 0);
                  const totalC = data.sources.reduce((s, x) => s + srcTotalCount(x), 0);
                  const pct = totalC > 0 ? Math.round((totalW / totalC) * 100) : 0;
                  const linkedAnimeCount = animeList.filter((a) =>
                    (a.adaptations || []).some((ad) => data.sources.some((s) => s.id === ad.sourceId))
                  ).length;

                  return (
                    <div key={ck} className="border border-zinc-200 rounded-xl p-4 flex flex-col justify-between gap-4 bg-zinc-50/40">
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-sm text-zinc-900">{data.title}</div>
                            <div className="text-[11px] text-zinc-500">{data.subtitle}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleCompare(ck)}
                            className="text-zinc-400 hover:text-red-600"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="bg-zinc-950 text-white rounded-lg p-3 font-mono-num">
                          <div className="text-[10px] text-zinc-400">总进度</div>
                          <div className="text-xl font-bold mt-0.5">
                            {totalW} / {totalC}{' '}
                            <span className="text-xs font-normal text-zinc-400">({pct}%)</span>
                          </div>
                        </div>

                        <div className="space-y-1 text-xs text-zinc-600">
                          <div>包含原作：{data.sources.length} 部</div>
                          <div>关联改编动画：{linkedAnimeCount} 部</div>
                        </div>

                        <div className="space-y-1.5 border-t border-zinc-200 pt-2">
                          {data.sources.map((s) => (
                            <div key={s.id} className="text-[11px] flex justify-between gap-2">
                              <span className="truncate text-zinc-700">{s.title}</span>
                              <span className="font-mono-num text-zinc-500 shrink-0">
                                {srcTotalWatched(s)}/{srcTotalCount(s)}
                                {s.unit}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* 3-Pane Volume Detail Sub-Modal */}
        {detailSource && (
          <div
            className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4"
            onClick={() => setDetailSourceId(null)}
          >
            <div
              className="bg-white border border-zinc-200 rounded-2xl w-full max-w-6xl h-[86vh] flex flex-col shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Sub-Modal Header */}
              <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setDetailSourceId(null)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-zinc-100 hover:bg-zinc-200 rounded-md text-zinc-700"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> 返回书架
                  </button>
                  <div className="min-w-0">
                    <h4 className="font-editorial text-lg font-bold text-zinc-900 truncate">{detailSource.title}</h4>
                    <div className="text-xs text-zinc-500">
                      {detailSource.seriesName || '独立原作'} · {detailSource.type} · {detailSource.status}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {detailSeriesSources.length > 1 && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={detailSourceIdx <= 0}
                        onClick={() => setDetailSourceId(detailSeriesSources[detailSourceIdx - 1].id)}
                        className="p-1.5 border border-zinc-200 rounded-md text-zinc-600 hover:bg-zinc-50 disabled:opacity-30"
                        title="同系上一部"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={detailSourceIdx >= detailSeriesSources.length - 1}
                        onClick={() => setDetailSourceId(detailSeriesSources[detailSourceIdx + 1].id)}
                        className="p-1.5 border border-zinc-200 rounded-md text-zinc-600 hover:bg-zinc-50 disabled:opacity-30"
                        title="同系下一部"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenEditor(null, detailSource.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-zinc-900 text-white rounded-lg hover:bg-zinc-800"
                  >
                    <Pencil className="w-3.5 h-3.5" /> 编辑本部
                  </button>
                  <button
                    type="button"
                    onClick={() => setDetailSourceId(null)}
                    className="p-1.5 text-zinc-400 hover:text-zinc-900"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Sub-Modal Body */}
              <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
                {/* Left Sidebar: Adapting Anime + Same Series Other Sources */}
                <div className="w-full lg:w-[270px] shrink-0 border-b lg:border-b-0 lg:border-r border-zinc-200 bg-[#fbfbfa] p-4 overflow-y-auto space-y-5 text-xs">
                  <div>
                    <div className="font-semibold text-zinc-800 mb-2">关联改编动画 ({adaptingAnime.length})</div>
                    {adaptingAnime.length === 0 ? (
                      <p className="text-zinc-400">暂无关联改编动画</p>
                    ) : (
                      <div className="space-y-1.5">
                        {adaptingAnime.map((a) => {
                          const matchedAd = (a.adaptations || []).find((ad) => ad.sourceId === detailSource.id);
                          return (
                            <button
                              key={a.id}
                              type="button"
                              onClick={() => setPreviewAnimeId(previewAnimeId === a.id ? null : a.id)}
                              className={`w-full text-left p-2.5 rounded-lg border transition-colors ${
                                previewAnimeId === a.id
                                  ? 'border-zinc-900 bg-white'
                                  : 'border-zinc-200 bg-white hover:border-zinc-400'
                              }`}
                            >
                              <div className="font-semibold text-zinc-900 truncate">{a.title}</div>
                              {matchedAd?.rangeText && (
                                <div className="text-[11px] font-mono-num text-zinc-500 mt-0.5">
                                  改编：{matchedAd.rangeText}
                                </div>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {detailSeriesSources.length > 1 && (
                    <div className="border-t border-zinc-200 pt-4">
                      <div className="font-semibold text-zinc-800 mb-2">同系列其他原作</div>
                      <div className="space-y-1">
                        {detailSeriesSources.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              setDetailSourceId(s.id);
                              setPreviewAnimeId(null);
                            }}
                            className={`w-full text-left px-2.5 py-2 rounded-lg text-xs transition-colors ${
                              s.id === detailSource.id
                                ? 'bg-zinc-900 text-white font-medium'
                                : 'text-zinc-700 hover:bg-zinc-200/60'
                            }`}
                          >
                            <div className="truncate">{s.title}</div>
                            <div
                              className={`text-[10px] font-mono-num ${
                                s.id === detailSource.id ? 'text-zinc-300' : 'text-zinc-400'
                              }`}
                            >
                              {s.type} · {srcTotalWatched(s)}/{srcTotalCount(s)}
                              {s.unit}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Right Main Area: Kind Progress + Side-by-Side Volume Columns */}
                <div className="flex-1 overflow-y-auto p-6 space-y-5">
                  {previewAnime && (
                    <div className="bg-zinc-950 text-white rounded-xl p-4 flex items-center justify-between gap-4 text-xs">
                      <div className="space-y-1">
                        <div className="font-semibold text-sm">{previewAnime.title}</div>
                        <div className="text-zinc-400">
                          状态：{previewAnime.status} · 观看进度：{previewAnime.watchedEp}/{previewAnime.totalEp}集
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onJumpAnimeOnBoard(previewAnime.id);
                            onClose();
                          }}
                          className="px-3 py-1.5 bg-white text-zinc-900 rounded-lg font-medium hover:bg-zinc-200"
                        >
                          在看板中查看详情
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewAnimeId(null)}
                          className="p-1 text-zinc-400 hover:text-white"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Per-Kind Progress Summary */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    {VOL_KINDS.map((k) => {
                      const tot = readKindTotal(detailSource, k);
                      if (!tot && k !== '正卷') return null;
                      const w = readKindCount(detailSource, k);
                      const pct = tot > 0 ? Math.min(100, Math.round((w / tot) * 100)) : 0;
                      return (
                        <div key={k} className="border border-zinc-200 rounded-xl p-3 space-y-2 bg-zinc-50/50">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-zinc-800">{k}</span>
                            <span className="font-mono-num text-zinc-500">
                              {w}/{tot}
                            </span>
                          </div>
                          <div className="w-full h-1 bg-zinc-200 rounded-full overflow-hidden">
                            <div className="h-full bg-zinc-900" style={{ width: `${pct}%` }} />
                          </div>
                          {w < tot && (
                            <button
                              type="button"
                              onClick={() => onPlusSourceKind(detailSource.id, k)}
                              className="w-full py-1 text-[11px] bg-white border border-zinc-200 rounded hover:bg-zinc-900 hover:text-white transition-colors font-mono-num"
                            >
                              +1 {k}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Volumes Grouped by Kind */}
                  {(() => {
                    const vols = normalizeVolumes(detailSource.volumes);
                    if (vols.length === 0) {
                      return (
                        <div className="text-center py-12 border border-dashed border-zinc-300 rounded-xl text-xs text-zinc-500 space-y-2">
                          <p>尚未录入具体分卷目录，可点击右上角「编辑本部」添加每卷名称与链接。</p>
                        </div>
                      );
                    }

                    const activeKinds = VOL_KINDS.filter((k) => vols.some((v) => v.kind === k));
                    return (
                      <div className="space-y-6">
                        {activeKinds.map((k) => {
                          const list = vols.filter((v) => v.kind === k);
                          return (
                            <div key={k} className="space-y-2.5">
                              <div className="flex items-center justify-between border-b border-zinc-200 pb-1.5">
                                <h5 className="font-semibold text-sm text-zinc-900">
                                  {k}（{list.filter((v) => v.read).length}/{list.length}）
                                </h5>
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {list.map((v, idxInKind) => {
                                  const volNo = idxInKind + 1;
                                  const lbl = volumeLabel(k, volNo, detailSource.unit || '卷');
                                  const noteKey = `${detailSource.id}:${k}:${volNo}`;
                                  const noteVal = noteInputs[noteKey] || '';

                                  return (
                                    <div
                                      key={volNo}
                                      className={`border rounded-xl p-3.5 space-y-2 text-xs transition-colors ${
                                        v.read
                                          ? 'border-emerald-200 bg-emerald-50/30'
                                          : 'border-zinc-200 bg-white'
                                      }`}
                                    >
                                      <div className="flex items-start justify-between gap-2">
                                        <div>
                                          <span className="font-mono-num font-semibold text-zinc-900 mr-1.5">
                                            {lbl}
                                          </span>
                                          <span className="font-semibold text-zinc-800">{v.name || '未命名'}</span>
                                          {v.date && (
                                            <span className="ml-2 text-[11px] font-mono-num text-zinc-400">
                                              {v.date}
                                            </span>
                                          )}
                                        </div>

                                        <button
                                          type="button"
                                          onClick={() => onToggleVolumeRead(detailSource.id, k, volNo)}
                                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium shrink-0 ${
                                            v.read
                                              ? 'bg-emerald-600 text-white'
                                              : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                                          }`}
                                        >
                                          {v.read ? (
                                            <>
                                              <Check className="w-3 h-3" /> 已读
                                            </>
                                          ) : (
                                            '标记已读'
                                          )}
                                        </button>
                                      </div>

                                      {v.intro && <p className="text-zinc-600 leading-relaxed">{v.intro}</p>}

                                      {v.links.length > 0 && (
                                        <ReadLinks
                                          links={v.links}
                                          fallbackLabel="阅读"
                                          localOpenMode={localOpenMode}
                                          openerCfg={openerCfg}
                                          onToast={onToast}
                                        />
                                      )}

                                      {/* Multi-note list */}
                                      {v.notes.length > 0 && (
                                        <div className="space-y-1 pt-1">
                                          {v.notes.map((nt, ni) => (
                                            <div
                                              key={ni}
                                              className="flex items-start justify-between gap-2 bg-zinc-50 border border-zinc-200/80 rounded px-2 py-1"
                                            >
                                              <span className="text-zinc-700">{nt}</span>
                                              <button
                                                type="button"
                                                onClick={() => onDeleteVolumeNote(detailSource.id, k, volNo, ni)}
                                                className="text-zinc-400 hover:text-red-600 shrink-0"
                                              >
                                                <Trash2 className="w-3 h-3" />
                                              </button>
                                            </div>
                                          ))}
                                        </div>
                                      )}

                                      <div className="flex items-center gap-1.5 pt-1">
                                        <input
                                          type="text"
                                          value={noteVal}
                                          onChange={(e) =>
                                            setNoteInputs((p) => ({ ...p, [noteKey]: e.target.value }))
                                          }
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter' && noteVal.trim()) {
                                              e.preventDefault();
                                              onAddVolumeNote(detailSource.id, k, volNo, noteVal);
                                              setNoteInputs((p) => ({ ...p, [noteKey]: '' }));
                                            }
                                          }}
                                          placeholder="+ 本卷笔记（回车保存）"
                                          className="flex-1 px-2 py-1 text-[11px] bg-white border border-dashed border-zinc-300 rounded focus:outline-none focus:border-zinc-500"
                                        />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
