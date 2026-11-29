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
