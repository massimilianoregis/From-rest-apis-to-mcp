# Advanced laboratories

Run from the repository root with Node.js 24:

```sh
npm ci
npm run check
npm test
npm run smoke
```

## Chapter 7: protected HTTP

`src/protected-http.ts` uses the SDK's request-oriented MCP HTTP handler on a real loopback socket. The test issuer supplies controlled introspection records for opaque random access tokens. The direct-token test exercises precise denial cases. A separate disposable OAuth fixture implements authorization-server metadata and the client_credentials token endpoint; the SDK ClientCredentialsProvider discovers the issuer and requests a resource-bound token. Every request checks issuer, resource audience, expiry and scope; a revoked token is rejected. Resource metadata and Bearer challenges demonstrate the resource-server side of OAuth. Origin and Host checks restrict the local lab.

The test uses the real MCP client and verifies two identities with concurrent requests. Downstream REST credentials are separate fixture credentials. This is **not** a full OAuth authorization server, browser login, token exchange, PKCE or production identity provider. The machine-only fixture includes an authorization endpoint URL because the pinned SDK metadata parser requires it; that endpoint explicitly rejects browser authorization requests. The direct-token test uses an illustrative issuer URL, while the machine grant runs against the actual loopback fixture. Replace the fixture with a standards-compliant provider, actual metadata and token verification/introspection, TLS, per-actor downstream authorization, revocation policy and production deployment controls before any remote exposure. The loopback server is deliberately not exposed publicly.

## Chapters 9 and 11: durable scheduling

`src/durable-scheduler.ts` uses Node's built-in SQLite with WAL, foreign keys, synchronous FULL, a busy timeout, unique commitment identity, and BEGIN IMMEDIATE transactions. The domain owns proposals, approval and reservations. Approval and slot constraints are rechecked inside the writer transaction. The overlap query is safe against cooperating SQLite writers that all use this boundary; it is not a database exclusion constraint for arbitrary external writers.

Tests close and reopen the database to recover an approved proposal and committed receipt, and launch two separate Node processes that attempt overlapping reservations. Only one should commit. The losing operation is rejected, and retrying the winning proposal returns its receipt. A separate process-loss test exits after commitment but before emitting the receipt and reconciles the result using the durable proposal identity. This is a local scheduling model; there is no external notification, distributed database, production credential, trusted approval UI or remotely exposed write tool. The example uses a deterministic eligibility function, not an actual engineer directory. Protect the file and ensure all writes use the domain transaction.

See the exact CI run for observed evidence; do not treat proposed production gates as passed tests.
