# FieldOps architecture

Host / MCP client → reviewed MCP catalog → schemas and adapter → authoritative REST service.

The local lab uses fixed, intentionally public credentials on loopback. The REST fixture derives its tenant from the credential and scopes asset and ticket lookups. The adapter uses a fixed loopback origin, rejects redirects, bounds response size, validates result shape and projects only allowed fields. It never accepts a caller-selected tenant or network address.

The production remote design requires OAuth resource metadata, validation of issuer/audience/expiry and scope, and separately acquired downstream credentials. Never forward a token meant for MCP to another audience. Use a verified per-request principal, domain-owned resource authorization, TLS, configured origin validation, rate limits and audit controls. These are requirements, not implemented production features.

The scheduler model illustrates a canonical immutable proposal, separate approver, current availability checks and replay of the original receipt. It is synchronous, in-memory and single-process: real concurrency, durable storage, transactional reservation, revocation and reconciliation require a real scheduler and tests. The model is deliberately not registered as an MCP write tool.

Protect logs, trace context and audit data; use low-cardinality outcome metrics, no credentials or ticket bodies in telemetry. An empty successful query, incomplete evidence, and unavailable service must be distinguishable.
