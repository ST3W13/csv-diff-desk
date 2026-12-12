import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCSV,compareCSV,safeCell,makeReport} from '../core.mjs';
test('parses BOM, semicolons, CRLF, escaped quotes and multiline cells',()=>{
  const file=parseCSV('\uFEFFid; note\r\n1;"double ""quote""\r\nline two"\r\n2;text\r\n');
  assert.deepEqual(file.header,['id','note']);
  assert.equal(file.delimiter,';');
  assert.deepEqual(file.rows,[
    {line:2,cells:['1','double "quote"\r\nline two']},
    {line:4,cells:['2','text']}
  ]);
});
test('rejects duplicate headers, unclosed quotes, ragged and malformed rows',()=>{
  assert.throws(()=>parseCSV('id,id\n1,2'),/unique/);
  assert.throws(()=>parseCSV('id,col\n1,"2'),/not closed/);
  assert.throws(()=>parseCSV('id,col\n1'),/expected 2/);
  assert.throws(()=>parseCSV('id,col\n1,"2"x'),/closing quote/);
});
test('supports tab delimiters and ignores truly empty lines',()=>{
  const file=parseCSV('id\tvalue\n\n1\t2\n');
  assert.equal(file.delimiter,'\t');
  assert.deepEqual(file.rows,[{line:3,cells:['1','2']}]);
});
test('classifies before/after results with exact matches, duplicates, blanks, reordered columns and schema changes',()=>{
  const before=parseCSV('id,note,old\n01,x,a\n1,x,b\n2,y,c\n3,z,d\n3,z,e\n ,u,f\n5,g,g');
  const after=parseCSV('new,note,id\nf,x,01\nf,Y,2\nf,z,3\nf,n,4\nf,g,5');
  const diff=compareCSV(before,after,'id');
  assert.deepEqual(diff.beforeOnly,['old']);
  assert.deepEqual(diff.afterOnly,['new']);
  assert.equal(diff.identical,2);
  assert.deepEqual(diff.result.map(x=>[x.kind,x.key]),[['blank',''],['removed','1'],['changed','2'],['duplicate','3'],['added','4']]);
  assert.deepEqual(diff.result[2].changes,[{column:'note',before:'y',after:'Y'}]);
  assert.deepEqual(diff.result[3].beforeLines,[5,6]);
});
test('export prefixes common formula markers with whitespace or control characters, preserving quoted data',()=>{
  for(const payload of ['=1+1','\t=2+2','  -123','\u200b+12','＠calc','\nhi']) assert.ok(safeCell(payload).startsWith('"\''),payload);
  assert.equal(safeCell('a"b'),'"a""b"');
  const report=makeReport([{kind:'changed',key:'=A9',beforeLines:[1],afterLines:[2],changes:[{column:'x',before:'a\nb',after:'"c"'}]}]);
  const data=parseCSV(report,',');
  assert.equal(data.rows[0].cells[2],"'=A9");
  assert.deepEqual(JSON.parse(data.rows[0].cells[5]),[{column:'x',before:'a\nb',after:'"c"'}]);
});
test('limits giant cells safely',()=>{
  assert.throws(()=>parseCSV('h\n'+'a'.repeat(32769)),/exceeds/);
});
