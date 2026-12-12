import {parseCSV,compareCSV,makeReport,MAX_BYTES} from './core.mjs';
const $ = id => document.getElementById(id);
const sides = ['before','after'];
const state = {before:null,after:null};
const token = {before:0,after:0};
const labels = {added:'Added',removed:'Removed',changed:'Changed',duplicate:'Duplicate key',blank:'Blank key'};
const MAX_PREVIEW = 150;
const MAX_CHANGES = 12;
const sample = {
  before:'ID,Item,Qty\nA01,Projector,1\nA02,Chairs,20\nA03,Speaker,1\nA04,Extension cable,2\nA04,Extension cable,3\n',
  after:'ID,Item,Qty\nA01,Projector,1\nA02,Chairs,24\nA04,Extension cable,2\nA05,Tables,4\n',
};
let report = [];
function say(el,value,error=false) { el.textContent = value; el.classList.toggle('error',error); }
function item(tag,value,className='') {const node=document.createElement(tag); node.textContent=value; if(className) node.className=className; return node;}
const trimDisplay = (value,count=145) => value.length > count ? value.slice(0,count)+'…' : (value || '(empty)');
function sourceLines(rows) {
  if (!rows?.length) return '—';
  return rows.length <= 8 ? rows.join(', ') : rows.slice(0,8).join(', ')+` (+${rows.length-8})`;
}
function show() {
  report=[];
  $('empty').hidden=false;
  for (const id of ['table','metrics','schema','filter-area','truncated']) $(id).hidden=true;
  $('rows').replaceChildren(); $('metrics').replaceChildren();
  $('download').disabled = true;
  const a=state.before?.parsed,b=state.after?.parsed;
  if (!a || !b) {
    $('summary').textContent='Choose two valid CSV files or try the sample.';
    return;
  }
  if (!$('key').value) {
    $('summary').textContent='No shared key column. Give the same identifier column the same header in both files.';
    return;
  }
  const diff = compareCSV(a,b,$('key').value);
  report = diff.result;
  $('download').disabled = !report.length;
  const counts = {added:0,removed:0,changed:0,duplicate:0,blank:0};
  for (const row of report) counts[row.kind]++;
  for (const [label,n] of Object.entries({...counts,matching:diff.identical})) {
    const metric = item('span','','metric');
    metric.append(item('b',String(n)),document.createTextNode(label === 'duplicate' ? 'duplicate keys' : label === 'blank' ? 'blank keys' : label));
    $('metrics').append(metric);
  }
  $('metrics').hidden=false;
  $('summary').textContent=`${a.rows.length} before · ${b.rows.length} after · ${diff.sharedColumns} shared value columns`;
  const schema = [];
  if (diff.beforeOnly.length) schema.push('Before only: '+diff.beforeOnly.map(v=>trimDisplay(v,80)).join(', '));
  if (diff.afterOnly.length) schema.push('After only: '+diff.afterOnly.map(v=>trimDisplay(v,80)).join(', '));
  if (!diff.sharedColumns) schema.push('Only the key can be compared; there are no shared value columns.');
  say($('schema'),schema.join('\n'),true);
  $('schema').hidden=!schema.length;
  $('filter-area').hidden=!report.length;
  const kind=$('filter').value;
  const visible = kind ? report.filter(row => row.kind === kind) : report;
  $('empty').hidden=!!visible.length;
  $('empty').replaceChildren(item('strong',report.length ? 'No differences in this category' : 'No row differences found'),item('p',schema.length ? 'See the column notes above.' : 'The selected comparison found no differences here.','muted'));
  $('table').hidden=!visible.length;
  const rows=document.createDocumentFragment();
  for (const row of visible.slice(0,MAX_PREVIEW)) {
    const tr=document.createElement('tr');
    const keyCell=item('td','');
    keyCell.append(item('span',labels[row.kind],`tag ${row.kind === 'duplicate' || row.kind === 'blank' ? 'warn' : row.kind}`), item('p',row.key ? trimDisplay(row.key) : '(empty)','data-note'));
    const lines=item('td','');
    lines.append(item('p','Before: '+sourceLines(row.beforeLines)),item('p','After: '+sourceLines(row.afterLines)));
    const values=item('td','');
    if (row.changes) {
      const list=item('ul','','change-list');
      for (const {column,before,after} of row.changes.slice(0,MAX_CHANGES)) list.append(item('li',`${trimDisplay(column,80)}: ${trimDisplay(before)} → ${trimDisplay(after)}`));
      if (row.changes.length>MAX_CHANGES) list.append(item('li',`+${row.changes.length-MAX_CHANGES} more in the report`));
      values.append(list);
    } else values.textContent='—';
    tr.append(keyCell,lines,values); rows.append(tr);
  }
  $('rows').append(rows);
  $('truncated').hidden=visible.length<=MAX_PREVIEW;
  $('truncated').textContent=`Showing the first ${MAX_PREVIEW} of ${visible.length} in this view. The report includes all differences.`;
}
function refresh(resetFilter=true) {
  const current = $('key').value;
  const delimiter=$('delimiter').value==='tab'?'\t':$('delimiter').value;
  for (const side of sides) {
    const file=state[side];
    if (!file || file.raw===undefined) continue;
    try {
      file.parsed=parseCSV(file.raw,delimiter);
      const name = {',':'comma',';':'semicolon','\t':'tab'}[file.parsed.delimiter];
      say($(side+'-status'),`${file.name} · ${file.parsed.rows.length} rows · ${name}`);
    } catch (error) {
      file.parsed=null;
      say($(side+'-status'),error.message,true);
    }
  }
  const a=state.before?.parsed,b=state.after?.parsed;
  const names=a&&b?a.header.filter(column=>b.header.includes(column)):[];
  $('key').replaceChildren();
  if (!names.length) $('key').append(new Option(a&&b?'No shared columns':'Choose both files first',''));
  for (const name of names) $('key').append(new Option(trimDisplay(name,160),name));
  const commonId=names.find(name=>/^(id|key|identifier)$/i.test(name));
  if (names.includes(current)) $('key').value=current;
  else if(commonId) $('key').value=commonId;
  $('key').disabled=!names.length;
  $('clear').disabled=!state.before&&!state.after;
  if(resetFilter) $('filter').value='';
  say($('export-status'),'');
  show();
}
for (const side of sides) $(side).addEventListener('change',async event => {
  const file=event.target.files?.[0];
  event.target.value='';
  if (!file) return;
  const ticket=++token[side];
  state[side]={name:file.name};
  say($(side+'-status'),'Reading file…');
  refresh();
  try {
    if(file.size>MAX_BYTES) throw new Error('This file exceeds 2 MiB.');
    const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(token[side]!==ticket) return;
    state[side].raw=raw;
    refresh();
  } catch (error) {
    if(token[side]!==ticket) return;
    say($(side+'-status'),error instanceof TypeError ? 'The file is not valid UTF-8.' : error.message,true);
  }
});
$('sample').addEventListener('click',() => {
  for(const side of sides) {token[side]++; state[side]={raw:sample[side],name:`Sample ${side}`};}
  $('delimiter').value='auto';
  refresh();
});
$('clear').addEventListener('click',() => {
  for(const side of sides) {token[side]++; state[side]=null; say($(side+'-status'),'');}
  $('empty').replaceChildren(item('strong','Nothing to compare yet'),item('p','Load the fictional example to see a changed row and a duplicate key.','muted'));
  refresh();
});
$('delimiter').addEventListener('change',() => refresh());
$('key').addEventListener('change',() => {$('filter').value='';show();});
$('filter').addEventListener('change',show);
$('download').addEventListener('click',() => {
  if(!report.length)return;
  const blob=new Blob(['\uFEFF',makeReport(report)],{type:'text/csv;charset=utf-8'});
  const url=URL.createObjectURL(blob), link=document.createElement('a');
  link.href=url; link.download='csv-diff-report.csv';document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
  say($('export-status'),'Report download started. It includes all differences, regardless of filter.');
});
