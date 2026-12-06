import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, BookMarked, ChevronDown, ChevronRight, Plus, Trash2, X } from 'lucide-react';
import type { SeriesSource } from '../types';
import { normalizeLinkList } from '../utils/links';
import {
  assignSeriesThemes,
  getSeriesTheme,
  normalizeVolumes,
  parseSeriesLevels,
  readKindCount,
  readKindTotal,
  SOURCE_TYPES,
  SOURCE_UNITS,
  syncLegacyWatchedFields,
  VOL_KINDS,
} from '../utils/series';
import { LinkListEditor } from './ReadLinks';
import { VolumeEditor } from './VolumeEditor';

interface SeriesSourceEditorModalProps {
  open: boolean;
  onClose: () => void;
  seriesSources: SeriesSource[];
  seriesScope: string | null; // null = all, string = filter to parent/child series
  editSourceId: string | null; // if set, edit/create focused single source
  onSaveSources: (next: SeriesSource[]) => void;
  onToast: (msg: string) => void;
}

export const SeriesSourceEditorModal: React.FC<SeriesSourceEditorModalProps> = ({
  open,
  onClose,
  seriesSources,
  seriesScope,
  editSourceId,
  onSaveSources,
  onToast,
}) => {
  const [draft, setDraft] = useState<SeriesSource[]>([]);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!open) return;
    const cloned: SeriesSource[] = seriesSources.map((s) => ({
      ...s,
      links: normalizeLinkList(s),
      volumes: normalizeVolumes(s.volumes),
    }));
    setDraft(cloned);
    if (editSourceId) {
      setExpandedIds(new Set([editSourceId]));
    } else if (seriesScope) {
      const ids = cloned
        .filter((s) => {
          const lvl = parseSeriesLevels(s.seriesName);
          return lvl.full === seriesScope || lvl.parent === seriesScope;
        })
        .map((s) => s.id);
      setExpandedIds(new Set(ids));
    } else {
      setExpandedIds(new Set(cloned.slice(0, 3).map((s) => s.id)));
    }
  }, [open, seriesSources, seriesScope, editSourceId]);

  const seriesThemeMap = useMemo(
    () => assignSeriesThemes(draft.map((s) => parseSeriesLevels(s.seriesName).parent)),
    [draft]
  );

  if (!open) return null;

  const visibleIndices: number[] = [];
  draft.forEach((s, idx) => {
    if (editSourceId) {
      if (s.id === editSourceId) visibleIndices.push(idx);
    } else if (seriesScope) {
      const lvl = parseSeriesLevels(s.seriesName);
      if (lvl.full === seriesScope || lvl.parent === seriesScope) visibleIndices.push(idx);
    } else {
      visibleIndices.push(idx);
    }
  });

  const addNewSource = (presetSeries?: string) => {
    const id = `src-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const newSrc: SeriesSource = {
      id,
      seriesName: presetSeries || seriesScope || '',
      type: '轻小说',
      title: '',
      status: '连载中',
      unit: '卷',
      watched: 0,
      total: 1,
      links: [],
      note: '',
      volumes: [{ kind: '正卷', name: '', intro: '', date: '', links: [], read: false, notes: [] }],
    };
    setDraft((prev) => [newSrc, ...prev]);
    setExpandedIds((prev) => new Set(prev).add(id));
  };

  const updateSrc = (idx: number, patch: Partial<SeriesSource>) => {
    setDraft((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const merged = { ...item, ...patch };
        return syncLegacyWatchedFields(merged);
      })
    );
  };

  const removeSrc = (idx: number) => {
    setDraft((prev) => prev.filter((_, i) => i !== idx));
  };

  const moveSrc = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draft.length) return;
    setDraft((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next;
    });
  };

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft
      .filter((s) => (s.title || '').trim() || (s.seriesName || '').trim())
      .map((s) =>
        syncLegacyWatchedFields({
          ...s,
          seriesName: (s.seriesName || '').trim(),
          title: (s.title || '').trim() || '未命名原作',
          links: normalizeLinkList(s).filter((l) => l.url),
          volumes: normalizeVolumes(s.volumes),
        })
      );
    onSaveSources(cleaned);
    onToast('系列原作书架已保存');
    onClose();
  };

  const seriesNamesDatalist = Array.from(new Set(draft.map((s) => s.seriesName).filter(Boolean)));

  return (
    <div
      className="fixed inset-0 z-[55] bg-black/45 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="bg-white/95 backdrop-blur-xl border border-zinc-200/90 rounded-2xl w-full max-w-4xl h-[90vh] flex flex-col shadow-2xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-zinc-200/80 bg-white/80 backdrop-blur-md flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200/80 flex items-center justify-center shrink-0">
              <BookMarked className="w-4.5 h-4.5 text-amber-600" />
            </div>
            <div>
              <h3 className="font-editorial text-lg font-bold text-zinc-900">
                {editSourceId
                  ? '编辑原作条目'
                  : seriesScope
                  ? `管理系列原作 · ${seriesScope}`
                  : '系列原作书架管理'}
              </h3>
              <p className="text-xs text-zinc-500 mt-0.5">
                支持 `大系列/子系列` 二级归类，并可逐卷记录名称、发售日、阅读链接与已读勾选
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!editSourceId && (
              <>
                <button
                  type="button"
                  onClick={() => setExpandedIds(new Set(visibleIndices.map((i) => draft[i].id)))}
                  className="px-2.5 py-1 text-xs bg-white border border-zinc-200 rounded-md hover:bg-zinc-50 text-zinc-700"
                >
                  全部展开
                </button>
                <button
                  type="button"
                  onClick={() => setExpandedIds(new Set())}
                  className="px-2.5 py-1 text-xs bg-white border border-zinc-200 rounded-md hover:bg-zinc-50 text-zinc-700"
                >
                  全部收起
                </button>
                <button
                  type="button"
                  onClick={() => addNewSource()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-zinc-900 text-white rounded-lg hover:bg-zinc-800"
                >
                  <Plus className="w-3.5 h-3.5" /> 新增原作
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <datalist id="src-mgr-series-list">
          {seriesNamesDatalist.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>

        <div className="relative flex-1 min-h-0 overflow-hidden bg-gradient-to-br from-indigo-100/40 via-stone-50 to-amber-100/35">
          <div
            className="pointer-events-none absolute -top-20 -left-16 w-72 h-72 rounded-full bg-indigo-200/35 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute top-1/3 -right-16 w-80 h-80 rounded-full bg-rose-200/30 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -bottom-20 left-1/3 w-72 h-72 rounded-full bg-teal-200/30 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative h-full overflow-y-auto p-6 space-y-4">
          {visibleIndices.length === 0 ? (
            <div className="text-center py-12 text-xs text-zinc-400 space-y-3">
              <p>当前范围内暂无原作记录。</p>
              <button
                type="button"
                onClick={() => addNewSource()}
                className="px-3.5 py-1.5 bg-zinc-900 text-white rounded-lg hover:bg-zinc-800"
              >
                + 添加第一部原作
              </button>
            </div>
          ) : (
            visibleIndices.map((idx) => {
              const src = draft[idx];
              const isOpen = expandedIds.has(src.id);
              const vols = normalizeVolumes(src.volumes);
              const parentSeries = parseSeriesLevels(src.seriesName).parent;
              const theme = seriesThemeMap.get(parentSeries) || getSeriesTheme(parentSeries);
              const kindSummary = VOL_KINDS.map((k) => {
                const tot = readKindTotal(src, k);
                if (!tot) return '';
                return `${k} ${readKindCount(src, k)}/${tot}`;
              })
                .filter(Boolean)
                .join(' · ');

              return (
                <div
                  key={src.id}
                  style={{
                    background: theme.sectionBg,
                    borderColor: theme.sectionBorder,
                    boxShadow:
                      'inset 0 1px 0 rgba(255,255,255,0.85), 0 8px 22px -10px rgba(15,23,42,0.1)',
                  }}
                  className="border-[1.5px] rounded-2xl overflow-hidden backdrop-blur-md transition-all"
                >
                  <div
                    onClick={() => toggleExpand(src.id)}
                    style={{
                      backgroundColor: theme.headerBg,
                      borderColor: theme.sectionBorder,
                    }}
                    className={`px-4 py-3 flex items-center justify-between gap-2 cursor-pointer backdrop-blur-md ${
                      isOpen ? 'border-b' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {isOpen ? (
                        <ChevronDown className="w-4 h-4 text-zinc-600 shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-zinc-600 shrink-0" />
                      )}
                      <span
                        className="w-1.5 h-4 rounded-full shrink-0"
                        style={{ backgroundColor: theme.accent }}
                      />
                      <span className="text-xs font-semibold text-zinc-900 truncate">
                        {src.title || '（未命名原作）'}
                      </span>
                      <span
                        style={{ backgroundColor: theme.badgeBg, color: theme.badgeText }}
                        className="text-[11px] font-medium px-2 py-0.5 rounded-md shrink-0"
                      >
                        {src.seriesName || '未分组'} · {src.type} · {src.status}
                      </span>
                      {kindSummary && (
                        <span className="text-[11px] font-mono-num text-zinc-600 truncate hidden sm:inline">
                          ({kindSummary})
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      {!editSourceId && (
                        <>
                          <button
                            type="button"
                            onClick={() => moveSrc(idx, -1)}
                            disabled={idx === 0}
                            className="p-1 text-zinc-500 hover:text-zinc-900 hover:bg-white/60 rounded disabled:opacity-30"
                            title="上移"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveSrc(idx, 1)}
                            disabled={idx === draft.length - 1}
                            className="p-1 text-zinc-500 hover:text-zinc-900 hover:bg-white/60 rounded disabled:opacity-30"
                            title="下移"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => removeSrc(idx)}
                        className="p-1 text-zinc-500 hover:text-red-600 hover:bg-white/60 rounded"
                        title="删除此原作"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isOpen && (
                    <div className="p-4 space-y-3 text-xs bg-white/55 backdrop-blur-sm">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <label className="space-y-1">
                          <span className="text-zinc-600 font-medium">所属系列（支持 大系列/子系列）</span>
                          <input
                            type="text"
                            list="src-mgr-series-list"
                            value={src.seriesName}
                            onChange={(e) => updateSrc(idx, { seriesName: e.target.value })}
                            placeholder="如：魔法禁书目录/旧约"
                            className="w-full px-2.5 py-1.5 bg-white/90 border border-zinc-200/90 rounded-md focus:outline-none focus:border-zinc-400"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-zinc-600 font-medium">原作标题</span>
                          <input
                            type="text"
                            value={src.title}
                            onChange={(e) => updateSrc(idx, { title: e.target.value })}
                            placeholder="如：魔法禁书目录（旧约）"
                            className="w-full px-2.5 py-1.5 bg-white/90 border border-zinc-200/90 rounded-md focus:outline-none focus:border-zinc-400"
                          />
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          <label className="space-y-1">
                            <span className="text-zinc-600 font-medium">载体</span>
                            <select
                              value={src.type}
                              onChange={(e) => {
                                const info = SOURCE_TYPES.find((x) => x.value === e.target.value);
                                updateSrc(idx, { type: e.target.value, unit: info ? info.unit : src.unit });
                              }}
                              className="w-full px-2 py-1.5 bg-white/90 border border-zinc-200/90 rounded-md focus:outline-none focus:border-zinc-400"
                            >
                              {SOURCE_TYPES.map((t) => (
                                <option key={t.value} value={t.value}>
                                  {t.label}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="space-y-1">
                            <span className="text-zinc-600 font-medium">状态</span>
                            <select
                              value={src.status}
                              onChange={(e) => updateSrc(idx, { status: e.target.value })}
                              className="w-full px-2 py-1.5 bg-white/90 border border-zinc-200/90 rounded-md focus:outline-none focus:border-zinc-400"
                            >
                              <option value="连载中">连载中</option>
                              <option value="已完结">已完结</option>
                              <option value="休刊中">休刊中</option>
                            </select>
                          </label>
                          <label className="space-y-1">
                            <span className="text-zinc-600 font-medium">单位</span>
                            <select
                              value={src.unit}
                              onChange={(e) => updateSrc(idx, { unit: e.target.value })}
                              className="w-full px-2 py-1.5 bg-white/90 border border-zinc-200/90 rounded-md focus:outline-none focus:border-zinc-400"
                            >
                              {SOURCE_UNITS.map((u) => (
                                <option key={u} value={u}>
                                  {u}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <label className="space-y-1">
                          <span className="text-zinc-600 font-medium">总{src.unit}数（正卷参考）</span>
                          <input
                            type="number"
                            min={0}
                            value={src.total}
                            onChange={(e) => updateSrc(idx, { total: Math.max(0, Number(e.target.value) || 0) })}
                            className="w-full px-2.5 py-1.5 bg-white/90 border border-zinc-200/90 rounded-md font-mono-num focus:outline-none focus:border-zinc-400"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="text-zinc-600 font-medium">已读正卷（无分卷时生效）</span>
                          <input
                            type="number"
                            min={0}
                            value={src.watched}
                            onChange={(e) => updateSrc(idx, { watched: Math.max(0, Number(e.target.value) || 0) })}
                            className="w-full px-2.5 py-1.5 bg-white/90 border border-zinc-200/90 rounded-md font-mono-num focus:outline-none focus:border-zinc-400"
                          />
                        </label>
                        <label className="col-span-2 space-y-1">
                          <span className="text-zinc-600 font-medium">简介 / 备注</span>
                          <input
                            type="text"
                            value={src.note || ''}
                            onChange={(e) => updateSrc(idx, { note: e.target.value })}
                            placeholder="如：改编范围、版本说明…"
                            className="w-full px-2.5 py-1.5 bg-white/90 border border-zinc-200/90 rounded-md focus:outline-none focus:border-zinc-400"
                          />
                        </label>
                      </div>

                      <LinkListEditor
                        links={normalizeLinkList(src)}
                        title="原作总地址（官网 / 文库 / 本地目录）"
                        onChange={(links) => updateSrc(idx, { links })}
                      />

                      <VolumeEditor
                        volumes={vols}
                        unit={src.unit}
                        totalCount={src.total}
                        watchedCount={src.watched}
                        onChange={(nextVols) => updateSrc(idx, { volumes: nextVols })}
                        defaultOpen={Boolean(editSourceId)}
                      />
                    </div>
                  )}
                </div>
              );
            })
          )}
          </div>
        </div>

        <div className="px-6 py-3 border-t border-zinc-200/80 bg-white/85 backdrop-blur-md flex items-center justify-between shrink-0">
          <span className="text-xs text-zinc-500">当前共 {draft.length} 部系列原作</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 rounded-lg hover:bg-zinc-100"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 text-xs font-medium text-white bg-zinc-900 rounded-lg hover:bg-zinc-800"
            >
              保存更改
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
