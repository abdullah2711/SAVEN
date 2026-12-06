VERDICT: ACCEPT

WHY: R4 closes the associated-login endpoint finding in `e4736a5`. Read and write reachability now includes the connected login, and a separate gate violation rejects direct relation or column authority on tenant-reachable children and views outside the application schemas.

Recorded from date: 2026-12-06 17:25 PKT (+0500).
Delivery commit: `8300195434096fbcddacb992463718b22b65f947` on `opencode/pivot-008-rls-coverage`.
Implementation lineage: `f720a7a2987533231ec65770223392cbb2646577` and `7781b0e0edd0b5ef2cf43c9a7a8c41c4eb007094`, following R3 `cd29914b`. Declared base: `testing-1 @ fae227b`.
Worktree: `/home/esc/saven/wt-rev-pivot-008-r4`.
Delivery: `docs/contractor/deliveries/PIVOT-008-rls-coverage.md`.
Prior review: [PIVOT-008 R3](PIVOT-008-R3-rls-coverage.md), `e4736a5`.
MERGE RISK: HIGH / Tier 1 — required database security gate.
ROUTING: Queue for a human Business Merge Request. Preserve prerequisite integration and rebase the dependent slice after PIVOT-008 integrates. Human approval is required for merge.

## Finding dispositions

| Finding | Disposition |
| --- | --- |
| 1 — installed contract | Prior acceptance retained within the manifest and reviewed program-body bindings. |
| 2 — canonical policy and behavioral evidence | Prior closure retained, including exact membership targets and the normal isolation assertion under healthy, weakened and restored policy. |
| 3 — effective authority | R4 residual closed. Direct login grants on reachable relations and columns produce `LOGIN_DIRECT_REACHABLE_PRIVILEGE` independently of the endpoint's policy outcome. Existing covered-schema checks remain in place. The new relation check includes TRUNCATE, REFERENCES and TRIGGER alongside data operations. |
| 4 — child and transitive access | R4 residual closed. Login relation and column ACLs feed the same read and write endpoint profiles as class-role ACLs. Read endpoints seed view ancestry, and child commands retain the normalized policy operation codes. |
| 5 — owner granularity, ACL and protocol | Prior acceptance retained within the reviewed release profile. |
| 6 — owned cleanup | Prior closure retained. The runner is unchanged in R4. |

The new focused test asserts child and view diagnostics for direct login access, including column SELECT, relation INSERT, column UPDATE and relation TRUNCATE. Its separate NOINHERIT login observes one own and one foreign fixture row under the unsafe policy. The actual CLI must exit nonzero with both the direct-privilege and unsafe-child diagnostics, and both rows must remain after the read. Following cleanup, the class-role-only canonical child control sees two own rows and zero foreign rows through normal SET ROLE, and the CLI must exit zero. The prior security-invoker and runtime-role controls remain.

## Evidence and limits

Reviewer checked the exact R4 delta. The SQL, database README and focused tests are within TOUCH. The other two changes are the contractor delivery and checkpoint records. The worker's rerun commit `f9a9868` and delivery head have identical database, test, script and workflow files. The JavaScript and manifest check passed for 176 files. The isolated static contract test passed under Node 24.19.0 in a temporary copy with existing workspace dependencies. The delivery checkout lacked the local `pg` dependency.

Worker reports all three DONE WHEN commands passing, 7/7 focused tests and 122/122 dependent tests on disposable loopback PostgreSQL 18.6 and Node 24.19.0. PostgreSQL execution is worker evidence. The earlier timing-sensitive PIVOT-007 failure remains disclosed and its cause is unconfirmed. GitHub-hosted execution and branch protection remain unverified.

This review covers the bounded reachable endpoint and installed policy contract. Prior limits on database and tablespace ownership, exhaustive default ACLs, role settings and arbitrary procedural paths still apply. Applied migration payloads, runtime grants, D-016 and D-018 are unchanged. SQLite remains the production path.

Can a client-supplied header, query param, or body value influence tenant_id or user_id?

R4 adds no request identity source. It checks authority attached to the connected database principal and preserves the existing tenant context and authorized role-switch path.

EXTENSIBILITY: no new business enums, cross-module dependencies or one-way architecture decisions. The added privilege lists describe the existing PostgreSQL ACL surface.
