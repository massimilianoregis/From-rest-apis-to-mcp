# FieldOps architecture

Host / MCP client → reviewed MCP catalog → schemas and adapter → authoritative REST service.

The local lab uses fixed, intentionally public credentials on loopback. The REST fixture derives its tenant from the credential and scopes asset and ticket lookups. The adapter uses a fixed loopback origin, rejects redirects, bounds response size, validates result shape and projects only allowed fields. It never accepts a caller-selected tenant or network address.

The protected HTTP lab adds OAuth resource metadata, a disposable machine-grant issuer, checks of issuer/audience/expiry/scope on each request, and separate downstream fixture credentials. It runs only on loopback. Never forward a token meant for MCP to another audience. A production deployment must replace the fixture with a real authorization provider, use verified per-actor authority, TLS, configured origin validation, rate limits and audit controls. End-user login and production provider integration remain outside the lab.

The original scheduler model illustrates a canonical immutable proposal, separate approver, current availability checks and replay of the original receipt in memory. The SQLite model adds durable storage, transactional reservation and a stable receipt across process loss. Its cross-process test exercises cooperating writers through the same domain transaction. The SQLite model is registered in a separate local MCP harness, exposing proposal and commit while the manager's approval stays outside the tool catalog. No write tool is served by the protected HTTP fixture. External side effects, a production eligibility source and a trusted approval UI are separate work.

Protect logs, trace context and audit data; use low-cardinality outcome metrics, no credentials or ticket bodies in telemetry. An empty successful query, incomplete evidence, and unavailable service must be distinguishable.
