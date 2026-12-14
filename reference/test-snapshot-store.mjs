import {SnapshotStore} from "./snapshot-store.mjs";
import {encode} from "./wal.mjs";
function ok(b,m){if(!b)throw Error(m)}
let histories=0,cuts=0;
for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++){
  const store=new SnapshotStore("",3),writer=store.begin();
  ok(store.commit(writer,[["x",a],["y",b]])==="committed","initial commit");
  const old=store.begin(),w=store.begin(),stale=store.begin();
  ok(store.begin()===null,"bounded snapshots");
  const prefix=store.bytes();
  ok(store.commit(w,[["x",b],["y",null]])==="committed","atomic commit");
  ok(store.read(old,"x")===a&&store.read(old,"y")===b,"snapshot stable");
  ok(store.commit(stale,[["x",99]])==="conflict","stale writer rejected");
  const fresh=store.begin();
  ok(store.read(fresh,"x")===b&&store.read(fresh,"y")===undefined,"new snapshot");
  const after=store.bytes();
  for(let cut=prefix.length;cut<=after.length;cut++){
    const recovered=new SnapshotStore(after.slice(0,cut)),r=recovered.begin();
    const complete=cut===after.length;
    ok(recovered.version()===(complete?2:1),"recovered sequence");
    ok(recovered.read(r,"x")===(complete?b:a)&&recovered.read(r,"y")===(complete?undefined:b),"all-or-nothing recovery");
    cuts++;
  }
  const before=store.bytes();
  let rejected=false;try{store.commit(fresh,[["x",1],["x",2]])}catch{rejected=true}
  ok(rejected&&store.bytes()===before&&store.read(fresh,"x")===b,"invalid commit atomic");
  ok(store.close(fresh)&&!store.close(fresh)&&store.close(old),"snapshot retirement");
  ok(store.commit(old,[["x",1]])==="invalid","spent token");
  histories++;
}
console.log("PASS snapshot/WAL isolation",JSON.stringify({histories,cuts}));

const small=new SnapshotStore("",2,4096,1),a=small.begin();
ok(small.commit(a,[["x",1]])==="committed","one key");
const b=small.begin(),oldBytes=small.bytes();
ok(small.commit(b,[["y",2]])==="capacity","key quota");
ok(small.bytes()===oldBytes&&small.read(b,"x")===1,"capacity preserves snapshot");
ok(small.commit(b,[["x",null],["y",2]])==="committed","replacement at capacity");
const bounded=new SnapshotStore("",2,encode([1,[["x",1]]]).length,1);
const t=bounded.begin();ok(bounded.commit(t,[["x",1]])==="committed","exact log quota");
const u=bounded.begin(),prefix=bounded.bytes();ok(bounded.commit(u,[["x",2]])==="capacity"&&bounded.bytes()===prefix,"log quota atomic");
let denied=0;for(const args of [[prefix,2,prefix.length-1,1],["",2,0,1],["",2,4096,0],[small.bytes(),2,1,1]]){try{new SnapshotStore(...args)}catch{denied++}}
ok(denied===4,"invalid recovery budget");console.log("PASS snapshot quotas",denied);
