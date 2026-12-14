// Single-owner host reference. In-memory WAL bytes, not a filesystem durability claim.
// Snapshot handles pin a detached map; optimistic whole-store version validation
// is deliberately stronger than snapshot isolation's usual write/write check.
import {encode,recover} from "./wal.mjs";
export class SnapshotStore {
  #log; #map; #version; #readers=new Map(); #cap;
  constructor(log="",maxReaders=8){
    if(!Number.isSafeInteger(maxReaders)||maxReaders<1||maxReaders>64)throw RangeError("reader limit");
    const r=recover(log);this.#log=log.slice(0,r.valid);this.#map=r.map;this.#version=r.seq;this.#cap=maxReaders;
  }
  begin(){
    if(this.#readers.size>=this.#cap)return null;
    const token=Object.freeze({});
    this.#readers.set(token,{version:this.#version,map:new Map(this.#map)});
    return token;
  }
  read(token,key){const s=this.#readers.get(token);if(!s)throw Error("invalid snapshot");return s.map.get(key)}
  close(token){return this.#readers.delete(token)}
  commit(token,operations){
    const s=this.#readers.get(token);if(!s)return "invalid";
    if(s.version!==this.#version){this.close(token);return "conflict"}
    // Encoding validates the complete write set before any state change.
    const frame=encode([this.#version+1,operations]);
    const next=recover(this.#log+frame);
    this.#log+=frame;this.#map=next.map;this.#version=next.seq;this.close(token);
    return "committed";
  }
  bytes(){return this.#log}
  version(){return this.#version}
}
