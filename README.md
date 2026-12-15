# From REST APIs to MCP

Official companion to *From REST APIs to MCP* by Massimiliano Regis.

FieldOps is a fictional maintenance platform. The runnable local laboratory demonstrates an existing REST service, a curated MCP catalog, deterministic tool contracts, tenant-scoped reads, a protected HTTP laboratory, and a separate durable proposal/approval/commit domain example. No AI account is needed.

## Quick start

Requires Node.js 24 and npm.

```sh
npm ci
npm run check
npm test
npm run smoke
```

The smoke test launches its own disposable REST server on an ephemeral loopback port and invokes the MCP server through stdio. To explore manually, start `npm run fixture` in one terminal and `npm run client` in another.

**Security boundary:** the fixture credentials are local-only examples. The protected HTTP laboratory uses a disposable OAuth machine credential issuer on loopback; it does not implement end-user login. The persistent SQLite scheduler illustrates transactional approvals and reservations but is not exposed as an MCP write tool. Never expose these fixtures to the Internet or use them for real appointments. Production identity integration, a trusted approval UI, deployment, and operational hardening remain separate work.

See [chapter map](docs/chapter-map.md), [architecture](docs/architecture.md) and [migration gates](docs/migration.md) and [advanced laboratories](docs/advanced-labs.md).

The book's initial draft refers to SDK 2.4.0; this repository pins 2.5.0 because a packaging defect was reported in 2.4.0 ([upstream issue](https://github.com/modelcontextprotocol/typescript-sdk/issues/3166)). The dependency lockfile is committed; CI uses `npm ci` to install it without resolving new versions. See [CI verification](https://github.com/massimilianoregis/From-rest-apis-to-mcp/actions) for the exact revision tested. Both the minimal and expanded read catalogs are exercised through the MCP protocol with two independent laboratory identities.
