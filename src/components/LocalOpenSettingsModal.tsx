import React from 'react';
import { Download, FolderOpen, X } from 'lucide-react';
import type { OpenerConfig } from '../types';
import {
  buildHelperInstallCmd,
  buildHelperUninstallCmd,
  downloadTextFile,
  openLocalWithAction,
} from '../utils/links';

interface LocalOpenSettingsModalProps {
  open: boolean;
  onClose: () => void;
  localOpenMode: string;
  onChangeMode: (mode: string) => void;
  openerCfg: OpenerConfig;
  onChangeOpenerCfg: (next: OpenerConfig) => void;
  onToast: (msg: string) => void;
}

export const LocalOpenSettingsModal: React.FC<LocalOpenSettingsModalProps> = ({
  open,
  onClose,
  localOpenMode,
  onChangeMode,
  openerCfg,
  onChangeOpenerCfg,
  onToast,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white border border-zinc-200 rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
          <div>
            <h3 className="font-editorial text-lg font-bold text-zinc-900">本地文件打开设置</h3>
            <p className="text-xs text-zinc-500 mt-0.5">
              配置本地电子书 / 漫画 / 文件夹的打开模式与 Windows 外部程序唤起
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 text-xs text-zinc-700">
          {/* Open Mode */}
          <div className="space-y-2">
            <div className="font-semibold text-zinc-900">点击本地链接时的默认行为</div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onChangeMode('app')}
                className={`p-3 rounded-xl border text-left transition-all ${
                  localOpenMode === 'app'
                    ? 'border-zinc-900 bg-zinc-900 text-white'
                    : 'border-zinc-200 bg-zinc-50 hover:border-zinc-400'
                }`}
              >
                <div className="font-semibold">用本地应用 / 协议打开</div>
                <div className={`text-[11px] mt-1 ${localOpenMode === 'app' ? 'text-zinc-300' : 'text-zinc-500'}`}>
                  Tauri 桌面版直接调用系统，浏览器配合本地 Helper 唤起
                </div>
              </button>
              <button
                type="button"
                onClick={() => onChangeMode('copy')}
                className={`p-3 rounded-xl border text-left transition-all ${
                  localOpenMode === 'copy'
                    ? 'border-zinc-900 bg-zinc-900 text-white'
                    : 'border-zinc-200 bg-zinc-50 hover:border-zinc-400'
                }`}
              >
                <div className="font-semibold">仅复制路径到剪贴板</div>
                <div className={`text-[11px] mt-1 ${localOpenMode === 'copy' ? 'text-zinc-300' : 'text-zinc-500'}`}>
                  安全兼容任意浏览器环境，点击即复制本地路径
                </div>
              </button>
            </div>
          </div>

          {/* Opener Rules */}
          <div className="border border-zinc-200 rounded-xl p-4 space-y-3 bg-zinc-50/50">
            <div className="font-semibold text-zinc-900">按文件类型指定打开方式</div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="block text-[11px] text-zinc-500">小说 / PDF / EPUB 打开方式</span>
                <select
                  value={openerCfg.novel}
                  onChange={(e) =>
                    onChangeOpenerCfg({ ...openerCfg, novel: e.target.value as OpenerConfig['novel'] })
                  }
                  className="w-full px-2.5 py-1.5 bg-white border border-zinc-200 rounded-md"
                >
                  <option value="open">系统默认关联程序</option>
                  <option value="openas">每次弹出「打开方式」</option>
                  <option value="custom">自定义阅读器 (.exe)</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="block text-[11px] text-zinc-500">漫画 / 压缩包 (.cbz / .zip / .rar)</span>
                <select
                  value={openerCfg.comic}
                  onChange={(e) =>
                    onChangeOpenerCfg({ ...openerCfg, comic: e.target.value as OpenerConfig['comic'] })
                  }
                  className="w-full px-2.5 py-1.5 bg-white border border-zinc-200 rounded-md"
                >
                  <option value="open">系统默认关联程序</option>
                  <option value="archive">用下方指定的解压程序打开</option>
                  <option value="openas">每次弹出「打开方式」</option>
                  <option value="custom">自定义漫画阅读器 (.exe)</option>
                </select>
              </label>
            </div>

            <label className="block space-y-1">
              <span className="block text-[11px] text-zinc-500">
                解压程序路径（如 Bandizip / 7-Zip / WinRAR，供右键菜单或漫画压缩包使用）
              </span>
              <input
                type="text"
                value={openerCfg.archiveExe}
                onChange={(e) => onChangeOpenerCfg({ ...openerCfg, archiveExe: e.target.value })}
                placeholder="C:\Program Files\Bandizip\Bandizip.exe"
                className="w-full px-2.5 py-1.5 bg-white border border-zinc-200 rounded-md font-mono-num"
              />
            </label>

            {openerCfg.novel === 'custom' && (
              <label className="block space-y-1">
                <span className="block text-[11px] text-zinc-500">小说阅读器路径 (.exe)</span>
                <input
                  type="text"
                  value={openerCfg.novelExe}
                  onChange={(e) => onChangeOpenerCfg({ ...openerCfg, novelExe: e.target.value })}
                  placeholder="C:\Program Files\Calibre2\ebook-viewer.exe"
                  className="w-full px-2.5 py-1.5 bg-white border border-zinc-200 rounded-md font-mono-num"
                />
              </label>
            )}

            {openerCfg.comic === 'custom' && (
              <label className="block space-y-1">
                <span className="block text-[11px] text-zinc-500">漫画阅读器路径 (.exe)</span>
                <input
                  type="text"
                  value={openerCfg.comicExe}
                  onChange={(e) => onChangeOpenerCfg({ ...openerCfg, comicExe: e.target.value })}
                  placeholder="C:\Program Files\Honeyview\Honeyview.exe"
                  className="w-full px-2.5 py-1.5 bg-white border border-zinc-200 rounded-md font-mono-num"
                />
              </label>
            )}
          </div>

          {/* Windows Protocol Helper */}
          <div className="border border-zinc-200 rounded-xl p-4 space-y-2.5">
            <div className="font-semibold text-zinc-900">Windows 浏览器直接打开本地路径脚本</div>
            <p className="text-[11px] text-zinc-500 leading-relaxed">
              如果你在浏览器（Chrome / Edge）中使用本看板并希望点击「本地文件」直接拉起本机程序，可下载下方{' '}
              <code className="font-mono bg-zinc-100 px-1 rounded">.cmd</code> 注册表脚本双击安装（写入当前用户{' '}
              <code className="font-mono bg-zinc-100 px-1 rounded">HKCU</code> 协议{' '}
              <code className="font-mono bg-zinc-100 px-1 rounded">animeshelf:</code>，随时可卸载）。
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  downloadTextFile('安装本地打开支持_fanopen.cmd', buildHelperInstallCmd());
                  onToast('已下载安装脚本，请双击运行后重试点击本地文件');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-zinc-900 text-white rounded-lg hover:bg-zinc-800"
              >
                <Download className="w-3.5 h-3.5" /> 下载安装脚本 (.cmd)
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadTextFile('卸载本地打开支持_fanopen.cmd', buildHelperUninstallCmd());
                  onToast('已下载卸载脚本');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-zinc-200 text-zinc-700 rounded-lg hover:bg-zinc-100"
              >
                下载卸载脚本
              </button>
              <button
                type="button"
                onClick={() => openLocalWithAction('C:\\Windows', 'open', openerCfg, onToast)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-zinc-200 text-zinc-700 rounded-lg hover:bg-zinc-100"
              >
                <FolderOpen className="w-3.5 h-3.5" /> 测试打开 C:\Windows
              </button>
            </div>
          </div>
        </div>

        <div className="px-6 py-3 border-t border-zinc-200 flex justify-end bg-zinc-50/70 rounded-b-2xl">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium bg-zinc-900 text-white rounded-lg hover:bg-zinc-800"
          >
            完成
          </button>
        </div>
      </div>
    </div>
  );
};
