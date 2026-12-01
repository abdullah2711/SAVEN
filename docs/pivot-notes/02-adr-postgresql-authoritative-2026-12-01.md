# ADR 02: PostgreSQL authoritative architecture — 1 December 2026

Status: accepted owner direction for architecture and documentation. It does not authorize
a production database migration, cutover or destructive removal.
Supersedes: the "SQLite is the sole selected next database engine" clause in AGENTS.md and
the SQLite-retirement framing in ADR 01 where they conflict.

## Context

The 1 December 2026 owner amendment adopts PostgreSQL as SAVEN's authoritative database
architecture. Earlier SAVEN versions already contain substantial PostgreSQL schemas,
migrations, RLS/auth controls, native runtime code, recovery scripts and tests. The active
deployed service and the design fixture may still use SQLite or session data; those are
current/historical implementations, not the target authority.

## Decision

- PostgreSQL is the authoritative target for Cloud and Fully Private deployments.
- Tenant isolation, company/branch scoping, exact decimal money, immutable posted records,
  idempotent commands, approval/period controls, audit/outbox and independent reconciliation
  remain mandatory in the PostgreSQL target.
- Existing PostgreSQL code, migrations, RLS policies, tests, data and recovery procedures are
  retained and reviewed, not rebuilt blindly.
- Existing SQLite stores, fixtures, adapters, tests and offline-companion work are retained
  as historical/reference/local-development components. They must not be destructively
  removed merely because PostgreSQL is authoritative.
- The frontend/design assignment does not itself authorize production migration, cutover,
  live data movement, database-engine replacement of a running service, or deletion of any
  existing store.
- Cloud uses shared PostgreSQL tenancy with enforced tenant context/RLS; Fully Private uses an
  isolated customer PostgreSQL installation/database that does not require vendor issuer,
  global customer registry or mandatory Cloudflare connectivity.
- Cloudflare provides ingress/tunnel and optionally approved AI/object storage; the
  authoritative business database and core controls remain on the owner/selected server.
- R2-compatible object storage is accessed through a storage-provider abstraction. Local and
  deterministic adapters remain available for development where external credentials are
  absent.

## Migration and cutover gates

Any authoritative data movement requires, separately:

1. reviewed schema/data mapping and one-way migration with preserved source IDs and history;
2. parity and reconciliation across GL, AR/AP, cash, advances, tax, inventory, assets, WIP,
   payroll and evidence;
3. actionable backup, restore and recovery rehearsal;
4. RLS/tenant-isolation and permission negative tests;
5. explicit owner authorization for the cutover and retirement/decommissioning decision.

Until then, current live components and historical SQLite/PostgreSQL stores remain intact.
No dual-writable authority is introduced without an explicit fencing/cutover design.

## Consequences

- Documentation, backend handover and capability contracts must state PostgreSQL authority.
- Frontend changes remain provider-agnostic; no business rule depends on a specific database
  engine.
- Engineers may use existing PostgreSQL tests and isolated development clusters; they must
  not modify production data or credentials.
- The frontend fixture remains session-only and is not evidence of PostgreSQL persistence or
  production readiness.
