import {encode,recover,tests,streamingTests,byteAdmissionTests} from './wal.mjs';
import {mkdtempSync,openSync,writeSync,fsyncSync,closeSync,readFileSync,truncateSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const root=mkdtempSync(join(tmpdir(),'atto-wal-'));
try {
  const path=join(root,'wal');
  function append(bytes){const fd=openSync(path,'a',0o600);try{const b=Buffer.from(bytes,'ascii');let pos=0;while(pos<b.length){const n=writeSync(fd,b,pos,b.length-pos);if(n<=0)throw Error('short write');pos+=n}fsyncSync(fd)}finally{closeSync(fd)}}
  const first=encode([1,[['a',5],['b',9]]]),second=encode([2,[['a',null],['b',7]]]);
  for(let cut=0;cut<=second.length;cut++){
    const fd=openSync(path,'w',0o600);closeSync(fd);append(first);append(second.slice(0,cut));
    const r=recover(readFileSync(path).toString('latin1'));
    assert.equal(r.seq,cut===second.length?2:1);
    assert.deepEqual([...r.map],cut===second.length?[['b',7]]:[['a',5],['b',9]]);
    if(cut!==second.length){truncateSync(path,r.valid);append(second);assert.equal(recover(readFileSync(path).toString('latin1')).seq,2)}
  }
  console.log('PASS WAL host file adapter',JSON.stringify(tests()),JSON.stringify(streamingTests()),JSON.stringify(byteAdmissionTests()),'file cuts',second.length+1);
} finally {rmSync(root,{recursive:true,force:true})}
