# Performance Checklist For Diff Review

## Hot Path Signals
- Loop body contains network/database/file I/O.
- Synchronous heavy CPU operation added to request path.
- Repeated allocation in loops (`new RegExp`, `new Date`, large object copies).

## Data Handling
- Repeated `JSON.stringify` / `JSON.parse` in high-frequency branches.
- Full-array transformations where streaming or short-circuiting is possible.
- N+1 access patterns introduced by per-item remote calls.

## Logging
- Debug logs in loops or frequently called handlers.
- Logs serialize large payloads in production path.

## Suggested Refactor Directions
- Batch operations and control concurrency.
- Cache immutable computation results.
- Hoist stable allocations outside loops.
- Replace eager transformations with lazy/partial evaluation where possible.
