// タイマー本体（rubik-timer）と同じ保存場所を読む。
// 同じドメイン（*.github.io）で公開されるため localStorage を共有できる。
// キーはタイマー側の recordStore.js と一致させること。変更すると連動が壊れる。
export const SOLVE_KEY = 'cube-timer.records.v1';
export const CROSS_KEY = 'cube-timer.records.cross.v1';

export function keyForMode(mode) {
  return mode === 'cross' ? CROSS_KEY : SOLVE_KEY;
}

export function sanitizeRecords(value) {
  if (!Array.isArray(value)) return [];
  return value.filter(r => r && typeof r.id === 'string'
    && Number.isFinite(r.ms) && r.ms >= 0 && Number.isFinite(r.date));
}

export function loadModeRecords(storage, mode) {
  try {
    return sanitizeRecords(JSON.parse(storage.getItem(keyForMode(mode)) || '[]'));
  } catch {
    return [];
  }
}

// 両モードを mode 付きで読み、新しい順に並べて返す
export function loadAllRecords(storage) {
  const solve = loadModeRecords(storage, 'solve').map(r => ({ ...r, mode: 'solve' }));
  const cross = loadModeRecords(storage, 'cross').map(r => ({ ...r, mode: 'cross' }));
  return [...solve, ...cross].sort((a, b) => b.date - a.date);
}

// 1件削除し、そのモードのキーへ書き戻す（タイマー側からも消える）
export function deleteRecord(storage, mode, id) {
  const records = loadModeRecords(storage, mode).filter(r => r.id !== id);
  try {
    storage.setItem(keyForMode(mode), JSON.stringify(records));
    return true;
  } catch {
    return false;
  }
}

// --- タイマーのバックアップファイル（JSON）の読み込み ---
// 形式: {app:'cube-timer', version:1, exportedAt, solve:[...], cross:[...]}
export function parseBackup(text) {
  let data;
  try { data = JSON.parse(text); } catch { return null; }
  if (!data || typeof data !== 'object' || !Array.isArray(data.solve) || !Array.isArray(data.cross)) return null;
  return { solve: sanitizeRecords(data.solve), cross: sanitizeRecords(data.cross) };
}

// IDで重複を除いて合体し、新しい順に並べる（既存側を優先）
export function mergeRecords(existing, incoming) {
  const seen = new Set(existing.map(r => r.id));
  const merged = [...existing];
  for (const r of incoming) {
    if (!seen.has(r.id)) { seen.add(r.id); merged.push(r); }
  }
  return merged.sort((a, b) => b.date - a.date);
}

// バックアップを保存場所へ取り込む。戻り値は取り込み後の両モード分（mode付き・新しい順）
export function importBackup(storage, backup) {
  const solve = mergeRecords(loadModeRecords(storage, 'solve'), backup.solve);
  const cross = mergeRecords(loadModeRecords(storage, 'cross'), backup.cross);
  try {
    storage.setItem(keyForMode('solve'), JSON.stringify(solve));
    storage.setItem(keyForMode('cross'), JSON.stringify(cross));
  } catch { /* 保存できない環境でも、画面表示用に取り込み結果は返す */ }
  return [
    ...solve.map(r => ({ ...r, mode: 'solve' })),
    ...cross.map(r => ({ ...r, mode: 'cross' })),
  ].sort((a, b) => b.date - a.date);
}
