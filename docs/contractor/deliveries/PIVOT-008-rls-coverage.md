# PIVOT-008 delivery — target PG RLS/privilege coverage gate (REVISION R4)

Date: 06 December 2026. Worker A. Status: R4 bounded associated-login correction delivered, awaiting codex re-review. Not merged.

## Identity

- Contract: `docs/contractor/contracts/PIVOT-008-rls-coverage.md`
- Reviews: `719034b` (R0), `3b23f41` (R1), `7dee232` (`docs/contractor/reviews/PIVOT-008-R2-rls-coverage.md`, R2), `e4736a5` (`docs/contractor/reviews/PIVOT-008-R3-rls-coverage.md`, R4 request)
- Base: `testing-1` @ `fae227b`
- Prior implementations: R0 `2bb9dec`/`6ec3efa`; R1 `c6eb6ab`/`80978be`; R2 `f003af7`/`a742bfc`; R3 `cd29914b7b89923ede3a1f85604ebf90f9cb0603`
- R4 implementation: `f720a7a2987533231ec65770223392cbb2646577` (endpoint profile) + `7781b0e0edd0b5ef2cf43c9a7a8c41c4eb007094` (destructive relation/column breadth)
- Branch: `opencode/pivot-008-rls-coverage`; worktree `/home/esc/saven/wt-pivot-008`
- Environment: Node `v24.19.0` (`/home/esc/saven/.tools/node-v24.19.0-linux-x64/bin`), PostgreSQL `18.6`, loopback cluster `127.0.0.1:55435`, `SAVEN_PIVOT_TEST_CLUSTER=1`, admin `esc`, `PGADMIN_DATABASE=postgres`
- Working tree: only untracked `node_modules` (local symlink, not committed)

## Files changed in R4 (within TOUCH)

| File | Change |
| --- | --- |
| `db/postgres/99-ci-rls-coverage.sql` | Associated logins added to the effective read/write endpoint profile; direct login grants on tenant-reachable objects outside the three application schemas refused as `LOGIN_DIRECT_REACHABLE_PRIVILEGE`; reachable column ACLs retain the column name for that diagnostic. |
| `tests/pivot-008-coverage.test.mjs` | New actual-CLI/behavior test: direct login grant on an unsafe cross-schema child, the login observing a seeded foreign row as itself, CLI red, retained rows, write/column and view ancestry coverage, then no-direct-grant canonical `SET ROLE` control green. Static kind manifest updated. |
| `db/postgres/README.md` | Endpoint profile, direct-login reachable violation and behavioral-control wording updated. |

No applied migration bytes, native/reference source, runtime roles, grants or catalog state were changed by the product code.

## Per-finding enumeration (review `e4736a5`, with `7dee232` dispositions retained)

| Finding | Disposition | Evidence in R4 |
| --- | --- | --- |
| 1 — installed contract | **ADDRESSED within declared manifest**; source hashes identify reviewed program bodies, not every payload byte | Kind + 14 normalized program-body bindings unchanged; R3 CLI negatives remain |
| 2 — canonical policies and behavioral evidence | **CLOSED** (per R3 review) | Exact tenant/membership contracts; weak-policy normal assertion red, CLI red, restored green; multi-target membership negative |
| 3 — effective authority | **ADDRESSED** for the associated-login reachable path named by the R3 review; DB/tablespace/default-ACL/role-setting limits remain excluded by scope | Endpoint profile follows `actor_kind IN ('runtime','login')`; direct reachable grants refused; actual login reads the foreign row and CLI exits nonzero |
| 4 — child/transitive paths | **ADDRESSED** for runtime roles and associated logins; procedural function/rule analysis remains excluded by scope | Child command codes, view ancestry and child policy checks now include login endpoints; canonical child `SET ROLE` control green |
| 5 — owner granularity/ACL/protocol | **ADDRESSED within accepted release profile** | Exact owner manifests and accepted protocol validators unchanged in R4 |
| 6 — owned cleanup | **CLOSED — preserved** | Runner unchanged in R4; collision/post-CREATE/residue/unavailable cases remain green |

