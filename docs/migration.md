# Incremental release gates

1. Local read: install exact dependencies, type-check, execute tests and MCP smoke. Record runtime and protocol behavior.
2. Curated reads: review API mappings, catalog snapshots, schema drift and result completeness. The generator registers two reviewed GET mappings from the OpenAPI 3.1 JSON fixture; unsupported constructs fail closed.
3. Remote access: start with the protected loopback HTTP and machine-grant labs, then integrate a production OAuth provider and deployment. Verify issuer, audience, tenant, resource policy and concurrency. Keep remote exposure disabled until the tests pass.
4. Proposals: start with the SQLite domain and local MCP write lab; integrate real domain storage and a trusted approval interface. Test that proposal creation is not a reservation.
5. Commitments: bind exact revision, recheck policy and constraints transactionally, reconcile uncertain outcomes by stable identity. Do not enable real writes solely on the basis of the local in-memory or SQLite models.
6. Rollback: disable capabilities without interrupting existing REST clients; reconcile outstanding business effects separately.

CI evidence applies only to the exact commit tested. Before book publication, reconcile the source and dependency versions with the manuscript and publish the verified lockfile and chapter mapping.
