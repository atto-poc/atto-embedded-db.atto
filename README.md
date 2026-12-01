# atto-embedded-db.atto

Local storage, write-ahead logging, versioned records and MVCC snapshot isolation.

## Proof of concept

Crash during a write, recover committed state and verify readers retain their snapshots.

## Related proposals

This project covers the scope proposed under `atto-mvcc-db.atto`.

## Status

This repository currently documents the proposed scope.

<!-- atto-poc-roadmap-v1 -->
## Implementation roadmap

Proposed work, not verified functionality. Preserve existing evidence and holds.

**First executable demo:** Insert records, query by index and restore after simulated torn write.

### Architecture
- page store
- index
- transaction log
- recovery engine

Use typed operations, explicit state ownership, bounded queues and replaceable I/O adapters.

### Milestones
1. Define state, operations, errors, package entry point and deterministic reference fixture.
2. Implement the components above and compare the demo against the reference.
3. Add applicable concurrency, cancellation, backpressure, resource bounds and negative tests.
4. Add applicable persistence and networking; exercise interruption, duplication and recovery.
5. Check domain invariants through property tests and bounded model checking or SMT where appropriate; record assumptions and counterexamples.
6. Qualify real guest execution and benchmark throughput, p50/p95/p99 latency, peak memory and allocations on pinned workloads.

### Acceptance
- Atomic commit; index and durable log agree.
- Distinguish planned, implemented, executed, host-only, unsupported and NOT_EXECUTED; zero-step CI is not evidence.
- Test applicable Java, Rust, LLVM, Forge, Cranelift, .NET, WASM and JS independently. AOT/zero guest GC are targets where supported; pin source/compiler SHAs and runner receipts.
- Keep reproducible fixtures and report compiler/runtime/library gaps upstream.

Layout: `src/` domain/adapters, `tests/` fixtures, `formal/` models, `bench/` workloads, `docs/` evidence. See [spec](https://github.com/atto-lang/atto-spec) and [POC conformance](https://github.com/atto-poc/atto-poc-conformance).
<!-- /atto-poc-roadmap-v1 -->

<!-- atto-poc-implementation-v2 -->
## Detailed implementation design (proposed)

**Components:** Page store, B-tree, transaction manager, write-ahead journal. Use explicit owners and bounded typed messages.

### Algorithm and implementation order
Start with ordered in-memory index, then fixed-size pages and checksummed WAL; journal commit before publishing durable state, recover committed records only; bound page cache.

### Executable acceptance workload
Run 1000 seeded key/value operations against map oracle; inject crash at each write boundary and verify recovered committed prefix.

### Formal obligations
B-tree ordering, transaction atomicity and recovery equivalence under documented storage assumptions. Record model scope, assumptions and counterexamples; model-only evidence is not guest evidence.

### Performance experiment
Reads/writes/sec, fsync p99, cache hit rate and file size. Pin workload and source/compiler SHAs; record actual runner, allocation and peak memory.

### Delivery gates
1. Deterministic Atto fixture and independent oracle with negative cases.
2. Real guest integration, bounded-resource and interruption tests.
3. Formal checks and applicable backend parity; AOT and zero-guest-GC require measured evidence. Zero-step CI is NOT_EXECUTED.
<!-- /atto-poc-implementation-v2 -->
