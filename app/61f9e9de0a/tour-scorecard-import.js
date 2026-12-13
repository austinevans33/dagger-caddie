import {coursePlayMetadata,recognizeTrackmanGrid} from './tour-trackman-layout.js';

const cdn = 'https://cdn.jsdelivr.net/npm/';
const tesseract = cdn + 'tesseract.js@6.0.1/dist/';

export async function readScorecardImage(file, onProgress = () => {}) {
 if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024)
  throw Error('Choose a PNG, JPEG or WebP scorecard image under 12 MB.');

 const {default: {createWorker, OEM, PSM}} = await import(tesseract + 'tesseract.esm.min.js');
 const worker = await createWorker('eng', OEM.LSTM_ONLY, {
  workerPath: tesseract + 'worker.min.js',
  corePath: cdn + 'tesseract.js-core@6.0.0',
  langPath: cdn + '@tesseract.js-data/eng@1.0.0/4.0.0_best_int',
  logger: ({status, progress}) => {
   if (status === 'recognizing text') onProgress(Math.round(progress * 100));
  }
 });
 try {
  await worker.setParameters({tessedit_pageseg_mode:PSM.SINGLE_BLOCK});
  const {data}=await worker.recognize(file,{}, {text:true,tsv:true});
  const text=data.text.trim();
  if(!coursePlayMetadata(text.split(/\r?\n/).map(line=>line.trim()).filter(Boolean)).course)return text;
  try{
   const grid=await recognizeTrackmanGrid({file,tsv:data.tsv,worker,PSM});
   return [text,grid].filter(Boolean).join('\n');
  }catch{
   return text;
  }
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

// Trackman Course Play summaries explicitly identify the round but may only show its total.
const months = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
function roundSummary(lines) {
 const summaries = lines.flatMap((line, index) => {
  const date = line.match(/^([A-Z][a-z]{2}) (\d{1,2}), (\d{4})\s*[·•«+]\s*Course Play$/);
  const columns = lines[index + 1]?.match(/^Points\s+Holes\s+Strokes$/i);
  if (!date || !columns || !months.includes(date[1]) || !lines[index - 1]) return [];
  const subtitle = lines[index - 1].match(/^Course\s*[A-Z]\s*(?:[/-]\s*)?[A-Z]$/i);
  const title = subtitle ? lines[index - 2] : lines[index - 1];
  if (!title || !/[a-z]{3}/i.test(title)) return [];
  const course = title.replace(/[:.]$/, '') + (subtitle ? ' · Course ' + subtitle[0].slice(6).trim().replace(/^([A-Z])\s*[/-]?\s*([A-Z])$/i, '$1 $2') : '');
  const month = String(months.indexOf(date[1]) + 1).padStart(2, '0');
  return [{course, date: date[3] + '-' + month + '-' + date[2].padStart(2, '0')}];
 });
 return summaries.length === 1 ? summaries[0] : {};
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
 const summary = roundSummary(lines);
 const coursePlay=coursePlayMetadata(lines);
 const gross=labeledValue(lines, 'Gross(?: score)?|Total strokes|Total gross score');
 const pars=lines.flatMap(line=>{
  const match=line.match(/^Par\s*:?\s*(\d{2})(?:\s*[·•–-]?\s*18\s*holes)?\s*$/i);
  return match?[Number(match[1])]:[];
 });
 const par=new Set(pars).size===1&&pars[0]>=54&&pars[0]<=80?pars[0]:undefined;
 const yards=labeledValue(lines,'Total yardage|Course yardage').replace(/[, ]/g,'');
 const date = labeledValue(lines, 'Date|Round date') || coursePlay.date || summary.date || '';
 return {
  course: (labeledValue(lines, 'Course|Golf course') || coursePlay.course || summary.course || '').slice(0, 100),
  tee: (labeledValue(lines, 'Tees?|Tee box') || coursePlay.tee || '').slice(0, 60),
  date: /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) &&
   new Date(date).toISOString().slice(0, 10) === date ? date : '',
  ...(par!==undefined?{par}:{}),
  ...(/^\d{4}$/.test(yards)&&Number(yards)>=2000?{yards:Number(yards)}:{}),
  ...(/^\d{2,3}$/.test(gross)&&Number(gross)>=18&&Number(gross)<=360?{total:Number(gross)}:{}),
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

// Only fill values that agree across the supplied views of a single round.
export function mergeScorecardImages(cards){
 const conflicts=[];
 const agreed=(values,label)=>{
  const unique=[...new Map(values.filter(value=>value!=='').map(value=>[String(value).toLowerCase(),value])).values()];
  if(unique.length>1)conflicts.push(label);
  return unique.length===1?unique[0]:'';
 };
 return {
  course:agreed(cards.map(card=>card.course),'course'),
  tee:agreed(cards.map(card=>card.tee),'tees'),
  date:agreed(cards.map(card=>card.date),'date'),
  par:agreed(cards.map(card=>card.par??''),'par'),
  yards:agreed(cards.map(card=>card.yards??''),'yardage'),
  total:agreed(cards.map(card=>card.total??''),'gross score'),
  scores:Array.from({length:18},(_,index)=>agreed(cards.map(card=>card.scores[index]),'hole '+(index+1))),
  metrics:metricLabels.flatMap(label=>{
   const value=agreed(cards.map(card=>card.metrics.find(metric=>metric.label===label)?.value??''),label);
   return value?[{label,value}]:[];
  }),
  conflicts
 };
}
