import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  BookMarked,
  CalendarClock,
  Check,
  Clapperboard,
  Film,
  GitBranch,
  Info,
  Link2,
  PanelRightClose,
  Pencil,
  Plus,
  Sparkles,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import type { EnrichedAnime, EpisodeInfo, ExtraEpisodeDetail, OpenerConfig, SeriesSource } from '../types';
import {
  entryKindLabel,
  getEpisodeInfo,
  getExtraEpisodeDetail,
  getExtraEpisodeSubLabel,
  hasAnyEpisodeInfo,
  mediaFormatLabel,
  SPINOFF_RELATION_LABELS,
} from '../utils/metrics';
import { getVolEntries, normalizeVolumes, volumeLabel, volumeSummaryText } from '../utils/series';
import { LinkListEditor, ReadLinks } from './ReadLinks';

export type InspectorTab = 'overview' | 'episodes' | 'info';

interface InspectorPanelProps {
  item: EnrichedAnime | null;
  seriesSources: SeriesSource[];
  activeTab: InspectorTab;
  onTabChange: (t: InspectorTab) => void;
  localOpenMode: string;
  openerCfg: OpenerConfig;
  onEdit: (item: EnrichedAnime) => void;
  onDelete: (item: EnrichedAnime) => void;
  onAddSubSpinoff: (item: EnrichedAnime) => void;
  onAddPart: (seriesName: string) => void;
  onSelectAnime: (id: string) => void;
  onPlusMain: (id: string) => void;
  onCatchUpMain: (id: string) => void;
  onPlusPart: (id: string, partIdx: number) => void;
  onCatchUpPart: (id: string, partIdx: number) => void;
  onPlusTrackType: (id: string, trackType: string) => void;
  onFinishTrackType: (id: string, trackType: string) => void;
  onToggleExtra: (id: string, exIdx: number) => void;
  onPlusLit: (id: string, litKey: 'primary' | 'manga') => void;
  onFinishLit: (id: string, litKey: 'primary' | 'manga') => void;
  onSetWatchedEp: (id: string, nextWatched: number) => void;
  onUpdateEpisodeInfo: (animeId: string, epNo: number, updater: (prev: EpisodeInfo) => EpisodeInfo) => void;
  onSetExtraWatched: (animeId: string, extraIdx: number, nextWatched: number) => void;
  onUpdateExtraEpisodeDetail: (
    animeId: string,
    extraIdx: number,
    subIdx: number,
    updater: (prev: ExtraEpisodeDetail) => ExtraEpisodeDetail
  ) => void;
  onJumpSource: (sourceId: string, sourceTitle: string) => void;
  onCollapse?: () => void;
  onToast: (msg: string) => void;
}