## Bounded correction 1 — child isolation with one command representation

`runtime_write_endpoints` now emits PostgreSQL command codes (`a/w/d`) with labels only for output; `child_runtime_commands` mixes read (`r`) and write codes without string comparison against uppercase privileges. For every actual child command reachable by a runtime actor, the gate requires:

- `ENABLE` + `FORCE` RLS;
- an exact canonical permissive tenant-isolation policy applicable to the command (canonical normalized `USING` hash `4fb3…`, `WITH CHECK` where the command needs it);
- an exact restrictive tenant-scope partner with the same canonical predicate;
- where a `customer_app` actor has that command, an exact restrictive customer-admission policy with the canonical admission hash `2049…`.

This applies per operation, not by policy existence or substring. `FOR ALL` policies cover every code; operation-specific `FOR INSERT/SELECT` policies cover only their code. A child with both `FOR ALL` policies and true predicates fails; a child with only a `FOR SELECT` contract fails an INSERT grant.

Named outcomes:

- Concrete unsafe profile: child outside `tenant_data`, ENABLE/FORCE RLS, permissive and restrictive `FOR ALL` `USING/WITH CHECK true`, customer INSERT — CLI exits 1: `UNSAFE_PARTITION_WRITE_PATH public.p8_true_live:INSERT`.
- Read-only true-policy child — `UNSAFE_PARTITION_PATH public.p8_true_read:SELECT`.
- Behavior: true-policy child exposes foreign rows (`own 3 / foreign 1`); canonical child gives `own 2 / foreign 0` and CLI exit 0.
- Permitted exact `FOR ALL` canonical child — no violation, CLI green.
- Permitted exact operation-specific `FOR SELECT` child — no violation with SELECT; adding INSERT produces `UNSAFE_PARTITION_WRITE_PATH …:INSERT`.
- Existing no-policy, multi-level and column-only child negatives remain.

## Bounded correction 2 — exact role targets and evidence

`membership_policy_actual` now compares the complete `polroles` array against exactly one accepted role (`auth_service`, `tenant_admission_definer` or PUBLIC); `LIMIT 1` role selection is removed. An expected role plus an extra target resolves to `other` and fails `AUTH_MEMBERSHIP_POLICY_INVALID`; the single-target healthy stack remains green.

Weak-policy evidence, in order:

1. Healthy stack: `assertNoForeignRows` passes (foreign rows 0).
2. Under the weakened nonliteral policy: the **same normal assertion** is run and observed to fail (`foreign rows must remain invisible`); the actual foreign count is then recorded as 1; the actual CLI exits 1 (`POLICY_OPERATION_GAP`/`UNEXPECTED_POLICY`).
3. Restored canonical policies: `assertNoForeignRows` passes again and CLI exits 0.

The exact-hash policy contract is the gate; behavior is supplementary evidence, not a replacement. The report no longer implies behavior alone proves the rejection.

## Bounded correction 3 (R4) — associated login at the actual reachable endpoint

`actors` already contained runtime classes and associated login principals, but
`runtime_read_endpoints` and `runtime_write_endpoints` filtered `actor_kind = 'runtime'`.
A direct grant to a login was therefore invisible to child command/policy evaluation, view
endpoint ancestry and the child-policy enforcement, while the covered-relation direct-login
check only saw relations in `tenant_data`/`auth`/`operator`. A `public` child of a tenant
table could be read by the login as itself without any endpoint check.

The endpoint profile now includes `actor_kind IN ('runtime','login')` for relation and
column read/write grants. This makes child commands, view ancestry and canonical child
policy checks evaluate a direct login path. It does **not** treat the login as the runtime
role or grant it authority: a direct login grant on a tenant-reachable object outside the
three application schemas is independently refused as
`LOGIN_DIRECT_REACHABLE_PRIVILEGE`, with relation and column diagnostics, so runtime
authority must still be assumed through `SET ROLE`. Relation coverage includes
`SELECT`/`INSERT`/`UPDATE`/`DELETE` plus `TRUNCATE`/`REFERENCES`/`TRIGGER`; column coverage
includes `SELECT`/`INSERT`/`UPDATE`/`REFERENCES`. Direct grants on the three covered
schemas keep their existing `LOGIN_DIRECT_COVERED_PRIVILEGE` diagnostic.

