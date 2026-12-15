# Chapter map

| Chapters | Companion artifact | Scope |
|---|---|---|
| 1–3 | contracts.ts, architecture.md, contract tests | Capability, authority and schemas |
| 4 | fixture.ts, adapter.ts, server.ts, client.ts, smoke.ts | Local read-only MCP laboratory |
| 5 | catalog.ts, catalog.test.ts | Constrained manifest compilation; not a full OpenAPI compiler |
| 6 | server.ts, smoke.ts | Fixed reviewed catalog; optional expanded read catalog |
| 7 | architecture.md | Remote authorization design; not implemented |
| 8 | fixture.ts, adapter.test.ts | Two local identities and concurrent scoped requests |
| 9 | scheduler.ts, scheduler.test.ts | In-memory domain policy; no MCP write exposure |
| 10 | adapter.ts, adapter.test.ts | Composite read and explicit partial result |
| 11 | test/, CI | Deterministic tests and smoke; production monitoring design only |
| 12 | migration.md | Release gates and limitations |

No repository code here should be interpreted as a complete production remote deployment. Verify the CI run and pin transitive dependencies before publication.
