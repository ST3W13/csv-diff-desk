export const MAX_BYTES = 2 * 1024 * 1024;
const MAX_ROWS = 15000;
const MAX_COLUMNS = 100;
const MAX_CELL = 32768;
const delimiters = [',',';','\t'];
function sniffHeader(source) {
  const count = [0,0,0];
  let quoted = false;
  for (let i=0; i<source.length; i++) {
    const ch = source[i];
    if (ch === '"') {
      if (quoted && source[i+1] === '"') i++;
      else quoted = !quoted;
    } else if (!quoted) {
      if (ch === '\n' || ch === '\r') break;
      const j = delimiters.indexOf(ch);
      if (j >= 0) count[j]++;
    }
  }
  return delimiters[count.indexOf(Math.max(...count))];
}
export function parseCSV(raw, separator = 'auto') {
  if (typeof raw !== 'string' || raw.length > MAX_BYTES) throw new Error('CSV exceeds the 2 MiB limit.');
  const source = raw.replace(/^\uFEFF/,'');
  if (source.includes('\0')) throw new Error('The file contains NUL characters. Save it as UTF-8 CSV first.');
  const delimiter = separator === 'auto' ? sniffHeader(source) : separator;
  if (!delimiters.includes(delimiter)) throw new Error('Unsupported delimiter.');
  const data = [];
  let row = [], field = '', line = 1, rowLine = 1, quoted = false, closed = false, touched = false;
  const fail = text => { throw new Error(`Line ${line}: ${text}`); };
  const cell = () => {
    if (field.length > MAX_CELL) fail('Cell exceeds 32,768 characters.');
    if (row.length >= MAX_COLUMNS) fail('More than 100 columns.');
    row.push(field); field = ''; closed = false;
  };
  const record = () => {
    if (touched || row.length || field || closed) {
      cell();
      if (data.length >= MAX_ROWS + 1) fail('More than 15,000 data rows.');
      data.push({cells:row, line:rowLine});
    }
    row = []; touched = false;
  };
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"') {
        if (source[i+1] === '"') {field += '"'; i++;}
        else {quoted = false; closed = true;}
      } else {
        field += ch;
        if (ch === '\n' || (ch === '\r' && source[i+1] !== '\n')) line++;
      }
      if (field.length > MAX_CELL) fail('Cell exceeds 32,768 characters.');
    } else if (ch === delimiter) {
      touched = true; cell();
    } else if (ch === '\r' || ch === '\n') {
      record();
      if (ch === '\r' && source[i+1] === '\n') i++;
      rowLine = ++line;
    } else if (ch === '"') {
      if (field || closed) fail('Unexpected quote in an unquoted cell.');
      quoted = true; touched = true;
    } else {
      if (closed) fail('Expected delimiter or end of row after a closing quote.');
      field += ch; touched = true;
      if (field.length > MAX_CELL) fail('Cell exceeds 32,768 characters.');
    }
  }
  if (quoted) fail('The quoted cell was not closed.');
  record();
  if (!data.length) throw new Error('The file has no header row.');
  const header = data.shift().cells.map(cell => cell.trim());
  if (header.some(cell => !cell) || new Set(header).size !== header.length) throw new Error('Column names must be nonempty and unique after trimming.');
  for (const {cells,line} of data) {
    if (cells.length !== header.length) throw new Error(`Line ${line}: expected ${header.length} cells, found ${cells.length}. Check the delimiter and quoting.`);
  }
  return {header, rows:data,delimiter};
}
export function compareCSV(before, after, keyName) {
  const oldKey = before.header.indexOf(keyName), newKey = after.header.indexOf(keyName);
  if (oldKey < 0 || newKey < 0) throw new Error('Choose a key column present in both files.');
  const beforeOnly = before.header.filter(column => !after.header.includes(column));
  const afterOnly = after.header.filter(column => !before.header.includes(column));
  const shared = before.header.flatMap((column,i) => {
    const j = after.header.indexOf(column);
    return j >= 0 && i !== oldKey ? [{column, i, j}] : [];
  });
  const result = [];
  function index(data, idx, side) {
    const map = new Map();
    for (const row of data.rows) {
      const key = row.cells[idx];
      if (!key.trim()) {result.push({kind:'blank', side, key:'', [side+'Lines']:[row.line]}); continue;}
      if (!map.has(key)) map.set(key,[]);
      map.get(key).push(row);
    }
    return map;
  }
  const olds = index(before,oldKey,'before'), news = index(after,newKey,'after');
  let identical = 0;
  for (const key of new Set([...olds.keys(),...news.keys()])) {
    const old = olds.get(key) || [], next = news.get(key) || [];
    const beforeLines = old.map(row => row.line), afterLines = next.map(row => row.line);
    if (old.length > 1 || next.length > 1) {result.push({key,kind:'duplicate',beforeLines,afterLines}); continue;}
    if (!old.length || !next.length) {result.push({key,kind:old.length ? 'removed' : 'added',beforeLines,afterLines}); continue;}
    const changes = shared.filter(({i,j}) => old[0].cells[i] !== next[0].cells[j])
      .map(({column,i,j}) => ({column,before:old[0].cells[i],after:next[0].cells[j]}));
    if (changes.length) result.push({key,kind:'changed',beforeLines,afterLines,changes});
    else identical++;
  }
  return {result, identical, beforeOnly, afterOnly, sharedColumns:shared.length};
}
export function safeCell(raw) {
  let value = String(raw ?? '');
  // Prefix potentially executable spreadsheet cells, even after leading controls or whitespace.
  if (/^[\p{White_Space}\p{Cf}\p{Cc}]*[=+\-@＝＋－＠]/u.test(value) || /^[\t\r\n]/.test(value)) value = "'" + value;
  return '"' + value.replaceAll('"','""') + '"';
}
export function makeReport(rows) {
  const output = [['Status','Side','Key','Before line(s)','After line(s)','Changes (JSON)'].map(safeCell).join(',')];
  for (const {kind,side,key,beforeLines,afterLines,changes} of rows) {
    output.push([
      kind,side,key,beforeLines?.join(' '),afterLines?.join(' '),changes ? JSON.stringify(changes) : '',
    ].map(safeCell).join(','));
  }
  return output.join('\r\n') + '\r\n';
}
