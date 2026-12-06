import type { SeriesSource, SourceType, VolKind, VolumeItem } from '../types';
import { normalizeLinkList } from './links';

export const VOL_KINDS: VolKind[] = ['正卷', '前传', '后传', '外传', 'SP'];

export const SOURCE_TYPES: Array<{ value: SourceType; label: string; unit: string }> = [
  { value: '轻小说', label: '轻小说', unit: '卷' },
  { value: '小说', label: '小说', unit: '卷' },
  { value: '漫画', label: '漫画', unit: '话' },
  { value: '游戏', label: '游戏', unit: '章' },
  { value: '真人影视剧', label: '真人影视剧', unit: '集' },
];

export const SOURCE_UNITS = ['卷', '话', '章', '部', '作', '集', '季'];

export const SERIES_SWATCHES = [
  '#18181b',
  '#b91c1c',
  '#0f766e',
  '#1d4ed8',
  '#a16207',
  '#4338ca',
  '#047857',
  '#9f1239',
  '#374151',
  '#6d28d9',
];

export function getSeriesSwatch(name?: string): string {
  const n = (name || '').trim();
  if (!n) return '#71717a';
  let hash = 0;
  for (const ch of n) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return SERIES_SWATCHES[hash % SERIES_SWATCHES.length];
}

export function parseSeriesLevels(seriesName?: string): {
  full: string;
  parent: string;
  child: string;
  hasChild: boolean;
} {
  const full = (seriesName || '').trim() || '未指定系列';
  const slashIdx = full.indexOf('/');
  if (slashIdx <= 0 || slashIdx === full.length - 1) {
    return { full, parent: full, child: '', hasChild: false };
  }
  return {
    full,
    parent: full.slice(0, slashIdx).trim(),
    child: full.slice(slashIdx + 1).trim(),
    hasChild: true,
  };
}

export function isNovelType(t?: string): boolean {
  return t === '轻小说' || t === '小说';
}

export function srcTypeInfo(t?: string) {
  return SOURCE_TYPES.find((x) => x.value === t) || SOURCE_TYPES[2];
}

export function sourceProgressVerb(t?: string): string {
  if (t === '游戏') return '已玩';
  if (t === '真人影视剧') return '已看';
  return '已读';
}

export function normalizeVolumes(vols?: Array<VolumeItem | string> | null): VolumeItem[] {
  if (!Array.isArray(vols)) return [];
  return vols.map((v) =>
    typeof v === 'string'
      ? { kind: '正卷', name: v.trim(), intro: '', date: '', links: [], read: false, notes: [] }
      : {
          kind: VOL_KINDS.includes(v?.kind as VolKind) ? (v.kind as VolKind) : '正卷',
          name: String(v?.name || '').trim(),
          intro: String(v?.intro || '').trim(),
          date: String(v?.date || '').trim(),
          links: normalizeLinkList(v),
          read: Boolean(v?.read),
          notes: Array.isArray(v?.notes) ? v.notes.map((n) => String(n || '').trim()).filter(Boolean) : [],
        }
  );
}

export function volumeLabel(kind: VolKind | string, no: number, unit = '卷'): string {
  if (kind === '正卷') return `第${no}${unit || '卷'}`;
  if (kind === 'SP') return `SP ${no}`;
  return `${kind} ${no}`;
}

export function readKindCount(src: SeriesSource | null | undefined, kind: VolKind): number {
  const vols = normalizeVolumes(src?.volumes);
  if (vols.length > 0) return vols.filter((v) => v.kind === kind && v.read).length;
  if (src?.watchedByKind && typeof src.watchedByKind === 'object' && kind in src.watchedByKind) {
    return Math.max(0, Number(src.watchedByKind[kind]) || 0);
  }
  return kind === '正卷' ? Math.max(0, Number(src?.watched) || 0) : 0;
}

export function readKindTotal(src: SeriesSource | null | undefined, kind: VolKind): number {
  const vols = normalizeVolumes(src?.volumes);
  const cnt = vols.filter((v) => v.kind === kind).length;
  if (kind === '正卷') return Math.max(cnt, Math.max(0, Number(src?.total) || 0));
  return cnt;
}

export function srcTotalWatched(src: SeriesSource | null | undefined): number {
  const vols = normalizeVolumes(src?.volumes);
  if (vols.length > 0) {
    return VOL_KINDS.reduce((s, k) => s + Math.min(readKindTotal(src, k), readKindCount(src, k)), 0);
  }
  return Math.max(0, Number(src?.watched) || 0);
}

export function srcTotalCount(src: SeriesSource | null | undefined): number {
  const vols = normalizeVolumes(src?.volumes);
  if (vols.length === 0) return Math.max(0, Number(src?.total) || 0);
  return VOL_KINDS.reduce((s, k) => s + vols.filter((v) => v.kind === k).length, 0);
}

export function syncLegacyWatchedFields(src: SeriesSource): SeriesSource {
  const byKind: Record<string, number> = {};
  VOL_KINDS.forEach((k) => {
    byKind[k] = readKindCount(src, k);
  });
  return { ...src, watchedByKind: byKind, watched: byKind['正卷'] || 0 };
}

