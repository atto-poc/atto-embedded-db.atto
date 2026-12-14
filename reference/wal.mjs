// Host reference, single writer, integer values, bounded ASCII transactions.
// Complete corrupt frames fail closed; only an incomplete final frame is discarded.
function assert(ok,msg){if(!ok)throw Error(msg)}
function crc32(s){let c=0xffffffff;for(let i=0;i<s.length;i++){c^=s.charCodeAt(i);for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0)}return ((c^0xffffffff)>>>0).toString(16).padStart(8,"0")}
function validate(tx){if(!Array.isArray(tx)||tx.length!==2||!Number.isSafeInteger(tx[0])||tx[0]<1||!Array.isArray(tx[1])||!tx[1].length||tx[1].length>32)throw Error("transaction");const keys=new Set();for(const pair of tx[1]){if(!Array.isArray(pair)||pair.length!==2||typeof pair[0]!=="string"||!/^[a-z][a-z0-9_]{0,31}$/.test(pair[0])||!(pair[1]===null||Number.isSafeInteger(pair[1]))||keys.has(pair[0]))throw Error("operation");keys.add(pair[0])}}
function encode(tx){validate(tx);const body=JSON.stringify(tx);return crc32(body)+" "+body+"\n"}
function recover(log){let seq=0,valid=0;const map=new Map();while(valid<log.length){const end=log.indexOf("\n",valid);if(end<0){if(log.length-valid>4096)throw Error("oversized torn tail");break}const line=log.slice(valid,end);if(line.length>4096||!/^[0-9a-f]{8} /.test(line))throw Error("frame");const body=line.slice(9);if(crc32(body)!==line.slice(0,8))throw Error("checksum");const tx=JSON.parse(body);validate(tx);if(JSON.stringify(tx)!==body||tx[0]!==seq+1)throw Error("sequence or encoding");for(const [key,value] of tx[1]){if(value===null)map.delete(key);else map.set(key,value)}seq++;valid=end+1}return {seq,valid,map}}
function tests(){
  assert(crc32("123456789")==="cbf43926","CRC vector");
  let seed=7;const oracle=new Map(),frames=[],snapshots=[[]],offsets=[0];let bytes=0;
  for(let i=1;i<=1000;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const a="k"+(seed%31),b="k"+((seed%31+1)%31),v=seed%7===0?null:seed;const ops=[[a,v],[b,i]];frames.push(encode([i,ops]));for(const [k,x] of ops){if(x===null)oracle.delete(k);else oracle.set(k,x)}snapshots.push([...oracle].sort());bytes+=frames.at(-1).length;offsets.push(bytes)}
  const log=frames.join("");let cuts=0;
  // Every byte cut in a representative 12-transaction journal.
  for(let cut=0;cut<=offsets[12];cut++){let seq=0;while(seq<12&&offsets[seq+1]<=cut)seq++;const r=recover(log.slice(0,cut));assert(r.seq===seq&&r.valid===offsets[seq]&&JSON.stringify([...r.map].sort())===JSON.stringify(snapshots[seq]),"torn-prefix recovery");cuts++}
  for(let i=0;i<=1000;i+=10){const r=recover(log.slice(0,offsets[i]));assert(r.seq===i&&JSON.stringify([...r.map].sort())===JSON.stringify(snapshots[i]),"seeded snapshot")}
  for(const bad of [frames[0].replace(/ [^\n]/," x"),frames[0]+frames[0],encode([2,[["x",1]]]),"00000000 {}\n"]){let rejected=false;try{recover(bad)}catch{rejected=true}assert(rejected,"corruption rejected")}
  let rejected=false;try{encode([1,[["x",1],["x",2]]])}catch{rejected=true}assert(rejected,"duplicate key");
  return {transactions:1000,byteCuts:cuts,snapshots:101};
}
export {encode,recover,tests};
