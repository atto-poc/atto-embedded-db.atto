// Single-owner host reference. In-memory WAL bytes, not a filesystem durability claim.
// Snapshot handles pin a detached map; optimistic whole-store version validation
// is deliberately stronger than snapshot isolation's usual write/write check.
import {encode,recover} from "./wal.mjs";
export class SnapshotStore {
  #log; #map; #version; #readers=new Map(); #cap; #maxBytes; #maxKeys;
  constructor(log="",maxReaders=8,maxBytes=1048576,maxKeys=4096){
    if(!Number.isSafeInteger(maxReaders)||maxReaders<1||maxReaders>64)throw RangeError("reader limit");
    if(!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>16777216||!Number.isSafeInteger(maxKeys)||maxKeys<1||maxKeys>65536)throw RangeError("store limits");
    if(typeof log!=="string"||log.length>maxBytes)throw RangeError("log budget");
    this.#maxBytes=maxBytes;this.#maxKeys=maxKeys;
    const r=recover(log);if(r.map.size>maxKeys)throw RangeError("key budget");this.#log=log.slice(0,r.valid);this.#map=r.map;this.#version=r.seq;this.#cap=maxReaders;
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
    if(this.#log.length+frame.length>this.#maxBytes)return "capacity";
    const next=recover(this.#log+frame);
    if(next.map.size>this.#maxKeys)return "capacity";
    this.#log+=frame;this.#map=next.map;this.#version=next.seq;this.close(token);
    return "committed";
  }
  bytes(){return this.#log}
  version(){return this.#version}
}
