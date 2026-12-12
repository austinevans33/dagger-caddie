const cdn = 'https://cdn.jsdelivr.net/npm/';
const tesseract = cdn + 'tesseract.js@6.0.1/dist/';

export async function readScorecardImage(file, onProgress) {
 if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024)
  throw Error('Choose a PNG, JPEG or WebP scorecard image under 12 MB.');

 const {default: {createWorker, OEM}} = await import(tesseract + 'tesseract.esm.min.js');
 const worker = await createWorker('eng', OEM.LSTM_ONLY, {
  workerPath: tesseract + 'worker.min.js',
  corePath: cdn + 'tesseract.js-core@6.0.0',
  langPath: cdn + '@tesseract.js-data/eng@1.0.0/4.0.0_best_int',
  logger: ({status, progress}) => {
   if (status === 'recognizing text') onProgress(Math.round(progress * 100));
  }
 });
 try {
  const {data} = await worker.recognize(file);
  return data.text.trim();
 } finally {
  await worker.terminate();
 }
}

const metricLabels = [
 'Fairways hit', 'Greens in regulation', 'Putts', 'Total putts', 'Penalty strokes',
 'Driving accuracy', 'Average drive', 'Longest drive', 'Scrambling'
];

function labeledValue(lines, label) {
 const pattern = new RegExp('^(?:' + label + ')' + '\\s*[:=]\\s*(.+)$', 'i');
 const values = [...new Set(lines.map(line => line.match(pattern)?.[1].trim()).filter(Boolean))];
 return values.length === 1 ? values[0] : '';
}

// Match an explicit hole order before assigning a run of numeric cells.
// Leave unmatched or conflicting segments for the member to transcribe.
export function extractScorecard(text) {
 const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
 const player = labeledValue(lines, 'Golfer|Player');
 const segments = [
  {holes: Array.from({length: 18}, (_, i) => i + 1), rows: []},
  {holes: Array.from({length: 9}, (_, i) => i + 1), rows: []},
  {holes: Array.from({length: 9}, (_, i) => i + 10), rows: []}
 ];
 let segment;
 let columns;
 for (const line of lines) {
  const header = line.match(/^holes?\s*[:|]?\s+(.+)$/i);
  if (header) {
   columns = header[1].split(/[\s|]+/);
   const holes = columns.filter(cell => !/^(out|in|tot(?:al)?)$/i.test(cell));
   segment = segments.find(segment => segment.holes.join(' ') === holes.join(' '));
   continue;
  }
  const row = line.match(/^(?:gross(?:\s+scores?)?|strokes|scores?)\s*[:|]?\s+(.+)$/i);
  const namedRow = player && line.toLowerCase().startsWith(player.toLowerCase() + ' ') ?
   line.slice(player.length).trim() : '';
  if (!segment || (!row && !namedRow)) continue;
  const cells = (row?.[1] || namedRow).split(/[\s|]+/);
  const strokes = cells.length === columns.length ? cells.filter((_, i) => /^\d+$/.test(columns[i])) : cells;
  if (strokes.length === segment.holes.length && strokes.every(cell => /^(?:[1-9]|1\d|20|[-—])$/.test(cell)))
   segment.rows.push(strokes.map(score => /^\d+$/.test(score) ? Number(score) : null));
 }

 const holes = Array.from({length: 18}, () => new Set());
 for (const segment of segments) {
  for (const row of segment.rows) {
   row.forEach((score, index) => {
    if (score !== null) holes[segment.holes[index] - 1].add(score);
   });
  }
 }
 const date = labeledValue(lines, 'Date|Round date');
 return {
  course: labeledValue(lines, 'Course|Golf course').slice(0, 100),
  tee: labeledValue(lines, 'Tees?|Tee box').slice(0, 60),
  date: /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) &&
   new Date(date).toISOString().slice(0, 10) === date ? date : '',
  scores: holes.map(values => values.size === 1 ? [...values][0] : ''),
  metrics: metricLabels.flatMap(label => {
   const value = labeledValue(lines, label);
   return /\d/.test(value) ? [{label, value: value.slice(0, 40)}] : [];
  })
 };
}

export function reviewScorecardMetrics(value) {
 if (!value.trim()) return [];
 return value.trim().split(/\r?\n/).map(line => {
  const match = line.match(/^([^:]{1,40}):\s*(.{1,40})$/);
  if (!match || !match[1].trim() || !/\d/.test(match[2]))
   throw Error('Enter each performance metric on a separate line, as Name: value.');
  return {label: match[1].trim(), value: match[2].trim()};
 });
}
