import React, { useState } from 'react';
import {
  Bell,
  BookMarked,
  Calendar,
  ChevronDown,
  ChevronRight,
  Download,
  FolderOpen,
  FolderSync,
  Laptop,
  LayoutGrid,
  PanelLeftClose,
  RotateCcw,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import type { EntryKindFilter, FilterStatus } from '../types';
import { getTauriInvoke } from '../utils/links';

interface SidebarProps {
  stats: {
    all: number;
    today: number;
    fattening: number;
    watching: number;
    ready: number;
    finished: number;
    paused: number;
    main: number;
    spinoff: number;
    subSpinoff: number;
    movie: number;
    mediaOnly: number;
    seriesCount: number;
    sourceCount: number;
    calendarCount: number;
  };
  currentFilter: FilterStatus;
  onSelectFilter: (f: FilterStatus) => void;
  entryKindFilter: EntryKindFilter;
  onSelectEntryKind: (k: EntryKindFilter) => void;
  seriesOnly: boolean;
  onToggleSeriesOnly: () => void;
  onOpenShelf: () => void;
  onOpenCalendar: () => void;
  onOpenSourceManager: () => void;
  onOpenLocalSettings: () => void;
  onExport: () => void;
  onImportFile: (file: File) => void;
  onUndo: () => void;
  canUndo: boolean;
  onResetDemo: () => void;
  onOpenWipeModal: () => void;
  onRefreshSync: () => void;
  onCollapseSidebar?: () => void;
  onToast: (msg: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  stats,
  currentFilter,
  onSelectFilter,
  entryKindFilter,
  onSelectEntryKind,
  seriesOnly,
  onToggleSeriesOnly,
  onOpenShelf,
  onOpenCalendar,
  onOpenSourceManager,
  onOpenLocalSettings,
  onExport,
  onImportFile,
  onUndo,
  canUndo,
  onResetDemo,
  onOpenWipeModal,
  onRefreshSync,
  onCollapseSidebar,
  onToast,
}) => {
  const invoke = getTauriInvoke();
  const [collapsedSections, setCollapsedSections] = useState<{
    status: boolean;
    kind: boolean;
    tools: boolean;
  }>({ status: false, kind: false, tools: false });

  const toggleSection = (key: 'status' | 'kind' | 'tools') => {
    setCollapsedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleOpenStorageDir = async () => {
    if (!invoke) {
      onToast('当前处于浏览器环境，数据自动保存在浏览器本地存储与 IndexedDB 中');
      return;
    }
    try {
      await invoke('cmd_open_storage_dir');
    } catch (err) {
      onToast(`打开存储目录失败：${String(err)}`);
    }
  };

  const handleChangeStorageDir = async () => {
    const win = window as unknown as {
      __TAURI__?: { dialog?: { open?: (opts: Record<string, unknown>) => Promise<string | null> } };
    };
    if (!invoke || !win.__TAURI__?.dialog?.open) {
      onToast('当前处于浏览器环境，可使用「导出备份」将 JSON 保存到任意文件夹');
      return;
    }
    try {
      const curDir = (await invoke('cmd_get_storage_dir')) as string;
      const picked = await win.__TAURI__.dialog.open({
        directory: true,
        multiple: false,
        defaultPath: curDir,
        title: '选择新的数据存储目录',
      });
      if (!picked) return;
      const newDir = (await invoke('cmd_change_storage_dir', { newDir: picked })) as string;
      onToast(`存储目录已更改至：${newDir}`);
    } catch (err) {
      onToast(`更改存储目录失败：${String(err)}`);
    }
  };

  const statusRows = [
    { key: '养肥中', label: '养肥中', count: stats.fattening, dot: 'bg-amber-500' },
    { key: '追更中', label: '追更中', count: stats.watching, dot: 'bg-rose-500' },
    { key: '可开宰', label: '可开宰', count: stats.ready, dot: 'bg-emerald-500' },
    { key: '已看完', label: '已看完', count: stats.finished, dot: 'bg-indigo-500' },
    { key: '搁置', label: '搁置中', count: stats.paused, dot: 'bg-zinc-400' },
  ] as const;

  return (
    <aside className="w-[252px] shrink-0 bg-[#fbfbfa] border-r border-zinc-200/90 flex flex-col h-full select-none">
      {/* Brand Lockup */}
      <div className="px-5 pt-5 pb-4 flex items-center justify-between border-b border-zinc-200/70">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-2.5 h-2.5 rounded-sm bg-gradient-to-br from-rose-500 to-amber-500 shrink-0" />
          <span className="font-editorial text-lg font-bold tracking-tight text-zinc-900 whitespace-nowrap truncate">
            追番养肥看板
          </span>
        </div>
        {onCollapseSidebar && (
          <button
            type="button"
            onClick={onCollapseSidebar}
            className="p-1.5 rounded-md text-zinc-400 hover:text-zinc-800 hover:bg-zinc-100 transition-colors"
            title="收起左侧分类栏"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-5">
        {/* Primary Navigation */}
        <nav className="space-y-1">
          <div
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] font-medium transition-colors ${
              currentFilter === 'all' && entryKindFilter === 'all' && !seriesOnly
                ? 'bg-zinc-200/70 text-zinc-900'
                : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                onSelectFilter('all');
                onSelectEntryKind('all');
              }}
              className="flex items-center gap-2.5 flex-1 text-left"
            >
              <LayoutGrid className="w-4 h-4 text-indigo-600 shrink-0" />
              <span className="whitespace-nowrap">全部作品</span>
            </button>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-mono-num text-zinc-500">{stats.all}</span>
              <button
                type="button"
                onClick={onRefreshSync}
                title="刷新当前时间与排期计算"
                className="p-0.5 text-zinc-400 hover:text-indigo-600 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSelectFilter(currentFilter === 'today' ? 'all' : 'today')}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] font-medium transition-colors ${
              currentFilter === 'today'
                ? 'bg-rose-50/90 text-rose-950'
                : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
            }`}
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <Bell className={`w-4 h-4 shrink-0 ${stats.today > 0 ? 'text-rose-600' : 'text-rose-400'}`} />
              <span>今日更新</span>
            </span>
            <span className={`text-xs font-mono-num ${stats.today > 0 ? 'text-rose-600 font-semibold' : 'text-zinc-400'}`}>
              {stats.today}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenShelf}
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 transition-colors"
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <BookMarked className="w-4 h-4 text-amber-600 shrink-0" />
              <span>系列原作书架</span>
            </span>
            <span className="text-xs font-mono-num text-zinc-400">{stats.sourceCount}</span>
          </button>

          <button
            type="button"
            onClick={onOpenCalendar}
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 transition-colors"
          >
            <span className="flex items-center gap-2.5 whitespace-nowrap">
              <Calendar className="w-4 h-4 text-teal-600 shrink-0" />
              <span>追番日历</span>
            </span>
            <span className="text-xs font-mono-num text-zinc-400">{stats.calendarCount}</span>
          </button>
        </nav>

        {/* Status Filter */}
        <div className="border-t border-zinc-200/80 pt-3.5">
          <button
            type="button"
            onClick={() => toggleSection('status')}
            className="w-full flex items-center justify-between px-2 mb-2 text-[11px] font-medium text-zinc-500 hover:text-zinc-900 transition-colors"
          >
            <span>观看与养肥状态</span>
            {collapsedSections.status ? (
              <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
            )}
          </button>
          {!collapsedSections.status && (
            <>
              <div className="flex items-center gap-1 mb-2.5 px-1">
                {(
                  [
                    { key: 'all', label: '全部' },
                    { key: '养肥中', label: '养肥中' },
                    { key: '追更中', label: '追更中' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => onSelectFilter(tab.key)}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                      currentFilter === tab.key
                        ? 'bg-zinc-900 text-white'
                        : 'text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-x-2 gap-y-1 px-1">
                {statusRows.map((row) => (
                  <button
                    key={row.key}
                    type="button"
                    onClick={() => onSelectFilter(currentFilter === row.key ? 'all' : row.key)}
                    className={`flex items-center justify-between px-2 py-1.5 rounded-md text-xs transition-colors ${
                      currentFilter === row.key
                        ? 'bg-zinc-900/5 text-zinc-900 font-semibold'
                        : 'text-zinc-600 hover:bg-zinc-100'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${row.dot}`} />
                      <span className="truncate">{row.label}</span>
                    </span>
                    <span className="font-mono-num text-[11px] text-zinc-400">{row.count}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Kind Filter */}
        <div className="border-t border-zinc-200/80 pt-3.5">
          <button
            type="button"
            onClick={() => toggleSection('kind')}
            className="w-full flex items-center justify-between px-2 mb-2 text-[11px] font-medium text-zinc-500 hover:text-zinc-900 transition-colors"
          >
            <span>作品定位与载体</span>
            {collapsedSections.kind ? (
              <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
            )}
          </button>
          {!collapsedSections.kind && (
            <div className="grid grid-cols-2 gap-x-2 gap-y-1 px-1">
              {(
                [
                  { key: 'main', label: '正传', count: stats.main },
                  { key: 'spinoff', label: '一级外传', count: stats.spinoff },
                  { key: 'sub_spinoff', label: '外传的外传', count: stats.subSpinoff },
                  { key: 'movie', label: '剧场版', count: stats.movie },
                  { key: 'media_only', label: '未动画化', count: stats.mediaOnly },
                ] as const
              ).map((row) => (
                <button
                  key={row.key}
                  type="button"
                  onClick={() => onSelectEntryKind(entryKindFilter === row.key ? 'all' : row.key)}
                  className={`flex items-center justify-between px-2 py-1.5 rounded-md text-xs transition-colors ${
                    entryKindFilter === row.key
                      ? 'bg-zinc-900 text-white font-medium'
                      : 'text-zinc-600 hover:bg-zinc-100'
                  }`}
                >
                  <span className="truncate">{row.label}</span>
                  <span
                    className={`font-mono-num text-[11px] ${
                      entryKindFilter === row.key ? 'text-zinc-300' : 'text-zinc-400'
                    }`}
                  >
                    {row.count}
                  </span>
                </button>
              ))}
              <button
                type="button"
                onClick={onToggleSeriesOnly}
                className={`flex items-center justify-between px-2 py-1.5 rounded-md text-xs transition-colors ${
                  seriesOnly ? 'bg-zinc-900 text-white font-medium' : 'text-zinc-600 hover:bg-zinc-100'
                }`}
              >
                <span className="truncate">多部同系列</span>
                <span className={`font-mono-num text-[11px] ${seriesOnly ? 'text-zinc-300' : 'text-zinc-400'}`}>
                  {stats.seriesCount}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Bottom Utility Tools with subtle colored icons */}
        <div className="border-t border-zinc-200/80 pt-3.5">
          <button
            type="button"
            onClick={() => toggleSection('tools')}
            className="w-full flex items-center justify-between px-2 mb-2 text-[11px] font-medium text-zinc-500 hover:text-zinc-900 transition-colors"
          >
            <span>书库与系统工具</span>
            {collapsedSections.tools ? (
              <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
            )}
          </button>
          {!collapsedSections.tools && (
          <div>
          <div className="grid grid-cols-2 gap-1 px-1">
            <button
              type="button"
              onClick={onOpenSourceManager}
              className="flex items-center gap-1.5 px-2 py-1.5 rounded-md text-xs text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 text-left"
            >
              <BookMarked className="w-3.5 h-3.5 shrink-0 text-amber-600" />
              <span className="truncate">管理原作</span>
            </button>
            <button
              type="button"
              onClick={onOpenLocalSettings}
              className="flex items-center gap-1.5 px-2 py-1.5 rounded-md text-xs text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 text-left"
            >
              <Laptop className="w-3.5 h-3.5 shrink-0 text-sky-600" />
              <span className="truncate">本地设置</span>
            </button>
            <button
              type="button"
              onClick={onExport}
              className="flex items-center gap-1.5 px-2 py-1.5 rounded-md text-xs text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 text-left"
            >
              <Download className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
              <span className="truncate">导出备份</span>
            </button>
            <label className="flex items-center gap-1.5 px-2 py-1.5 rounded-md text-xs text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 cursor-pointer">
              <Upload className="w-3.5 h-3.5 shrink-0 text-indigo-600" />
              <span className="truncate">导入备份</span>
              <input
                type="file"
                accept=".json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportFile(file);
                  e.target.value = '';
                }}
              />
            </label>
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              className="flex items-center gap-1.5 px-2 py-1.5 rounded-md text-xs text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-40 text-left"
              title="Ctrl+Z 撤销"
            >
              <Undo2 className="w-3.5 h-3.5 shrink-0 text-violet-600" />
              <span className="truncate">撤销操作</span>
            </button>
            <button
              type="button"
              onClick={onResetDemo}
              className="flex items-center gap-1.5 px-2 py-1.5 rounded-md text-xs text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 text-left"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0 text-orange-500" />
              <span className="truncate">恢复示例</span>
            </button>
            <button
              type="button"
              onClick={handleOpenStorageDir}
              className="flex items-center gap-1.5 px-2 py-1.5 rounded-md text-xs text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 text-left"
            >
              <FolderOpen className="w-3.5 h-3.5 shrink-0 text-teal-600" />
              <span className="truncate">存储目录</span>
            </button>
            <button
              type="button"
              onClick={handleChangeStorageDir}
              className="flex items-center gap-1.5 px-2 py-1.5 rounded-md text-xs text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 text-left"
            >
              <FolderSync className="w-3.5 h-3.5 shrink-0 text-blue-600" />
              <span className="truncate">更改目录</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenWipeModal}
            className="mt-3 w-full flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-md text-xs text-rose-700/80 hover:text-rose-700 hover:bg-rose-50 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5 text-rose-500" />
            <span>一键清空所有数据</span>
          </button>
          </div>
          )}
        </div>
      </div>
    </aside>
  );
};