Committed test evidence (`PIVOT-008 associated login authority: direct reachable grants fail
closed while SET ROLE stays green`):

- Catalog: direct `SELECT (code)` on a public child → `UNSAFE_PARTITION_PATH …:SELECT` and
  `LOGIN_DIRECT_REACHABLE_PRIVILEGE …code:SELECT`; direct `INSERT` → the write analogue;
  direct `TRUNCATE` → `LOGIN_DIRECT_REACHABLE_PRIVILEGE …:TRUNCATE`; direct `SELECT` on a
  public view whose owner is SUPERUSER/BYPASSRLS → `UNSAFE_VIEW_OWNER` and the direct-login
  violation.
- Committed actual-CLI negative: `public.p8_login_live` inherits `tenant_data.accounts`,
  forced RLS, permissive/restrictive `USING/WITH CHECK true`, direct `SELECT` to the
  fixture's NOINHERIT customer login (not to `customer_app`). The login reads as itself
  (`own 1 / foreign 1`) and the CLI exits nonzero with
  `LOGIN_DIRECT_REACHABLE_PRIVILEGE …public.p8_login_live:SELECT` plus
  `UNSAFE_PARTITION_PATH public.p8_login_live:SELECT`; both seeded rows remain after the read.
- Restoration/control: a canonical child with the exact tenant/scope/admission policies is
  granted to `customer_app` only (no direct login grant); normal `SET ROLE` gives
  `own 2 / foreign 0` and the CLI exits 0. Existing runtime-role child, column, multi-level
  and security-invoker controls remain unchanged.

## Gate evidence (commands after `7781b0e`)

```text
$ node -v
v24.19.0
$ node scripts/check.mjs && node --test tests/pivot-008-coverage.test.mjs && node scripts/check.mjs --postgres
PASS: 176 JavaScript files parsed; package manifest valid.
✔ PIVOT-008 static contract: manifest, effective checks and fail-closed runner wiring
✔ PIVOT-008 installed surface: complete stack passes, empty or single-missing installs fail via CLI
✔ PIVOT-008 effective isolation: per-command catalog gaps and real restricted-login behavior
✔ PIVOT-008 effective authority: column ACLs, operator/auth boundary, EXECUTE allow-list and logins
✔ PIVOT-008 transitive paths, default ACLs, owner excess and installed authority protocol
✔ PIVOT-008 associated login authority: direct reachable grants fail closed while SET ROLE stays green
✔ PIVOT-008 runner failure paths: ownership-tracked cleanup, collision, residue and fail-closed
ℹ tests 7
ℹ pass 7
ℹ fail 0
PASS: 176 JavaScript files parsed; package manifest valid.
PASS: PIVOT-008 RLS/privilege coverage found no violation in 55435; installed authority protocol accepted.
DONE_WHEN_EXIT=0
```

Dependent regressions:

```text
$ node --test tests/pivot-004-rls.test.mjs tests/pivot-005-immutability.test.mjs \
      tests/pivot-006-audit.test.mjs tests/pivot-007-operator-access.test.mjs \
      tests/auth-006-context.test.mjs tests/auth-007-access.test.mjs
ℹ tests 122
ℹ pass 122
ℹ fail 0
```

The gates were run with `/home/esc/saven/.tools/node-v24.19.0-linux-x64/bin` first on
`PATH`; the host default `node` is v22.23.5, under which the auth suites cannot import the
Node 24 `argon2` crypto export. That is an environment-toolchain difference, not a change
in this contract; the recorded gate and regression runs above are Node 24.19.0.

### Independent re-verification (WORKER-A, 06 December 2026)

