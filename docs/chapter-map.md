# Chapter map

| Chapters | Companion artifact | Scope |
|---|---|---|
| 1–3 | contracts.ts, architecture.md, contract tests | Capability, authority and schemas |
| 4 | fixture.ts, adapter.ts, server.ts, client.ts, smoke.ts | Local read-only MCP laboratory |
| 5 | openapi/fieldops.json, src/openapi-tools.ts, test/generated-tools.test.ts | Constrained OpenAPI 3.1 JSON-to-registered-tool generator; explicit domain adapters |
| 6 | test/catalog-evolution.test.ts | Live enable/disable/remove on legacy in-memory connection; modern subscription design |
| 7 | protected-http.ts, oauth-fixture.ts, protected-http.test.ts, oauth-flow.test.ts, advanced-labs.md | Loopback protected HTTP and OAuth machine grant; production identity pending |
| 8 | fixture.ts, adapter.test.ts | Two local identities and concurrent scoped requests |
| 9 | durable-scheduler.ts, scheduler-tools.ts, durable-scheduler.test.ts, scheduler-tools.test.ts | SQLite commitment; local MCP proposal and commit tools with separate approval |
| 10 | adapter.ts, adapter.test.ts | Composite read and explicit partial result |
| 11 | test/, CI | Contract, stdio and HTTP tests, concurrent writers and process-loss reconciliation; production monitoring design only |
| 12 | migration.md | Release gates and limitations |

No repository code here should be interpreted as a complete production remote deployment. The committed lockfile pins dependencies; consult CI for observed evidence.
