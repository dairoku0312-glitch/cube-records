import { loadAllRecords, deleteRecord, parseBackup, importBackup } from './store.js?v=20261129-2';
import { formatTime, meanMs, bestMs, worstMs, aoN, pbProgression, lastNChronological } from './stats.js?v=20261129-1';
import { buildXlsx, buildCsv } from './xlsx.js?v=20261129-1';

const $ = id => document.getElementById(id);
let allRecords = loadAllRecords(localStorage);
let modeFilter = 'all';
let periodFilter = 'all';

const MODE_LABEL = { solve: '通常ソルブ', cross: 'クロス練習' };
const pad = n => String(n).padStart(2, '0');
const dateText = ts => {
  const d = new Date(ts);
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

function filtered() {
  let records = allRecords;
  if (modeFilter !== 'all') records = records.filter(r => r.mode === modeFilter);
  if (periodFilter !== 'all') {
    const now = new Date();
    let since;
    if (periodFilter === 'month') since = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    else if (periodFilter === '30d') since = now.getTime() - 30 * 24 * 60 * 60 * 1000;
    else since = now.getTime() - 7 * 24 * 60 * 60 * 1000;
    records = records.filter(r => r.date >= since);
  }
  return records;
}

function renderStats(records) {
  const fmt = v => (v === null ? '—' : formatTime(v));
  $('st-best').textContent = fmt(bestMs(records));
  $('st-mean').textContent = fmt(meanMs(records));
  $('st-count').textContent = records.length;
  $('st-ao5').textContent = fmt(aoN(records, 5));
  $('st-ao12').textContent = fmt(aoN(records, 12));
  $('st-worst').textContent = fmt(worstMs(records));
}

function renderChart(records) {
  const data = lastNChronological(records, 30);
  const wrap = $('chart');
  wrap.replaceChildren();
  if (data.length < 2) {
    $('chart-note').textContent = data.length ? '推移グラフは2回以上の記録で表示されます。' : '';
    return;
  }
  $('chart-note').textContent = `最速 ${formatTime(bestMs(data))} ／ 最遅 ${formatTime(worstMs(data))}`;
  const W = 320, H = 120, P = 8;
  const values = data.map(r => r.ms);
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const x = i => P + (i * (W - 2 * P)) / (data.length - 1);
  const y = v => H - P - ((v - min) * (H - 2 * P)) / span;
  const points = data.map((r, i) => `${x(i).toFixed(1)},${y(r.ms).toFixed(1)}`).join(' ');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `直近${data.length}回のタイム推移`);
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  line.setAttribute('points', points);
  line.setAttribute('fill', 'none');
  line.setAttribute('stroke', '#c5f478');
  line.setAttribute('stroke-width', '2');
  svg.append(line);
  data.forEach((r, i) => {
    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('cx', x(i));
    dot.setAttribute('cy', y(r.ms));
    dot.setAttribute('r', '2.5');
    dot.setAttribute('fill', '#c5f478');
    svg.append(dot);
  });
  const div = document.createElement('div');
  div.className = 'chart-wrap';
  div.append(svg);
  wrap.append(div);
}

function renderPb(records) {
  const pbs = pbProgression(records).reverse(); // 新しい順
  $('pb-empty').hidden = pbs.length > 0;
  $('pb-list').replaceChildren(...pbs.slice(0, 10).map(r => {
    const li = document.createElement('li');
    const time = document.createElement('span'); time.className = 'pb-time'; time.textContent = formatTime(r.ms);
    const date = document.createElement('span'); date.className = 'pb-date';
    date.textContent = `${dateText(r.date)} ・ ${MODE_LABEL[r.mode]}`;
    li.append(time, date);
    return li;
  }));
}

function renderList(records) {
  $('list-count').textContent = records.length;
  $('empty').hidden = records.length > 0;
  $('records').replaceChildren(...records.map(r => {
    const li = document.createElement('li');
    const date = document.createElement('span'); date.className = 'r-date'; date.textContent = dateText(r.date);
    const mode = document.createElement('span'); mode.className = `r-mode${r.mode === 'cross' ? ' cross' : ''}`; mode.textContent = MODE_LABEL[r.mode];
    const time = document.createElement('span'); time.className = 'r-time'; time.textContent = formatTime(r.ms);
    const remove = document.createElement('button'); remove.className = 'delete'; remove.type = 'button'; remove.textContent = '×';
    remove.setAttribute('aria-label', `${dateText(r.date)}の記録 ${formatTime(r.ms)} を削除`);
    remove.addEventListener('click', () => {
      if (!confirm(`${dateText(r.date)} の記録（${formatTime(r.ms)}）を削除しますか？\nタイマー側からも消えます。`)) return;
      if (deleteRecord(localStorage, r.mode, r.id)) {
        allRecords = allRecords.filter(item => !(item.id === r.id && item.mode === r.mode));
        render();
      }
    });
    li.append(date, mode, time, remove);
    return li;
  }));
}

function render() {
  const records = filtered();
  renderStats(records);
  renderChart(records);
  renderPb(records);
  renderList(records);
}

function setModeFilter(next) {
  modeFilter = next;
  for (const key of ['all', 'solve', 'cross']) {
    $(`f-${key}`).classList.toggle('active', key === next);
    $(`f-${key}`).setAttribute('aria-pressed', String(key === next));
  }
  render();
}
$('f-all').addEventListener('click', () => setModeFilter('all'));
$('f-solve').addEventListener('click', () => setModeFilter('solve'));
$('f-cross').addEventListener('click', () => setModeFilter('cross'));
$('period').addEventListener('change', () => { periodFilter = $('period').value; render(); });

function exportRows(records) {
  return [
    ['日時', 'モード', 'タイム', 'タイム（秒）'],
    ...records.map(r => [dateText(r.date), MODE_LABEL[r.mode], formatTime(r.ms), Math.round(r.ms) / 1000]),
  ];
}
function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
function stamp() {
  const d = new Date();
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
}
$('import-btn').addEventListener('click', () => $('import-file').click());
$('import-file').addEventListener('change', async () => {
  const file = $('import-file').files[0];
  $('import-file').value = '';
  if (!file) return;
  const backup = parseBackup(await file.text());
  if (!backup) {
    $('import-note').textContent = '読み込めませんでした。タイマーで書き出したバックアップファイル（JSON）を選んでください。';
    return;
  }
  const before = allRecords.length;
  allRecords = importBackup(localStorage, backup);
  render();
  $('import-note').textContent = `読み込みました（記録は合計 ${allRecords.length} 件、新しく増えたのは ${allRecords.length - before} 件です）。`;
});

$('export-xlsx').addEventListener('click', () => {
  const records = filtered();
  if (!records.length) { alert('出力できる記録がありません。'); return; }
  const bytes = buildXlsx('記録', exportRows(records));
  download(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `cube-records-${stamp()}.xlsx`);
});
$('export-csv').addEventListener('click', () => {
  const records = filtered();
  if (!records.length) { alert('出力できる記録がありません。'); return; }
  download(new Blob([buildCsv(exportRows(records))], { type: 'text/csv;charset=utf-8' }), `cube-records-${stamp()}.csv`);
});

render();
