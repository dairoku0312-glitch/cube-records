// 記録の統計計算（DOM非依存・テスト可能）
// 記録は新しい順（先頭が最新）に並んでいる前提。
export function formatTime(ms) {
  const centiseconds = Math.floor(ms / 10);
  const seconds = Math.floor(centiseconds / 100);
  return `${seconds >= 60 ? `${Math.floor(seconds / 60)}:` : ''}${seconds >= 60 ? String(seconds % 60).padStart(2, '0') : seconds}.${String(centiseconds % 100).padStart(2, '0')}`;
}

export function meanMs(records) {
  if (!records.length) return null;
  return records.reduce((sum, r) => sum + r.ms, 0) / records.length;
}

export function bestMs(records) {
  if (!records.length) return null;
  return records.reduce((best, r) => Math.min(best, r.ms), Infinity);
}

export function worstMs(records) {
  if (!records.length) return null;
  return records.reduce((worst, r) => Math.max(worst, r.ms), -Infinity);
}

// 直近n回のAo（最速・最遅を1つずつ除いた平均）。タイマー本体のAo5と同じ方式。
export function aoN(records, n) {
  if (records.length < n) return null;
  const times = records.slice(0, n).map(r => r.ms).sort((a, b) => a - b);
  const middle = times.slice(1, n - 1);
  return middle.reduce((sum, t) => sum + t, 0) / middle.length;
}

// 自己ベスト更新の履歴（古い順に走査し、その時点のベストを更新した記録を集める）
export function pbProgression(records) {
  const chronological = [...records].reverse();
  const result = [];
  let best = Infinity;
  for (const r of chronological) {
    if (r.ms < best) {
      best = r.ms;
      result.push(r);
    }
  }
  return result; // 古い順
}

// 直近n件を古い順で返す（推移グラフ用）
export function lastNChronological(records, n) {
  return records.slice(0, n).reverse();
}
