# Advanced laboratories

Run from the repository root with Node.js 24:

```sh
npm ci
npm run check
npm test
npm run smoke
```

## Chapter 7: protected HTTP

`src/protected-http.ts` uses the SDK's request-oriented MCP HTTP handler on a real loopback socket. The test issuer issues opaque random tokens in-process and supplies controlled introspection records. Every request checks issuer, resource audience, expiry and scope; a revoked token is rejected. Resource metadata and Bearer challenges demonstrate the resource-server side of OAuth. Origin and Host checks restrict the local lab.

The test uses the real MCP client and verifies two identities with concurrent requests. Downstream REST credentials are separate fixture credentials. This is **not** a full OAuth authorization server, browser login, token exchange, PKCE or production identity provider. The issuer URL is illustrative; there is no real authorization endpoint. Replace the fixture with a standards-compliant provider, actual metadata and token verification/introspection, TLS, per-actor downstream authorization, revocation policy and production deployment controls before any remote exposure. The loopback server is deliberately not exposed publicly.

## Chapters 9 and 11: durable scheduling

`src/durable-scheduler.ts` uses Node's built-in SQLite with WAL, foreign keys, synchronous FULL, a busy timeout, unique commitment identity, and BEGIN IMMEDIATE transactions. The domain owns proposals, approval and reservations. Approval and slot constraints are rechecked inside the writer transaction. The overlap query is safe against cooperating SQLite writers that all use this boundary; it is not a database exclusion constraint for arbitrary external writers.

Tests close and reopen the database to recover an approved proposal and committed receipt, and launch two separate Node processes that attempt overlapping reservations. Only one should commit. The losing operation is rejected, and retrying the winning proposal returns its receipt. This is a local scheduling model; there is no external notification, distributed database, production credential, trusted approval UI or remotely exposed write tool. The example uses a deterministic eligibility function, not an actual engineer directory. Protect the file and ensure all writes use the domain transaction.

See the exact CI run for observed evidence; do not treat proposed production gates as passed tests.
