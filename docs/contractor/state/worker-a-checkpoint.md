# WORKER-A checkpoint — PIVOT-008 R4 associated-login correction delivered, awaiting re-review

Date: 06 December 2026. Round-end checkpoint. Not merged.

## Exact contract and reviews

- Contract: `docs/contractor/contracts/PIVOT-008-rls-coverage.md`
- Reviews: `719034b` (R0), `3b23f41` (R1), `7dee232` (R2), `e4736a5`
  (`docs/contractor/reviews/PIVOT-008-R3-rls-coverage.md`, R4 request).
- Base `testing-1` @ `fae227b`; branch `opencode/pivot-008-rls-coverage` @
  `/home/esc/saven/wt-pivot-008`.
- Prior implementations: R0 `2bb9dec`/`6ec3efa`; R1 `c6eb6ab`/`80978be`; R2
  `f003af7`/`a742bfc`; R3 `cd29914b7b89923ede3a1f85604ebf90f9cb0603`.
- R4 implementation: `f720a7a2987533231ec65770223392cbb2646577` + `7781b0e0edd0b5ef2cf43c9a7a8c41c4eb007094`.
- TOUCH: `db/postgres/99-ci-rls-coverage.sql`, `scripts/verify-pg-rls.mjs`,
  `scripts/check.mjs`, `.github/workflows/postgres-pivot.yml`,
  `tests/pivot-008-coverage.test.mjs`, `db/postgres/README.md`.
- Delivery report: `docs/contractor/deliveries/PIVOT-008-rls-coverage.md`.
- Environment: Node `v24.19.0` (`/home/esc/saven/.tools/node-v24.19.0-linux-x64/bin`),
  PostgreSQL `18.6`, loopback cluster `55435`, `SAVEN_PIVOT_TEST_CLUSTER=1`.

## Review findings — per-finding enumeration (R3 review `e4736a5`)

| # | Finding | Status | Named test / control |
| --- | --- | --- | --- |
| 1 | Installed contract | **ADDRESSED within declared manifest**; source-hash residual disclosed | `PIVOT-008 installed surface: complete stack passes, empty or single-missing installs fail via CLI` |
| 2 | Effective policy/evidence | **CLOSED** (R3 review) | `PIVOT-008 effective isolation: per-command catalog gaps and real restricted-login behavior` — weak-policy normal assertion red, CLI red, restored green; multi-target membership negative |
| 3 | Effective authority | **ADDRESSED** for the associated-login reachable path; DB/tablespace/default-ACL/role-setting limits excluded | `PIVOT-008 associated login authority: direct reachable grants fail closed while SET ROLE stays green` |
| 4 | Child/transitive paths | **ADDRESSED** for runtime roles and associated logins; procedural analysis excluded | same test — login endpoint in child command/policy and view ancestry; direct login grant refused; canonical SET ROLE control green |
| 5 | Owner granularity/ACL/protocol | **ADDRESSED within accepted release profile** | existing owner/protocol cases retained |
| 6 | Owned cleanup | **CLOSED — preserved** | `PIVOT-008 runner failure paths…` |

## Bounded correction — evidence

1. **Endpoint profile follows the connected principal.** `runtime_read_endpoints` and
   `runtime_write_endpoints` now include `actor_kind IN ('runtime','login')` for relation
   and column grants, so child commands, view ancestry and child policy checks evaluate a
   direct login path.
2. **Direct login authority fails closed.** A direct login grant on a tenant-reachable
   object outside `tenant_data`/`auth`/`operator` is
   `LOGIN_DIRECT_REACHABLE_PRIVILEGE` (relation and column), preserving the rule that
   runtime authority must be assumed through `SET ROLE`. Relation coverage includes
   `SELECT`/`INSERT`/`UPDATE`/`DELETE` plus `TRUNCATE`/`REFERENCES`/`TRIGGER`; column
   coverage includes `SELECT`/`INSERT`/`UPDATE`/`REFERENCES`. Covered-schema direct grants
   keep `LOGIN_DIRECT_COVERED_PRIVILEGE`.
3. **Behavioral/CLI evidence.** Committed `public.p8_login_live` child, forced RLS, true
   permissive/restrictive policies, direct `SELECT` to the NOINHERIT customer login: the
   login reads as itself (`own 1 / foreign 1`), CLI exits nonzero with
   `LOGIN_DIRECT_REACHABLE_PRIVILEGE` and `UNSAFE_PARTITION_PATH`, and both rows remain.
   Column and write child grants and a public view are covered. Restoration: canonical
   child granted to `customer_app` only, normal `SET ROLE` gives `own 2 / foreign 0`, CLI
   exit 0. Existing runtime-role and security-invoker cases unchanged.

## Gate evidence

- `node scripts/check.mjs` → `PASS: 176 JavaScript files parsed; package manifest valid.`
- `node --test tests/pivot-008-coverage.test.mjs` → **7/7** pass, 0 fail.
- `node scripts/check.mjs --postgres` → `PASS: PIVOT-008 RLS/privilege coverage found no violation in 55435; installed authority protocol accepted.`
- `DONE_WHEN_EXIT=0`.
- Regression `pivot-004/005/006/007` + `auth-006/007` → **122/122** pass under Node 24.19.0.
- Re-verified independently on 06 December 2026 from pushed tree `f9a9868`: static check
  pass, focused suite **7/7**, `--postgres` exit 0, regressions **122/122**; no remaining
  correction identified against the R3 review's single bounded request.
- Host default `node` is v22.23.5; the auth suites fail there on the Node 24 `argon2`
  crypto export. Gates were run with the Node 24.19.0 toolchain path above; this is an
  environment difference, not a contract change. Prior PIVOT-007 timing transient did not
  recur.

## Where I stopped

R4 delivered and pushed; not merged. No known failing test in this contract. Residual
limits are the review's bounded-scope exclusions, not silently proven. Process artifacts
outside TOUCH: this checkpoint and the delivery report (protocol steps 5–6).

D-016/D-018 unchanged: no allocator, mapping incarnation, IAM flow or legacy event was
created, reused or renumbered; the gate is read-only.

## Exact next step

1. Codex re-reviews implementation `7781b0e` against the R3 review's associated-login
   correction.
2. Dispatcher relays any remaining findings; fixes stay on this branch.
3. No merge without the human-approved dispatcher command.
