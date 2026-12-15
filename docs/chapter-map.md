# Chapter map

| Chapters | Companion artifact | Scope |
|---|---|---|
| 1–3 | contracts.ts, architecture.md, contract tests | Capability, authority and schemas |
| 4 | fixture.ts, adapter.ts, server.ts, client.ts, smoke.ts | Local read-only MCP laboratory |
| 5 | catalog.ts, catalog.test.ts | Constrained manifest compilation; not a full OpenAPI compiler |
| 6 | server.ts, smoke.ts | Fixed reviewed catalog; optional expanded read catalog |
| 7 | protected-http.ts, oauth-fixture.ts, protected-http.test.ts, oauth-flow.test.ts, advanced-labs.md | Loopback protected HTTP and OAuth machine grant; production identity pending |
| 8 | fixture.ts, adapter.test.ts | Two local identities and concurrent scoped requests |
| 9 | scheduler.ts, durable-scheduler.ts, durable-scheduler.test.ts | In-memory and SQLite approval/commit models; no MCP write exposure |
| 10 | adapter.ts, adapter.test.ts | Composite read and explicit partial result |
| 11 | test/, CI | Contract, stdio and HTTP tests, concurrent writers and process-loss reconciliation; production monitoring design only |
| 12 | migration.md | Release gates and limitations |

No repository code here should be interpreted as a complete production remote deployment. Verify the CI run and pin transitive dependencies before publication.
