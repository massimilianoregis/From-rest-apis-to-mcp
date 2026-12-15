# Incremental release gates

1. Local read: install exact dependencies, type-check, execute tests and MCP smoke. Record runtime and protocol behavior.
2. Curated reads: review API mappings, catalog snapshots, schema drift and result completeness. The example compiler accepts only normalized scalar GET mappings.
3. Remote access: implement a real supported HTTP transport and OAuth provider integration. Verify issuer, audience, tenant, resource policy and concurrency. Keep remote exposure disabled until the tests pass.
4. Proposals: build durable domain storage and trusted approval interface. Test that proposal creation is not a reservation.
5. Commitments: bind exact revision, recheck policy and constraints transactionally, reconcile uncertain outcomes by stable identity. Do not enable writes on the basis of the in-memory model.
6. Rollback: disable capabilities without interrupting existing REST clients; reconcile outstanding business effects separately.

CI evidence applies only to the exact commit tested. Before book publication, reconcile the source and dependency versions with the manuscript and publish the verified lockfile and chapter mapping.