type EditingEpisodeTarget =
  | { kind: 'main'; epNo: number }
  | { kind: 'extra'; extraIdx: number; subIdx: number }
  | null;

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  item,
  seriesSources,
  activeTab,
  onTabChange,
  localOpenMode,
  openerCfg,
  onEdit,
  onDelete,
  onAddSubSpinoff,
  onAddPart,
  onSelectAnime,
  onPlusMain,
  onCatchUpMain,
  onPlusPart,
  onCatchUpPart,
  onPlusTrackType,
  onFinishTrackType,
  onToggleExtra,
  onPlusLit,
  onFinishLit,
  onSetWatchedEp,
  onUpdateEpisodeInfo,
  onSetExtraWatched,
  onUpdateExtraEpisodeDetail,
  onJumpSource,
  onCollapse,
  onToast,
}) => {
  const [editingTarget, setEditingTarget] = useState<EditingEpisodeTarget>(null);
  const [newNoteText, setNewNoteText] = useState('');
  const sourceMap = new Map(seriesSources.map((s) => [s.id, s]));

  useEffect(() => {
    setEditingTarget(null);
    setNewNoteText('');
  }, [item?.id]);

  if (!item) {
    return (
      <aside className="w-full lg:w-[390px] xl:w-[420px] shrink-0 bg-white border-l border-zinc-200/90 flex flex-col h-full">
        {onCollapse && (
          <div className="px-5 pt-4 pb-2 flex justify-end">
            <button
              type="button"
              onClick={onCollapse}
              title="收起右侧详细信息"
              className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 transition-colors"
            >
              <PanelRightClose className="w-4 h-4" />
            </button>
          </div>
        )}
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-zinc-400">
          <p className="text-sm">点击左侧任意作品卡片或表格行，在此查看详细排期、逐集信息与改编来源。</p>
        </div>
      </aside>
    );
  }

  const primaryTrack = item.progressTracks[0];
  const editingMainInfo =
    editingTarget?.kind === 'main'
      ? getEpisodeInfo(item, editingTarget.epNo) || {
          epNo: editingTarget.epNo,
          title: '',
          intro: '',
          links: [],
          notes: [],
        }
      : null;

  const editingExtraObj =
    editingTarget?.kind === 'extra'
      ? item.extraEpisodes.find((ex) => ex.idx === editingTarget.extraIdx) || null
      : null;
  const editingExtraSubIdx = editingTarget?.kind === 'extra' ? editingTarget.subIdx : 0;
  const editingExtraDetail = editingExtraObj
    ? getExtraEpisodeDetail(editingExtraObj, editingExtraSubIdx)
    : null;
  const editingExtraLabel = editingExtraObj
    ? getExtraEpisodeSubLabel(editingExtraObj, editingExtraSubIdx)
    : '';

  const trackBarColors = (isMain: boolean, isLitOnly?: boolean): { watched: string; aired: string } => {
    if (isLitOnly) return { watched: 'bg-amber-600', aired: 'bg-amber-200' };
    if (!isMain) return { watched: 'bg-teal-600', aired: 'bg-teal-200' };
    if (item.status === '已看完') return { watched: 'bg-indigo-600', aired: 'bg-indigo-200' };
    if (item.isReadyToBinge) return { watched: 'bg-emerald-600', aired: 'bg-emerald-200' };
    if (item.status === '追更中') return { watched: 'bg-rose-600', aired: 'bg-rose-200' };
    if (item.status === '养肥中') return { watched: 'bg-amber-600', aired: 'bg-amber-200' };
    return { watched: 'bg-zinc-600', aired: 'bg-zinc-300' };
  };

  return (
    <aside className="w-full lg:w-[390px] xl:w-[420px] shrink-0 bg-white border-l border-zinc-200/90 flex flex-col h-full">
      {/* Header */}
      <div className="px-6 pt-5 pb-3 border-b border-zinc-200/70">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-editorial text-xl font-bold text-zinc-900 leading-snug truncate">
              {item.title}
            </h2>
            <div className="text-xs text-zinc-500 mt-0.5 truncate">
              {item.seriesName || '独立作品'} · {entryKindLabel(item.entryKind)} · {mediaFormatLabel(item.mediaFormat)}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onEdit(item)}
              className="px-2.5 py-1 text-xs font-medium text-zinc-700 bg-zinc-50 hover:bg-sky-50 hover:text-sky-700 hover:border-sky-200 border border-zinc-200 rounded-md inline-flex items-center gap-1 transition-colors"
            >
              <Pencil className="w-3 h-3 text-sky-600" /> 编辑
            </button>
            {onCollapse && (
              <button
                type="button"
                onClick={onCollapse}
                title="收起右侧详细信息"
                className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 transition-colors"
              >
                <PanelRightClose className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Clean Underline Tabs with semantic icon colors */}
        <div className="flex items-center gap-5 mt-4 -mb-3">
          {(
            [
              { id: 'overview', label: '进度与排期', icon: BarChart3, color: 'text-indigo-600' },
              ...(!item.isMediaOnly
                ? [
                    {
                      id: 'episodes',
                      label:
                        item.extraTotalCount > 0
                          ? `各集详情 (${item.totalEp}+${item.extraTotalCount})`
                          : `各集详情 (${item.totalEp})`,
                      icon: Film,
                      color: 'text-teal-600',
                    },
                  ]
                : []),
              {
                id: 'info',
                label:
                  !item.isMediaOnly && item.adaptations.length > 0
                    ? `改编与信息 (${item.adaptations.length})`
                    : '改编与信息',
                icon: Info,
                color: 'text-amber-600',
              },
            ] as const
          ).map((t) => {
            const IconComp = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onTabChange(t.id as InspectorTab)}
                className={`pb-2.5 text-xs font-medium inline-flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap ${
                  active
                    ? 'border-zinc-900 text-zinc-900'
                    : 'border-transparent text-zinc-400 hover:text-zinc-700'
                }`}
              >
                <IconComp className={`w-3.5 h-3.5 ${active ? t.color : 'text-zinc-400'}`} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Inspector Scrollable Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-5">
        {activeTab === 'overview' && (
          <>
            {/* 2-Card Contrast Summary */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-zinc-950 text-white rounded-xl p-4 flex flex-col justify-between min-h-[132px]">
                <div className="flex items-center justify-between text-[11px] text-zinc-400 font-mono-num">
                  <span>{item.isMediaOnly ? 'READ' : 'WATCHED'}</span>
                  <span>{item.groupYear}</span>
                </div>
                <div className="font-mono-num text-3xl font-semibold tracking-tight my-1">
                  {primaryTrack ? `${primaryTrack.watched}/${primaryTrack.total}` : '0/0'}
                  <span className="text-xs font-normal text-zinc-400 ml-1">{primaryTrack?.unit || '集'}</span>
                </div>
                <div className="text-[11px] text-zinc-400 truncate">
                  {item.isMediaOnly ? item.litSerialStatus : `已播 ${item.airedEp}/${item.totalEp} 集`}
                </div>
              </div>

              <div className="bg-zinc-50 border border-zinc-200/80 rounded-xl p-4 flex flex-col justify-between min-h-[132px]">
                <div className="flex items-center justify-between text-[11px] text-zinc-500">
                  <span>囤积与状态</span>
                  <span
                    className={`font-medium ${
                      item.isReadyToBinge
                        ? 'text-emerald-700'
                        : item.status === '追更中'
                        ? 'text-rose-600'
                        : item.status === '养肥中'
                        ? 'text-amber-700'
                        : 'text-zinc-700'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
                <div className="font-editorial text-xl font-bold text-zinc-900 my-1">
                  {item.isMediaOnly
                    ? item.stockEp > 0
                      ? `待读 ${item.stockEp}`
                      : '已读平'
                    : item.stockEp > 0
                    ? `共囤 ${item.stockEp} 集`
                    : '已追平'}
                </div>
                <div className="text-[11px] text-zinc-500 line-clamp-2">
                  {item.bingeForecastText || item.countdownText}
                </div>
              </div>
            </div>

            {/* Progress Tracks Control List */}
            <div className="border border-zinc-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-zinc-100 pb-2">
                <span className="text-xs font-semibold text-zinc-800 inline-flex items-center gap-1.5">
                  <BarChart3 className="w-3.5 h-3.5 text-indigo-600" />
                  分轨进度控制
                </span>
                <span className="text-[11px] text-zinc-400 font-mono-num">{item.progressTracks.length} 条轨道</span>
              </div>

              {item.progressTracks.map((tr) => {
                const pct = tr.total > 0 ? Math.min(100, Math.round((tr.watched / tr.total) * 100)) : 0;
                const airedPct = tr.total > 0 ? Math.min(100, Math.round((tr.aired / tr.total) * 100)) : 0;
                const barColors = trackBarColors(tr.isMain, tr.isLitOnly);
                return (
                  <div key={tr.key} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-semibold text-zinc-900">{tr.label}</span>
                        <span className="font-mono-num text-zinc-500">
                          {tr.watched}/{tr.total}
                          {tr.unit || '集'}
                          {!tr.isLitOnly && ` · 播${tr.aired}`}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {tr.watched < tr.total ? (
                          tr.isLitOnly ? (
                            <>
                              <button
                                type="button"
                                onClick={() => onPlusLit(item.id, tr.litKey || 'primary')}
                                className="px-2 py-0.5 text-[11px] font-mono-num bg-amber-600 text-white rounded hover:bg-amber-700"
                              >
                                +1{tr.unit || '卷'}
                              </button>
                              <button
                                type="button"
                                onClick={() => onFinishLit(item.id, tr.litKey || 'primary')}
                                className="px-2 py-0.5 text-[11px] bg-zinc-100 text-zinc-700 rounded hover:bg-zinc-200"
                              >
                                全读
                              </button>
                            </>
                          ) : tr.isMain && !tr.isPartSegment ? (
                            <>
                              <button
                                type="button"
                                onClick={() => onPlusMain(item.id)}
                                className="px-2 py-0.5 text-[11px] font-mono-num bg-zinc-900 text-white rounded hover:bg-zinc-700"
                              >
                                +1集
                              </button>
                              {tr.aired > tr.watched && (
                                <button
                                  type="button"
                                  onClick={() => onCatchUpMain(item.id)}
                                  className="px-2 py-0.5 text-[11px] bg-emerald-50 text-emerald-700 rounded hover:bg-emerald-600 hover:text-white transition-colors"
                                >
                                  追平
                                </button>
                              )}
                            </>
                          ) : tr.isMain && tr.isPartSegment ? (
                            <>
                              <button
                                type="button"
                                onClick={() => onPlusPart(item.id, tr.partIdx || 1)}
                                className="px-2 py-0.5 text-[11px] font-mono-num bg-zinc-900 text-white rounded hover:bg-zinc-700"
                              >
                                +1集
                              </button>
                              {tr.aired > tr.watched && (
                                <button
                                  type="button"
                                  onClick={() => onCatchUpPart(item.id, tr.partIdx || 1)}
                                  className="px-2 py-0.5 text-[11px] bg-emerald-50 text-emerald-700 rounded hover:bg-emerald-600 hover:text-white transition-colors"
                                >
                                  追平
                                </button>
                              )}
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => onPlusTrackType(item.id, tr.key)}
                                className="px-2 py-0.5 text-[11px] font-mono-num bg-teal-600 text-white rounded hover:bg-teal-700"
                              >
                                +1
                              </button>
                              {tr.aired > 0 && (
                                <button
                                  type="button"
                                  onClick={() => onFinishTrackType(item.id, tr.key)}
                                  className="px-2 py-0.5 text-[11px] bg-zinc-100 text-zinc-700 rounded hover:bg-zinc-200"
                                >
                                  全看
                                </button>
                              )}
                            </>
                          )
                        ) : (
                          <span className="text-[11px] text-emerald-700 font-medium">已完成</span>
                        )}
                      </div>
                    </div>

                    <div className="w-full h-1.5 bg-zinc-100 rounded-full overflow-hidden relative">
                      {!tr.isLitOnly && (
                        <div
                          className={`absolute inset-y-0 left-0 ${barColors.aired} transition-all`}
                          style={{ width: `${airedPct}%` }}
                        />
                      )}
                      <div
                        className={`absolute inset-y-0 left-0 ${barColors.watched} transition-all`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    {tr.isLitOnly && tr.volumes && tr.volumes.length > 0 && (
                      <details className="pt-1 text-[11px] text-zinc-600">
                        <summary className="cursor-pointer font-medium text-zinc-700">
                          分卷目录（{volumeSummaryText(tr.volumes)}）
                        </summary>
                        <div className="mt-1.5 space-y-1 max-h-40 overflow-y-auto pr-1">
                          {normalizeVolumes(tr.volumes).map((v, vi) => {
                            const isRead = v.kind === '正卷' && vi < tr.watched;
                            return (
                              <div key={vi} className="flex items-start gap-1.5 py-0.5 border-b border-zinc-100 last:border-b-0">
                                <span className={isRead ? 'text-emerald-700 font-medium' : 'text-zinc-500'}>
                                  {isRead ? '✓' : '·'} {volumeLabel(v.kind, vi + 1, tr.unit)}
                                </span>
                                <span className="text-zinc-800">{v.name}</span>
                              </div>
                            );
                          })}
                        </div>
                      </details>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Extra Episodes Breakdown */}
            {!item.isMediaOnly && item.extraEpisodes.length > 0 && (
              <div className="border border-zinc-200 rounded-xl p-4 space-y-2">
                <div className="text-xs font-semibold text-zinc-800 inline-flex items-center gap-1.5">
                  <Clapperboard className="w-3.5 h-3.5 text-violet-600" />
                  SP / OVA / OAD 明细
                </div>
                <div className="space-y-1.5">
                  {item.extraEpisodes.map((ex) => (
                    <div
                      key={ex.idx}
                      className="flex items-center justify-between gap-2 text-xs py-1 border-b border-zinc-100 last:border-b-0"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-zinc-800">{ex.epNo}</span>
                        {ex.title && <span className="text-zinc-500 ml-1">· {ex.title}</span>}
                        <span className="text-zinc-400 font-mono-num ml-1.5">
                          ({ex.watched}/{ex.airedCount}/{ex.count})
                        </span>
                      </div>
                      {ex.airedCount > 0 && (
                        <button
                          type="button"
                          onClick={() => onToggleExtra(item.id, ex.idx)}
                          className="px-2 py-0.5 text-[11px] bg-zinc-100 hover:bg-teal-600 hover:text-white rounded text-zinc-700 shrink-0 transition-colors"
                        >
                          {ex.watched >= ex.count ? '重置' : '+1'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Schedule & Season Parts */}
            {!item.isMediaOnly && !item.isManualCompleted && (
              <div className="border border-zinc-200 rounded-xl p-4 space-y-2 text-xs">
                <div className="text-xs font-semibold text-zinc-800 mb-1 inline-flex items-center gap-1.5">
                  <CalendarClock className="w-3.5 h-3.5 text-teal-600" />
                  播出排期
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>首播日期</span>
                  <span className="font-mono-num text-zinc-900">
                    {item.actualStartStr} {item.actualStartWeekday} {item.effectivePremiereTime}
                  </span>
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>更新周期</span>
                  <span className="font-mono-num text-zinc-900">每 {item.cycle} 天</span>
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>预计完结</span>
                  <span className="font-mono-num text-zinc-900">
                    {item.endDateStr} {item.endWeekday} {item.finalRegularTime}
                  </span>
                </div>
                {item.hiatuses.length > 0 && (
                  <div className="pt-1.5 border-t border-zinc-100 text-amber-700">
                    断更记录：{item.hiatuses.length} 次（共顺延 {item.totalHiatusDays} 天）
                  </div>
                )}
              </div>
            )}

            {/* Subtle shortcut to view Adaptation Info */}
            {!item.isMediaOnly && item.adaptations.length > 0 && (
              <button
                type="button"
                onClick={() => onTabChange('info')}
                className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl border border-amber-200/80 bg-amber-50/50 hover:bg-amber-50 text-xs transition-colors"
              >
                <span className="inline-flex items-center gap-2 font-medium text-amber-900">
                  <BookMarked className="w-3.5 h-3.5 text-amber-600" />
                  改编自 {item.adaptations.length} 部系列原作
                </span>
                <span className="text-amber-700">查看详情 →</span>
              </button>
            )}
          </>
        )}

        {activeTab === 'episodes' && !item.isMediaOnly && (
          <div className="space-y-4">
            {/* Section 1: Main Episodes */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-zinc-500">
                <span className="inline-flex items-center gap-1.5 font-medium text-zinc-800">
                  <span className="w-1.5 h-3.5 rounded-full bg-indigo-500" />
                  正篇 · 共 {item.totalEp} 集（第{item.startEp}~{item.endEpNo}集），已播 {item.airedEp} 集
                </span>
                {hasAnyEpisodeInfo(item) && <span className="text-emerald-700 font-medium">已录详情</span>}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {Array.from({ length: item.totalEp }, (_, i) => {
                  const epNo = item.startEp + i;
                  const info = getEpisodeInfo(item, epNo);
                  const isWatched = i < item.watchedEp;
                  const isAired = epNo <= item.startEp + item.airedEp - 1;
                  const isEditing = editingTarget?.kind === 'main' && editingTarget.epNo === epNo;
                  const hasContent = Boolean(
                    info && (info.title || info.intro || info.notes.length > 0 || info.links.length > 0)
                  );

                  return (
                    <div
                      key={epNo}
                      onClick={() => setEditingTarget(isEditing ? null : { kind: 'main', epNo })}
                      className={`rounded-lg border p-2 cursor-pointer transition-all ${
                        isEditing
                          ? 'border-zinc-900 bg-zinc-50'
                          : isWatched
                          ? 'border-emerald-200 bg-emerald-50/50'
                          : 'border-zinc-200 bg-white hover:border-zinc-400'
                      } ${!isAired ? 'opacity-50' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-mono-num font-semibold text-zinc-900">第{epNo}集</span>
                        <button
                          type="button"
                          disabled={!isAired}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!isAired) return;
                            const nextWatched = isWatched ? Math.max(0, epNo - item.startEp) : epNo - item.startEp + 1;
                            onSetWatchedEp(item.id, nextWatched);
                          }}
                          className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                            isWatched
                              ? 'bg-emerald-600 text-white'
                              : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 disabled:opacity-40'
                          }`}
                        >
                          {isWatched ? <Check className="w-3 h-3 inline" /> : '未看'}
                        </button>
                      </div>
                      <div className="mt-1 text-[11px] text-zinc-500 truncate">
                        {info?.title || (hasContent ? '已录详情' : '点击编辑')}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Section 2: SP / OVA / OAD / Special Episodes */}
            <div className="pt-3 border-t border-zinc-200/80 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-teal-800">
                  <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                  {item.extraEpisodes.length > 0
                    ? `SP / OVA / 特典 · 共 ${item.extraTotalCount} 集，已播 ${item.extraAiredCount} 集`
                    : 'SP / OVA / 特典（暂无）'}
                </span>
                <button
                  type="button"
                  onClick={() => onEdit(item)}
                  className="text-[11px] text-teal-700 hover:text-teal-900 hover:underline font-medium"
                >
                  {item.extraEpisodes.length > 0 ? '管理特典' : '+ 添加 SP / OVA'}
                </button>
              </div>

              {item.extraEpisodes.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {item.extraEpisodes.flatMap((ex) =>
                    Array.from({ length: ex.count }, (_, subIdx) => {
                      const subLabel = getExtraEpisodeSubLabel(ex, subIdx);
                      const detail = getExtraEpisodeDetail(ex, subIdx);
                      const isWatched = subIdx < ex.watched;
                      const isAired = subIdx < ex.airedCount;
                      const isEditing =
                        editingTarget?.kind === 'extra' &&
                        editingTarget.extraIdx === ex.idx &&
                        editingTarget.subIdx === subIdx;
                      const hasContent = Boolean(
                        detail.title || detail.intro || detail.notes.length > 0 || detail.links.length > 0
                      );
                      const typeBadgeClass =
                        ex.type === 'SP'
                          ? 'text-violet-700'
                          : ex.type === '特别篇'
                          ? 'text-sky-700'
                          : 'text-teal-700';

                      return (
                        <div
                          key={`extra-${ex.idx}-${subIdx}`}
                          onClick={() =>
                            setEditingTarget(
                              isEditing ? null : { kind: 'extra', extraIdx: ex.idx, subIdx }
                            )
                          }
                          className={`rounded-lg border p-2 cursor-pointer transition-all ${
                            isEditing
                              ? 'border-zinc-900 bg-zinc-50'
                              : isWatched
                              ? 'border-teal-200 bg-teal-50/50'
                              : 'border-zinc-200 bg-white hover:border-teal-300'
                          } ${!isAired ? 'opacity-50' : ''}`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className={`text-xs font-mono-num font-semibold truncate ${typeBadgeClass}`}
                              title={`${subLabel}${ex.airDate ? ` · ${ex.airDate}` : ''}`}
                            >
                              {subLabel}
                            </span>
                            <button
                              type="button"
                              disabled={!isAired}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (!isAired) return;
                                const nextWatched = isWatched ? subIdx : subIdx + 1;
                                onSetExtraWatched(item.id, ex.idx, nextWatched);
                              }}
                              className={`text-[10px] px-1.5 py-0.5 rounded font-medium shrink-0 ${
                                isWatched
                                  ? 'bg-teal-600 text-white'
                                  : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 disabled:opacity-40'
                              }`}
                            >
                              {isWatched ? <Check className="w-3 h-3 inline" /> : '未看'}
                            </button>
                          </div>
                          <div className="mt-1 text-[11px] text-zinc-500 truncate">
                            {detail.title || (ex.count > 1 && ex.title) || (hasContent ? '已录详情' : '点击编辑')}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* Unified Episode Detail Editor (Main or Extra) */}
            {(editingMainInfo || (editingExtraObj && editingExtraDetail)) && (
              <div className="border border-zinc-300 rounded-xl p-4 bg-zinc-50/70 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <strong className="text-xs font-semibold text-zinc-900 truncate">
                      {editingMainInfo
                        ? `第 ${editingMainInfo.epNo} 集 详情编辑`
                        : `${editingExtraLabel} (${editingExtraObj?.type}) 详情编辑`}
                    </strong>
                    {editingExtraObj?.airDate && (
                      <span className="text-[10px] font-mono-num text-zinc-500 bg-white border border-zinc-200 px-1.5 py-0.5 rounded shrink-0">
                        {editingExtraObj.airDate}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingTarget(null)}
                    className="text-xs text-zinc-500 hover:text-zinc-900 shrink-0"
                  >
                    收起
                  </button>
                </div>

                <input
                  type="text"
                  value={editingMainInfo ? editingMainInfo.title : editingExtraDetail?.title || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (editingMainInfo) {
                      onUpdateEpisodeInfo(item.id, editingMainInfo.epNo, (prev) => ({ ...prev, title: val }));
                    } else if (editingExtraObj) {
                      onUpdateExtraEpisodeDetail(item.id, editingExtraObj.idx, editingExtraSubIdx, (prev) => ({
                        ...prev,
                        title: val,
                      }));
                    }
                  }}
                  placeholder="本集标题（可选）"
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400"
                />

                <textarea
                  rows={2}
                  value={editingMainInfo ? editingMainInfo.intro : editingExtraDetail?.intro || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (editingMainInfo) {
                      onUpdateEpisodeInfo(item.id, editingMainInfo.epNo, (prev) => ({ ...prev, intro: val }));
                    } else if (editingExtraObj) {
                      onUpdateExtraEpisodeDetail(item.id, editingExtraObj.idx, editingExtraSubIdx, (prev) => ({
                        ...prev,
                        intro: val,
                      }));
                    }
                  }}
                  placeholder="本集简介（可选）"
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-zinc-400 resize-y"
                />

                <LinkListEditor
                  links={editingMainInfo ? editingMainInfo.links : editingExtraDetail?.links || []}
                  title="本集观看地址"
                  onChange={(nextLinks) => {
                    if (editingMainInfo) {
                      onUpdateEpisodeInfo(item.id, editingMainInfo.epNo, (prev) => ({ ...prev, links: nextLinks }));
                    } else if (editingExtraObj) {
                      onUpdateExtraEpisodeDetail(item.id, editingExtraObj.idx, editingExtraSubIdx, (prev) => ({
                        ...prev,
                        links: nextLinks,
                      }));
                    }
                  }}
                />

                <div className="space-y-1.5 pt-1">
                  {(editingMainInfo ? editingMainInfo.notes : editingExtraDetail?.notes || []).map((n, ni) => (
                    <div
                      key={ni}
                      className="flex items-start justify-between gap-2 text-xs bg-white border border-zinc-200 rounded px-2.5 py-1.5"
                    >
                      <span className="text-zinc-700">{n}</span>
                      <button
                        type="button"
                        onClick={() => {
                          if (editingMainInfo) {
                            onUpdateEpisodeInfo(item.id, editingMainInfo.epNo, (prev) => ({
                              ...prev,
                              notes: prev.notes.filter((_, idx) => idx !== ni),
                            }));
                          } else if (editingExtraObj) {
                            onUpdateExtraEpisodeDetail(item.id, editingExtraObj.idx, editingExtraSubIdx, (prev) => ({
                              ...prev,
                              notes: prev.notes.filter((_, idx) => idx !== ni),
                            }));
                          }
                        }}
                        className="text-zinc-400 hover:text-rose-600 shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  <input
                    type="text"
                    value={newNoteText}
                    onChange={(e) => setNewNoteText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newNoteText.trim()) {
                        e.preventDefault();
                        const text = newNoteText.trim();
                        setNewNoteText('');
                        if (editingMainInfo) {
                          onUpdateEpisodeInfo(item.id, editingMainInfo.epNo, (prev) => ({
                            ...prev,
                            notes: [...prev.notes, text],
                          }));
                        } else if (editingExtraObj) {
                          onUpdateExtraEpisodeDetail(item.id, editingExtraObj.idx, editingExtraSubIdx, (prev) => ({
                            ...prev,
                            notes: [...prev.notes, text],
                          }));
                        }
                      }
                    }}
                    placeholder="+ 添加本集备注，按回车提交"
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-dashed border-zinc-300 rounded-md focus:outline-none focus:border-zinc-500"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'info' && (
          <div className="space-y-4">
            {/* Lineage & Timeline */}
            {(item.lineageChain?.length || item.storyTimelineDesc || item.spinoffAnchorNote || item.entryKind !== 'main') && (
              <div className="border border-zinc-200 rounded-xl p-4 space-y-2 text-xs">
                <div className="font-semibold text-zinc-800 inline-flex items-center gap-1.5">
                  <GitBranch className="w-3.5 h-3.5 text-violet-600" />
                  系列时间线与衍生关系
                </div>
                {item.lineageChain && item.lineageChain.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1 text-zinc-600">
                    <span>衍生路径：</span>
                    {item.lineageChain.map((p, idx) => (
                      <React.Fragment key={p.id}>
                        {idx > 0 && <span>→</span>}
                        <button
                          type="button"
                          onClick={() => onSelectAnime(p.id)}
                          className="text-zinc-900 underline decoration-zinc-300 underline-offset-2 font-medium"
                        >
                          {p.title}
                        </button>
                      </React.Fragment>
                    ))}
                    <span>→ 本作</span>
                  </div>
                )}
                {item.entryKind !== 'main' && (
                  <div className="text-zinc-500">
                    关系：{SPINOFF_RELATION_LABELS[item.spinoffRelationType] || '外传支线'}
                  </div>
                )}
                {item.storyTimelineDesc && <div className="text-zinc-600">{item.storyTimelineDesc}</div>}
                {item.spinoffAnchorNote && <div className="text-zinc-500">{item.spinoffAnchorNote}</div>}
              </div>
            )}

            {/* Adaptations (Primary home for source/adaptation data!) */}
            {!item.isMediaOnly && (
              <div className="border border-zinc-200 rounded-xl p-4 space-y-2.5">
                <div className="text-xs font-semibold text-zinc-800 inline-flex items-center gap-1.5">
                  <BookMarked className="w-3.5 h-3.5 text-amber-600" />
                  改编自系列原作
                </div>
                {item.adaptations.length === 0 ? (
                  <p className="text-xs text-zinc-400">暂无关联原作（可在编辑条目中绑定）</p>
                ) : (
                  <div className="space-y-2">
                    {item.adaptations.map((ad, idx) => {
                      const srcObj = sourceMap.get(ad.sourceId);
                      const volEntries = getVolEntries(srcObj).filter((en) => (ad.adaptedVolumes || []).includes(en.idx));
                      return (
                        <div key={idx} className="bg-amber-50/35 border border-amber-200/70 rounded-lg p-3 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="text-xs font-semibold text-zinc-900">
                                {ad.sourceType} · {ad.sourceTitle}
                              </div>
                              {ad.rangeText && (
                                <div className="text-xs font-mono-num text-zinc-600 mt-0.5">
                                  改编区间：{ad.rangeText} {ad.isDiscontinuous ? '（跳卷/非连续）' : ''}
                                </div>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => onJumpSource(ad.sourceId, ad.sourceTitle)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-amber-900 bg-white border border-amber-200 rounded hover:bg-amber-600 hover:text-white shrink-0 transition-colors"
                            >
                              定位原作 <ArrowUpRight className="w-3 h-3" />
                            </button>
                          </div>
                          {ad.note && <div className="text-[11px] text-zinc-500">{ad.note}</div>}
                          {volEntries.length > 0 && (
                            <div className="text-[11px] text-zinc-600 pt-1 border-t border-amber-200/50">
                              涉及卷目：{volEntries.map((en) => `${en.label}${en.name ? `《${en.name}》` : ''}`).join('、')}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Links */}
            <div className="border border-zinc-200 rounded-xl p-4 space-y-2">
              <div className="text-xs font-semibold text-zinc-800 inline-flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5 text-sky-600" />
                观看 / 阅读链接
              </div>
              {item.resolvedLinks.length > 0 ? (
                <ReadLinks
                  links={item.resolvedLinks}
                  fallbackLabel="打开链接"
                  localOpenMode={localOpenMode}
                  openerCfg={openerCfg}
                  onToast={onToast}
                />
              ) : (
                <p className="text-xs text-zinc-400">未添加链接</p>
              )}
            </div>

            {/* Notes */}
            <div className="border border-zinc-200 rounded-xl p-4 space-y-2">
              <div className="text-xs font-semibold text-zinc-800 inline-flex items-center gap-1.5">
                <StickyNote className="w-3.5 h-3.5 text-emerald-600" />
                备注
              </div>
              {item.displayNotes.length > 0 ? (
                <ul className="space-y-1 text-xs text-zinc-600">
                  {item.displayNotes.map((n, idx) => (
                    <li key={idx}>· {n}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-zinc-400">暂无备注</p>
              )}
            </div>

            {/* Quick Actions */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => onAddSubSpinoff(item)}
                className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-700 bg-zinc-50 hover:bg-violet-50 hover:text-violet-800 hover:border-violet-200 border border-zinc-200 rounded-lg transition-colors"
              >
                <GitBranch className="w-3.5 h-3.5 text-violet-600" /> 添加衍生外传
              </button>
              <button
                type="button"
                onClick={() => onAddPart(item.seriesName || item.title)}
                className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-700 bg-zinc-50 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-200 border border-zinc-200 rounded-lg transition-colors"
              >
                <Plus className="w-3.5 h-3.5 text-emerald-600" /> 同系列正传/外传
              </button>
              <button
                type="button"
                onClick={() => onEdit(item)}
                className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg transition-colors"
              >
                <Pencil className="w-3.5 h-3.5 text-sky-300" /> 编辑条目
              </button>
              <button
                type="button"
                onClick={() => onDelete(item)}
                className="flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-600" /> 删除条目
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
