# From REST APIs to MCP

Official companion to *From REST APIs to MCP* by Massimiliano Regis.

FieldOps is a fictional maintenance platform. The runnable local laboratory demonstrates an existing REST service, a curated MCP catalog, deterministic tool contracts, tenant-scoped reads, and a separate proposal/approval/commit domain example. No AI account is needed.

## Quick start

Requires Node.js 24 and npm.

```sh
npm install
npm run check
npm test
npm run smoke
```

The smoke test launches its own disposable REST server on an ephemeral loopback port and invokes the MCP server through stdio. To explore manually, start `npm run fixture` in one terminal and `npm run client` in another.

**Security boundary:** the fixture credentials are public, local-only examples. The scheduler is in-memory and is not exposed as an MCP write tool. Never expose the fixture to the Internet or use it for real appointments. Remote OAuth, durable approval storage, database concurrency constraints, production observability and deployment are separate implementation work.

See [chapter map](docs/chapter-map.md), [architecture](docs/architecture.md) and [migration gates](docs/migration.md).

The book's initial draft refers to SDK 2.4.0; this repository pins 2.5.0 because a packaging defect was reported in 2.4.0 ([upstream issue](https://github.com/modelcontextprotocol/typescript-sdk/issues/3166)). The lockfile and successful CI evidence must be verified before describing the companion as a reproducible release.