The R3 review's single bounded correction was re-checked against the pushed tree at
`f9a9868` (`f720a7a` + `7781b0e` implementation, with the two documentation commits).
The three DONE WHEN commands were re-run from a clean working tree with only the untracked
local `node_modules` symlink, `PATH` set to `/home/esc/saven/.tools/node-v24.19.0-linux-x64/bin`,
`PGPORT=55435`, `PGHOST=127.0.0.1`, `PGUSER=esc`, `PGADMIN_DATABASE=postgres` and
`SAVEN_PIVOT_TEST_CLUSTER=1`:

```text
$ node scripts/check.mjs
PASS: 176 JavaScript files parsed; package manifest valid.

$ node --test tests/pivot-008-coverage.test.mjs
✔ ... (7 tests, including "PIVOT-008 associated login authority: direct reachable grants fail closed while SET ROLE stays green")
ℹ tests 7
ℹ pass 7
ℹ fail 0

$ node scripts/check.mjs --postgres
PASS: 176 JavaScript files parsed; package manifest valid.
PASS: PIVOT-008 RLS/privilege coverage found no violation in 55435; installed authority protocol accepted.
$ echo $?
0

$ node --test tests/pivot-004-rls.test.mjs tests/pivot-005-immutability.test.mjs \
      tests/pivot-006-audit.test.mjs tests/pivot-007-operator-access.test.mjs \
      tests/auth-006-context.test.mjs tests/auth-007-access.test.mjs
ℹ tests 122
ℹ pass 122
ℹ fail 0
```

No additional correction was required. The review's counterexample path is covered: the
direct-login grant on a NOINHERIT associated login is visible to the endpoint profile, the
login can observe a seeded foreign row as itself, the CLI refuses with
`LOGIN_DIRECT_REACHABLE_PRIVILEGE` and `UNSAFE_PARTITION_PATH`, the rows are retained, and
the no-direct-grant canonical `SET ROLE` control is green. The previously disclosed
limits, including the PIVOT-007 timing transient and the excluded deployment-hardening
surface, are unchanged and are not claimed as resolved by this re-run.

### Prior transient — exact evidence and hypothesis

The R2 handoff disclosed one first-run failure in `tests/pivot-007-operator-access.test.mjs`:

- Test: `PIVOT-007 adapter refuses post-preflight source-age boundary crossing with a permitted control`
- Failure: `AssertionError` from `assert.rejects` at test line 1799, after the adapter read at `src/operator/support-read.mjs:228`; the awaited promise did not produce the expected rejection.
- Hypothesis: timing-sensitive wall-clock source-age boundary under concurrent suite load in a test that deliberately sleeps past the source-age window; isolated reruns (5/5) and the immediate full rerun (122/122) passed.
- No adapter or retry-to-green change exists in this delta. This remains an out-of-TOUCH potential flake for engineer routing if it recurs; the R4 122/122 run was green.

## Scope and limits (per reviews `e4736a5` / `7dee232`)

- The 14 source hashes bind reviewed program bodies, not every byte of every payload; no signed migration ledger is invented.
- Database/tablespace ownership, exhaustive future default-privilege entries, arbitrary role-setting inventories and procedural analysis of arbitrary functions/rules/triggers are excluded deployment-hardening limits, not silently proven.
- The associated-login path is covered for direct relation/column grants on tenant-reachable endpoints and for the declared runtime class membership. The gate does not model every possible login-only policy combination beyond the canonical public/admission checks; a direct login grant is refused regardless, which is the fail-closed outcome accepted by the review.
- No production/client contact, deployment, cutover, role provisioning or grant change.
- Application-level approval, company/branch, amount and RBAC authority remain outside this gate; auth-side RLS beyond `auth.tenant_membership` is not claimed.
- GitHub-hosted execution and branch protection remain unproved.

## Deviations

1. Child policy validation uses the reviewed canonical expressions/hashes and accepts exact operation-specific policies; any other profile fails closed.
2. Membership target comparison is exact-array; an additional target is a mismatch, not a widened equivalent.
3. Associated logins enter the effective endpoint profile for reachability/policy evaluation, while a direct login grant on a reachable object is also its own violation; this intentionally fails closed instead of proving arbitrary per-login policy equivalence.
4. Test-only runner seams remain from prior rounds; no new runtime grants or applied-byte changes.
5. D-016/D-018 unchanged.
