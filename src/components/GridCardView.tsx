import React from 'react';
import { Check, Pencil, Plus, Sparkles, Star } from 'lucide-react';
import type { EnrichedAnime } from '../types';
import { entryKindLabel, mediaFormatLabel } from '../utils/metrics';
import { getSeriesSwatch } from '../utils/series';

interface GridCardViewProps {
  items: EnrichedAnime[];
  selectedId: string;
  onSelect: (id: string) => void;
  onOpenDetail?: (id: string) => void;
  onEdit: (item: EnrichedAnime) => void;
  onPlusMain: (id: string) => void;
  onPlusLit: (id: string, litKey: 'primary' | 'manga') => void;
  verticalShowcase: boolean;
  cardScale: number;
  cardWidth: number;
  cardHeight: number;
}

export const GridCardView: React.FC<GridCardViewProps> = ({
  items,
  selectedId,
  onSelect,
  onOpenDetail,
  onEdit,
  onPlusMain,
  onPlusLit,
  verticalShowcase,
  cardScale,
  cardWidth,
  cardHeight,
}) => {
  const statusStyle = (
    item: EnrichedAnime
  ): { text: string; tone: string; dot: string; bar: string; airedBar: string } => {
    if (item.isMediaOnly) {
      if (item.isLitDone) {
        return {
          text: '已读完',
          tone: 'text-emerald-700 font-medium',
          dot: 'bg-emerald-500',
          bar: 'bg-emerald-600',
          airedBar: 'bg-emerald-200',
        };
      }
      return {
        text: mediaFormatLabel(item.mediaFormat),
        tone: 'text-amber-800',
        dot: 'bg-amber-500',
        bar: 'bg-amber-600',
        airedBar: 'bg-amber-200',
      };
    }
    if (item.status === '已看完') {
      return {
        text: '已看完',
        tone: 'text-indigo-700/80',
        dot: 'bg-indigo-400',
        bar: 'bg-indigo-600',
        airedBar: 'bg-indigo-200',
      };
    }
    if (item.isNotStartedYet) {
      return {
        text: '待开播',
        tone: 'text-zinc-500',
        dot: 'bg-zinc-400',
        bar: 'bg-zinc-600',
        airedBar: 'bg-zinc-300',
      };
    }
    if (item.isReadyToBinge) {
      return {
        text: '可开宰',
        tone: 'text-emerald-700 font-semibold',
        dot: 'bg-emerald-500',
        bar: 'bg-emerald-600',
        airedBar: 'bg-emerald-200',
      };
    }
    if (item.status === '追更中') {
      return {
        text: '追更中',
        tone: 'text-rose-600 font-semibold',
        dot: 'bg-rose-500',
        bar: 'bg-rose-600',
        airedBar: 'bg-rose-200',
      };
    }
    if (item.status === '养肥中') {
      return {
        text: '养肥中',
        tone: 'text-amber-700 font-medium',
        dot: 'bg-amber-500',
        bar: 'bg-amber-600',
        airedBar: 'bg-amber-200',
      };
    }
    return {
      text: '搁置',
      tone: 'text-zinc-400',
      dot: 'bg-zinc-300',
      bar: 'bg-zinc-500',
      airedBar: 'bg-zinc-300',
    };
  };

  const titleFontSize = Math.round(18 + (cardScale - 24) * 0.25);
  const safeWidth = Math.max(180, Math.min(640, cardWidth));
  const safeHeight = Math.max(200, Math.min(640, cardHeight));
  const isCompact = safeHeight < 265;

  return (
    <div
      className="grid gap-4"
      style={{
        gridTemplateColumns: `repeat(auto-fill, minmax(min(${safeWidth}px, 100%), 1fr))`,
      }}
    >
      {items.map((item) => {
        const isSelected = item.id === selectedId;
        const st = statusStyle(item);
        const swatch = getSeriesSwatch(item.seriesName);
        const primaryTrack = item.progressTracks[0];
        const canPlus = primaryTrack && primaryTrack.watched < primaryTrack.total;
        const pct =
          primaryTrack && primaryTrack.total > 0
            ? Math.min(100, Math.round((primaryTrack.watched / primaryTrack.total) * 100))
            : 0;
        const airedPct =
          primaryTrack && primaryTrack.total > 0
            ? Math.min(100, Math.round((primaryTrack.aired / primaryTrack.total) * 100))
            : 0;

        return (
          <article
            key={item.id}
            onClick={() => onSelect(item.id)}
            style={{ height: `${safeHeight}px` }}
            className={`group bg-white rounded-xl border transition-all cursor-pointer flex flex-col justify-between min-w-0 overflow-hidden ${
              isCompact ? 'p-4' : 'p-5'
            } ${
              isSelected
                ? 'border-zinc-900 shadow-sm'
                : 'border-zinc-200/90 hover:border-zinc-400'
            }`}
          >
            {/* Top header: Title + Clean Unboxed Metadata */}
            <div className="shrink-0">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-[15px] font-semibold text-zinc-900 leading-snug line-clamp-1">
                  {item.title}
                </h3>
                {item.isUpdatingToday && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-600 shrink-0 whitespace-nowrap">
                    <Sparkles className="w-3 h-3 text-rose-500" />
                    今日更
                  </span>
                )}
              </div>

              <div className="mt-1 flex items-center flex-wrap gap-1.5 text-[11px] text-zinc-500">
                <span className="inline-flex items-center gap-1">
                  {item.seriesName && (
                    <span className="w-1.5 h-1.5 rounded-[2px] shrink-0" style={{ backgroundColor: swatch }} />
                  )}
                  <span>{item.seriesName || '独立作品'}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    item.entryKind === 'main'
                      ? 'text-indigo-700 font-medium'
                      : item.entryKind === 'spinoff'
                      ? 'text-violet-700 font-medium'
                      : item.entryKind === 'sub_spinoff'
                      ? 'text-amber-700 font-medium'
                      : 'text-sky-700 font-medium'
                  }
                >
                  {entryKindLabel(item.entryKind)}
                </span>
                <span aria-hidden="true">·</span>
                <span className={`inline-flex items-center gap-1 ${st.tone}`}>
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${st.dot}`} />
                  {st.text}
                </span>
                {item.groupYear !== '未指定年份' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{item.groupYear}</span>
                  </>
                )}
              </div>
            </div>

            {/* Centerpiece Editorial Showcase */}
            <div
              className={`border-y border-zinc-100 flex-1 min-h-0 flex flex-col justify-between ${
                isCompact ? 'my-2.5 py-2' : 'my-3.5 py-3'
              }`}
            >
              {verticalShowcase ? (
                <div className="flex-1 min-h-0 flex items-start justify-between gap-4">
                  <div
                    className="writing-vertical-rl font-editorial text-zinc-900 leading-relaxed tracking-wider overflow-hidden max-h-full select-text"
                    style={{ fontSize: `${titleFontSize}px` }}
                  >
                    {item.title}
                  </div>
                  <div className="flex-1 flex flex-col justify-between h-full text-right text-xs text-zinc-500 min-w-0">
                    <div>
                      <div className="font-mono-num text-base font-semibold text-zinc-900">
                        {primaryTrack ? `${primaryTrack.watched}/${primaryTrack.total}` : '0/0'}
                        <span className="text-xs font-normal text-zinc-400 ml-0.5">
                          {primaryTrack?.unit || '集'}
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5">
                        {item.isMediaOnly
                          ? item.litSerialStatus
                          : item.stockEp > 0
                          ? `已囤 ${item.stockEp} 集`
                          : '已追平'}
                      </div>
                    </div>

                    <div className="space-y-1">
                      {item.seriesPartLabel && (
                        <div className="text-[11px] text-zinc-600 truncate">{item.seriesPartLabel}</div>
                      )}
                      <div className="text-[11px] text-zinc-400 truncate">
                        {item.bingeForecastText || item.countdownText}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex-1 min-h-0 flex flex-col justify-between gap-2">
                  <div
                    className="font-editorial font-semibold text-zinc-900 leading-snug line-clamp-2"
                    style={{ fontSize: `${Math.max(16, titleFontSize - 2)}px` }}
                  >
                    {item.seriesPartLabel || item.storyTimelineDesc || item.title}
                  </div>
                  <div className="space-y-1.5 text-xs text-zinc-500">
                    <div className="flex items-center justify-between font-mono-num">
                      <span>
                        进度 {primaryTrack ? `${primaryTrack.watched}/${primaryTrack.total}${primaryTrack.unit || '集'}` : '—'}
                      </span>
                      <span>
                        {item.isMediaOnly
                          ? item.litSerialStatus
                          : item.stockEp > 0
                          ? `囤 ${item.stockEp} 集`
                          : '已追平'}
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-400 truncate">
                      {item.bingeForecastText || item.countdownText}
                    </div>
                  </div>
                </div>
              )}

              {/* Minimal Hairline Progress Indicator */}
              <div className="shrink-0 w-full h-1.5 bg-zinc-100 rounded-full overflow-hidden relative mt-2">
                {!item.isMediaOnly && (
                  <div
                    className={`absolute inset-y-0 left-0 ${st.airedBar} transition-all duration-200`}
                    style={{ width: `${airedPct}%` }}
                  />
                )}
                <div
                  className={`absolute inset-y-0 left-0 ${st.bar} transition-all duration-200`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>

            {/* Bottom Footer */}
            <div className="shrink-0 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-zinc-500 font-mono-num">
                <span>{item.progressTracks.length} 条进度</span>
                {canPlus && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (item.isMediaOnly) onPlusLit(item.id, primaryTrack.litKey || 'primary');
                      else onPlusMain(item.id);
                    }}
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-zinc-100 hover:bg-zinc-900 hover:text-white text-zinc-700 transition-colors"
                    title="进度 +1"
                  >
                    <Plus className="w-3 h-3 text-emerald-600 group-hover:text-emerald-500" />1{primaryTrack.unit || '集'}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onOpenDetail) onOpenDetail(item.id);
                    else onSelect(item.id);
                  }}
                  className={`inline-flex items-center gap-1 font-medium transition-colors ${
                    isSelected ? 'text-rose-600' : 'text-zinc-500 hover:text-zinc-900'
                  }`}
                >
                  {isSelected ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-rose-600" /> 详情中
                    </>
                  ) : (
                    <>+ 详情</>
                  )}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEdit(item);
                  }}
                  className="p-1 text-zinc-400 hover:text-sky-600 rounded transition-colors"
                  title="编辑作品"
                >
                  {isSelected ? (
                    <Pencil className="w-3.5 h-3.5 text-sky-600" />
                  ) : (
                    <Star className="w-3.5 h-3.5 text-amber-400/80 group-hover:text-amber-500" />
                  )}
                </button>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
};
