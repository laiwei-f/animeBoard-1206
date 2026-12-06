import React, { useMemo, useState } from 'react';
import { Bell, BellOff, Calendar as CalendarIcon, ChevronLeft, ChevronRight, Download, Plus, Trash2, X } from 'lucide-react';
import type { AnimeItem, CalendarEvent, SeriesSource } from '../types';
import { addDays, formatDate, formatHM, icsEscape, toIcsDate } from '../utils/date';
import { downloadTextFile } from '../utils/links';
import { buildCalendarEventsForRange, computeAnimeMetrics, isMediaOnlyFormat } from '../utils/metrics';

interface CalendarModalProps {
  open: boolean;
  onClose: () => void;
  animeList: AnimeItem[];
  seriesSources: SeriesSource[];
  calendarEvents: CalendarEvent[];
  onSaveEvent: (ev: CalendarEvent) => void;
  onDeleteEvent: (evId: string) => void;
  onJumpAnime: (animeId: string) => void;
  notifEnabled: boolean;
  onToggleNotif: () => void;
  onToast: (msg: string) => void;
}

const EVENT_KINDS = ['首播', '特别篇', '续作消息', '剧场版上映', '发售日', '提醒', '其他'];

export const CalendarModal: React.FC<CalendarModalProps> = ({
  open,
  onClose,
  animeList,
  seriesSources,
  calendarEvents,
  onSaveEvent,
  onDeleteEvent,
  onJumpAnime,
  notifEnabled,
  onToggleNotif,
  onToast,
}) => {
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth()); // 0..11
  const [selectedDate, setSelectedDate] = useState(formatDate(now));
  const [editingEv, setEditingEv] = useState<CalendarEvent | null>(null);

  const sourceMap = useMemo(() => new Map(seriesSources.map((s) => [s.id, s])), [seriesSources]);

  const { cells, eventMap } = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startOffset = (firstOfMonth.getDay() + 6) % 7; // Monday = 0
    const gridStart = addDays(firstOfMonth, -startOffset);
    const gridEnd = addDays(gridStart, 42);
    const startStr = formatDate(gridStart);
    const endStr = formatDate(gridEnd);
    const map = buildCalendarEventsForRange(animeList, calendarEvents, sourceMap, startStr, endStr);
    const list: Array<{ dateStr: string; dayNum: number; inMonth: boolean }> = [];
    for (let i = 0; i < 42; i++) {
      const d = addDays(gridStart, i);
      list.push({
        dateStr: formatDate(d),
        dayNum: d.getDate(),
        inMonth: d.getMonth() === viewMonth,
      });
    }
    return { cells: list, eventMap: map };
  }, [animeList, calendarEvents, sourceMap, viewYear, viewMonth]);

  if (!open) return null;

  const todayStr = formatDate(new Date());
  const dayEvents = eventMap.get(selectedDate) || [];

  const shiftMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const handleExportIcs = () => {
    const lines: string[] = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//AnimeTrackerPro//CN',
      'CALSCALE:GREGORIAN',
      'X-WR-CALNAME:追番养肥看板排期',
    ];
    const startWindow = formatDate(addDays(new Date(), -7));
    const endWindow = formatDate(addDays(new Date(), 60));

    animeList.forEach((item) => {
      if (isMediaOnlyFormat(item.mediaFormat)) return;
      const m = computeAnimeMetrics(item, sourceMap);
      (m.epSchedule || []).forEach((s) => {
        const dStr = formatDate(s.dateTime);
        if (dStr < startWindow || dStr > endWindow) return;
        const hm = formatHM(s.dateTime);
        const startDt = toIcsDate(dStr, hm);
        const endDt = toIcsDate(dStr, hm, 30);
        lines.push('BEGIN:VEVENT');
        lines.push(`UID:${item.id}-ep${s.epNo}@animetracker`);
        lines.push(`DTSTART:${startDt}`);
        lines.push(`DTEND:${endDt}`);
        lines.push(`SUMMARY:${icsEscape(`${item.title} 第${s.epNo}集`)}`);
        lines.push(`DESCRIPTION:${icsEscape(`${item.seriesName || '追番'} · 状态：${item.status}`)}`);
        lines.push('END:VEVENT');
      });
    });

    calendarEvents.forEach((ev) => {
      if (!ev.date) return;
      const startDt = toIcsDate(ev.date, ev.time || '12:00');
      const endDt = toIcsDate(ev.date, ev.time || '12:00', 30);
      lines.push('BEGIN:VEVENT');
      lines.push(`UID:${ev.id}@animetracker`);
      lines.push(`DTSTART:${startDt}`);
      lines.push(`DTEND:${endDt}`);
      lines.push(`SUMMARY:${icsEscape(`[${ev.kind}] ${ev.title}`)}`);
      if (ev.note) lines.push(`DESCRIPTION:${icsEscape(ev.note)}`);
      lines.push('END:VEVENT');
    });

    lines.push('END:VCALENDAR');
    downloadTextFile(`追番日历_${todayStr}.ics`, lines.join('\r\n'));
    onToast('已导出 .ics 日历文件（含近60天更新排期与手动事件）');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-zinc-200 rounded-2xl w-full max-w-6xl h-[88vh] flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <CalendarIcon className="w-5 h-5 text-zinc-900" />
            <div>
              <h3 className="font-editorial text-lg font-bold text-zinc-900">追番日历与提醒排期</h3>
              <p className="text-xs text-zinc-500">自动汇集动画放送排期、特典档期与手动提醒事件</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onToggleNotif}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border ${
                notifEnabled
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50'
              }`}
            >
              {notifEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
              {notifEnabled ? '开播桌面提醒已开启' : '开启桌面提醒'}
            </button>

            <button
              type="button"
              onClick={handleExportIcs}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-zinc-200 text-zinc-700 rounded-lg hover:bg-zinc-50"
            >
              <Download className="w-3.5 h-3.5" /> 导出 .ics 日历
            </button>

            <button
              type="button"
              onClick={() =>
                setEditingEv({
                  id: '',
                  date: selectedDate,
                  time: '20:00',
                  title: '',
                  note: '',
                  kind: '提醒',
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-zinc-900 text-white rounded-lg hover:bg-zinc-800"
            >
              <Plus className="w-3.5 h-3.5" /> 新增日程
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

        {/* Body: Calendar Grid + Day Detail Panel */}
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
          {/* Left: Month Calendar */}
          <div className="flex-1 flex flex-col overflow-hidden p-4 sm:p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  className="p-1.5 border border-zinc-200 rounded-lg hover:bg-zinc-50"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-editorial text-base font-bold text-zinc-900 min-w-[110px] text-center font-mono-num">
                  {viewYear} 年 {viewMonth + 1} 月
                </span>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  className="p-1.5 border border-zinc-200 rounded-lg hover:bg-zinc-50"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  const d = new Date();
                  setViewYear(d.getFullYear());
                  setViewMonth(d.getMonth());
                  setSelectedDate(formatDate(d));
                }}
                className="px-2.5 py-1 text-xs border border-zinc-200 rounded-md hover:bg-zinc-50 text-zinc-700"
              >
                回到今天
              </button>
            </div>

            <div className="grid grid-cols-7 text-center text-[11px] font-medium text-zinc-400 pb-1.5">
              {['周一', '周二', '周三', '周四', '周五', '周六', '周日'].map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>

            <div className="flex-1 grid grid-cols-7 grid-rows-6 gap-1 overflow-hidden">
              {cells.map((cell) => {
                const evs = eventMap.get(cell.dateStr) || [];
                const isToday = cell.dateStr === todayStr;
                const isSelected = cell.dateStr === selectedDate;
                return (
                  <div
                    key={cell.dateStr}
                    onClick={() => setSelectedDate(cell.dateStr)}
                    className={`border rounded-lg p-1.5 flex flex-col cursor-pointer transition-all overflow-hidden ${
                      isSelected
                        ? 'border-zinc-900 bg-zinc-50'
                        : isToday
                        ? 'border-red-300 bg-red-50/40'
                        : 'border-zinc-200/80 hover:border-zinc-400 bg-white'
                    } ${!cell.inMonth ? 'opacity-45' : ''}`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono-num mb-0.5">
                      <span className={isToday ? 'text-red-600 font-bold' : 'text-zinc-700'}>{cell.dayNum}</span>
                      {evs.length > 0 && <span className="text-[10px] text-zinc-400">{evs.length}</span>}
                    </div>
                    <div className="space-y-0.5 overflow-hidden">
                      {evs.slice(0, 3).map((ev, idx) => (
                        <div
                          key={idx}
                          className={`text-[10px] truncate px-1 rounded ${
                            ev.type === 'manual'
                              ? 'bg-amber-50 text-amber-900 border border-amber-200/70'
                              : 'bg-zinc-100 text-zinc-700'
                          }`}
                        >
                          {ev.time ? `${ev.time} ` : ''}
                          {ev.title}
                        </div>
                      ))}
                      {evs.length > 3 && (
                        <div className="text-[10px] text-zinc-400 px-1">+{evs.length - 3} 项</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Day Detail Panel */}
          <div className="w-full lg:w-[320px] shrink-0 border-t lg:border-t-0 lg:border-l border-zinc-200 bg-[#fbfbfa] p-5 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-200">
              <div>
                <div className="font-mono-num text-sm font-bold text-zinc-900">{selectedDate}</div>
                <div className="text-xs text-zinc-500">当日共 {dayEvents.length} 项排期与事件</div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setEditingEv({
                    id: '',
                    date: selectedDate,
                    time: '20:00',
                    title: '',
                    note: '',
                    kind: '提醒',
                  })
                }
                className="px-2.5 py-1 text-xs bg-zinc-900 text-white rounded-md hover:bg-zinc-800"
              >
                + 记一笔
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-3 space-y-2.5">
              {dayEvents.length === 0 ? (
                <p className="text-xs text-zinc-400 text-center py-8">当日暂无排期与提醒事件</p>
              ) : (
                dayEvents.map((ev, idx) => (
                  <div
                    key={idx}
                    className="bg-white border border-zinc-200 rounded-xl p-3 space-y-1.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-semibold text-zinc-900">{ev.title}</div>
                      <span className="text-[11px] font-mono-num text-zinc-500 shrink-0">
                        {ev.time || '全天'}
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-500">
                      {ev.kind}
                      {ev.label ? ` · ${ev.label}` : ''}
                    </div>
                    <div className="pt-1 flex items-center justify-end gap-2">
                      {ev.type === 'auto' && ev.animeId && (
                        <button
                          type="button"
                          onClick={() => {
                            onJumpAnime(ev.animeId!);
                            onClose();
                          }}
                          className="text-[11px] text-zinc-700 underline underline-offset-2 hover:text-zinc-950"
                        >
                          在看板中查看 →
                        </button>
                      )}
                      {ev.type === 'manual' && ev.eventId && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              const found = calendarEvents.find((x) => x.id === ev.eventId);
                              if (found) setEditingEv({ ...found });
                            }}
                            className="text-[11px] text-zinc-700 hover:text-zinc-950"
                          >
                            编辑
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteEvent(ev.eventId!)}
                            className="text-[11px] text-red-600 hover:text-red-800"
                          >
                            删除
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Manual Event Sub-Modal */}
        {editingEv && (
          <div
            className="fixed inset-0 z-[60] bg-black/45 flex items-center justify-center p-4"
            onClick={() => setEditingEv(null)}
          >
            <form
              onClick={(e) => e.stopPropagation()}
              onSubmit={(e) => {
                e.preventDefault();
                if (!editingEv.title.trim() || !editingEv.date) {
                  onToast('请填写事件标题与日期');
                  return;
                }
                onSaveEvent({
                  ...editingEv,
                  id: editingEv.id || `cev-${Date.now()}`,
                  title: editingEv.title.trim(),
                  note: editingEv.note.trim(),
                });
                setSelectedDate(editingEv.date);
                setEditingEv(null);
              }}
              className="bg-white border border-zinc-200 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-zinc-200 flex items-center justify-between">
                <h4 className="font-semibold text-sm text-zinc-900">
                  {editingEv.id ? '编辑日历日程' : '新增日历日程'}
                </h4>
                <button
                  type="button"
                  onClick={() => setEditingEv(null)}
                  className="p-1 text-zinc-400 hover:text-zinc-900"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="text-zinc-500">日期</span>
                    <input
                      type="date"
                      required
                      value={editingEv.date}
                      onChange={(e) => setEditingEv({ ...editingEv, date: e.target.value })}
                      className="w-full px-2.5 py-1.5 border border-zinc-200 rounded-md font-mono-num"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-zinc-500">时间（可选）</span>
                    <input
                      type="time"
                      value={editingEv.time}
                      onChange={(e) => setEditingEv({ ...editingEv, time: e.target.value })}
                      className="w-full px-2.5 py-1.5 border border-zinc-200 rounded-md font-mono-num"
                    />
                  </label>
                </div>
                <label className="block space-y-1">
                  <span className="text-zinc-500">类型</span>
                  <select
                    value={editingEv.kind}
                    onChange={(e) => setEditingEv({ ...editingEv, kind: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-zinc-200 rounded-md"
                  >
                    {EVENT_KINDS.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-zinc-500">事件标题</span>
                  <input
                    type="text"
                    required
                    value={editingEv.title}
                    onChange={(e) => setEditingEv({ ...editingEv, title: e.target.value })}
                    placeholder="如：新约 第10卷 发售 / 某某动画定档发布会"
                    className="w-full px-2.5 py-1.5 border border-zinc-200 rounded-md"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-zinc-500">备注</span>
                  <textarea
                    rows={2}
                    value={editingEv.note}
                    onChange={(e) => setEditingEv({ ...editingEv, note: e.target.value })}
                    placeholder="补充说明…"
                    className="w-full px-2.5 py-1.5 border border-zinc-200 rounded-md resize-y"
                  />
                </label>
              </div>
              <div className="px-5 py-3 border-t border-zinc-200 bg-zinc-50 flex items-center justify-between">
                {editingEv.id ? (
                  <button
                    type="button"
                    onClick={() => {
                      onDeleteEvent(editingEv.id);
                      setEditingEv(null);
                    }}
                    className="inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-800"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> 删除
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingEv(null)}
                    className="px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg text-zinc-700"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 text-xs bg-zinc-900 text-white rounded-lg hover:bg-zinc-800"
                  >
                    保存
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
