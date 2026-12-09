# Foundation patches

Template-owned paths uptake changes on purpose. `npm run foundation:drift` reads each line's path and hash.

`src/proxy.ts` `b1cafcc75dc8` — uptake D-103 (PRD-04 deploy prep, 2026-12-08): an added file, no template line changed, ported from countersign D-80 / Truckroll D-82. The path is on drift's owned list, but the template ships no `proxy.ts`; core's `src/core/demo-gate.ts` expects the clone's proxy to call it. It calls core's `gate` through `admit` in uptake-owned `src/lib/demo-access.ts` (exempt: `/api/cron`, `/api/v1/**`). Upstream with countersign's, Truckroll's and Turnstile's: ship a template `proxy.ts`, or take `src/proxy.ts` off the owned list.