export function bumpSourceKindWatched(src: SeriesSource, kind: VolKind): SeriesSource {
  const vols = normalizeVolumes(src.volumes);
  if (vols.length > 0) {
    let bumped = false;
    const nextVols = vols.map((v) => {
      if (!bumped && v.kind === kind && !v.read) {
        bumped = true;
        return { ...v, read: true };
      }
      return v;
    });
    return syncLegacyWatchedFields({ ...src, volumes: nextVols });
  }
  const byKind: Record<string, number> = src.watchedByKind
    ? { ...src.watchedByKind }
    : { 正卷: Math.max(0, Number(src.watched) || 0) };
  const total = readKindTotal(src, kind);
  const cur = Math.max(0, Number(byKind[kind]) || 0);
  byKind[kind] = total > 0 ? Math.min(total, cur + 1) : cur + 1;
  return { ...src, watchedByKind: byKind, watched: Math.max(0, Number(byKind['正卷']) || 0) };
}

export function toggleSourceVolumeRead(src: SeriesSource, kind: VolKind, volNo: number): SeriesSource {
  const vols = normalizeVolumes(src.volumes);
  let seq = 0;
  const nextVols = vols.map((v) => {
    if (v.kind === kind) {
      seq += 1;
      if (seq === volNo) return { ...v, read: !v.read };
    }
    return v;
  });
  return syncLegacyWatchedFields({ ...src, volumes: nextVols });
}

export function addSourceVolumeNote(src: SeriesSource, kind: VolKind, volNo: number, noteText: string): SeriesSource {
  const text = noteText.trim();
  if (!text) return src;
  const vols = normalizeVolumes(src.volumes);
  let seq = 0;
  const nextVols = vols.map((v) => {
    if (v.kind === kind) {
      seq += 1;
      if (seq === volNo) return { ...v, notes: [...v.notes, text] };
    }
    return v;
  });
  return { ...src, volumes: nextVols };
}

export function deleteSourceVolumeNote(src: SeriesSource, kind: VolKind, volNo: number, noteIdx: number): SeriesSource {
  const vols = normalizeVolumes(src.volumes);
  let seq = 0;
  const nextVols = vols.map((v) => {
    if (v.kind === kind) {
      seq += 1;
      if (seq === volNo) {
        const nextNotes = v.notes.filter((_, idx) => idx !== noteIdx);
        return { ...v, notes: nextNotes };
      }
    }
    return v;
  });
  return { ...src, volumes: nextVols };
}

export function volumeSummaryText(vols?: Array<VolumeItem | string> | null): string {
  const list = normalizeVolumes(vols);
  return VOL_KINDS.map((k) => {
    const c = list.filter((v) => v.kind === k).length;
    return c ? `${k} ${c}` : '';
  })
    .filter(Boolean)
    .join(' · ');
}

export interface VolEntryWithIdx extends VolumeItem {
  idx: number;
  label: string;
}

export function getVolEntries(src?: SeriesSource | null): VolEntryWithIdx[] {
  const vols = normalizeVolumes(src?.volumes);
  const cnt: Record<string, number> = {};
  return vols.map((v, i) => {
    cnt[v.kind] = (cnt[v.kind] || 0) + 1;
    return { ...v, idx: i, label: volumeLabel(v.kind, cnt[v.kind], src?.unit || '卷') };
  });
}

export function buildRangeTextFromPicked(entries: VolEntryWithIdx[]): string {
  const parts: string[] = [];
  VOL_KINDS.forEach((k) => {
    const nums = entries
      .filter((e) => e.kind === k)
      .map((e) => Number(e.label.match(/\d+/)?.[0] || 0))
      .sort((a, b) => a - b);
    let i = 0;
    while (i < nums.length) {
      let j = i;
      while (j + 1 < nums.length && nums[j + 1] === nums[j] + 1) j++;
      const seg = i === j ? `${nums[i]}` : `${nums[i]}~${nums[j]}`;
      parts.push(k === '正卷' ? `第${seg}卷` : `${k}${seg}`);
      i = j + 1;
    }
  });
  return parts.join(', ');
}

export function migrateVolumesToReadFlags(sources: SeriesSource[]): { sources: SeriesSource[]; changed: boolean } {
  let changed = false;
  const next = sources.map((src) => {
    if (!Array.isArray(src.volumes) || src.volumes.length === 0) return src;
    const alreadyMigrated = src.volumes.some((v) => v && typeof v === 'object' && 'read' in v);
    if (alreadyMigrated) return src;
    const byKind = src.watchedByKind && typeof src.watchedByKind === 'object' ? src.watchedByKind : null;
    const countByKind: Record<string, number> = {};
    VOL_KINDS.forEach((k) => {
      countByKind[k] =
        byKind && k in byKind
          ? Math.max(0, Number(byKind[k]) || 0)
          : k === '正卷'
          ? Math.max(0, Number(src.watched) || 0)
          : 0;
    });
    const seenIdx: Record<string, number> = {};
    const nextVols = normalizeVolumes(src.volumes).map((v) => {
      seenIdx[v.kind] = (seenIdx[v.kind] || 0) + 1;
      return { ...v, read: seenIdx[v.kind] <= (countByKind[v.kind] || 0) };
    });
    changed = true;
    return { ...src, volumes: nextVols };
  });
  return { sources: next, changed };
}
