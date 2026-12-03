# Binding domain architecture — 3 December 2026

Status: owner-approved target architecture. **Not migrated or deployed.** Current endpoints remain
operational and untouched until a separately authorized migration and cutover.

## Decision

| Portal | Approved target | Responsibility |
|---|---|---|
| SAVEN Core | `https://app.saven.economicsystems.cc` | Customer accounting, financial management, reports and related operational modules |
| SAVEN Studio | `https://studio.saven.economicsystems.cc` | Studio runtime, builder, catalogue and Economic Systems Publisher |
| Platform operations | `https://ops.saven.economicsystems.cc` | Economic Systems administration of Core and Studio |

`studio.saven.economicsystems.cc` contains both Studio and Publisher because Publisher is a Studio
capability, not a fourth product portal. `ops.saven.economicsystems.cc` administers both products
but contains no AI assistant and no duplicated application builder.

The 14 November target `app.economicsystems.cc` + `ops.economicsystems.cc` is superseded as the
**target**. It remains the **current deployed state**:

| Context | Current deployed endpoint | Status |
|---|---|---|
| Core/customer application | `https://app.economicsystems.cc` | Operational; retain |
| Administration/operations | `https://ops.economicsystems.cc` | Operational; retain |
| Testing | `https://saventesting.economicsystems.cc` | Retain synthetic review context |

No DNS, TLS, tunnel, container, session, service or data change is authorized by this frontend
assignment. Do not describe the target hosts as live.

## Routing and product contexts

- Core routes remain under `/` on the Core origin.
- Studio runtime, builder, catalogue, Publisher and Studio AI remain under `/studio/` in the
  design preview and on the Studio target origin in production.
- Ops routes remain under `/operator/` in the design preview and on the Ops target origin.
- `/subscriptions/` is a legacy design-preview alias to Ops commercial records; it is not a fourth
  product portal or a production URL requirement.
- Shared business identity does not mean a shared session cookie. Each portal origin has its own
  host-only session. No `.saven.economicsystems.cc` domain cookie is permitted.

## Authentication requirements

| Context | Realm / audience | Session |
|---|---|---|
| Core | Business/customer realm, Core product audience | Host-only cookie on `app.saven.economicsystems.cc` |
| Studio | Business/customer identity context, Studio product audience | Separate host-only cookie on `studio.saven.economicsystems.cc` |
| Ops | Operator realm, platform-operations audience | Separate host-only Strict cookie on `ops.saven.economicsystems.cc` |

- One identity may hold memberships in several businesses and may access Core, Studio or both.
- Product entitlement, business membership, application role, financial permission, resource scope,
  field restriction and AI seat are independently evaluated.
- Core or Studio authorization never creates operator authority. Operator authorization never
  grants customer records without a named, scoped, expiring customer-approved grant.
- Publisher/application ownership never grants access to customer business records.
- Exact Origin/CSRF/CORS checks are enforced per origin and service audience.
- A shared identity provider may authenticate the person, but each origin creates and verifies its
  own host-only session. There is no cross-subdomain cookie and no path/port-only isolation claim.
- Migration requires a deliberate re-authentication/session cutover; existing sessions must not be
  silently promoted to another origin.

## Current implementation boundary

The deployed native runtime currently accepts a customer application origin and an operator
administration origin. That two-origin implementation remains the current deployment and is not
being changed under this frontend assignment. The approved target adds a third Studio origin and a
Studio product audience while retaining separate host-only sessions and shared business identity.
A future authorized migration must extend origin routing, session audiences, CSRF/CORS and
authorization configuration together; it must not simply point the Studio host at the Core cookie
or expose operator routes there. Until then, the `/studio/` preview and current tunneled endpoints
are demonstration/current-deployment contexts only.

## Migration gates

A separately authorized migration must include:

1. Owner authorization and deployment window.
2. DNS and TLS verification for all three target hosts.
3. Confirm existing endpoints, tunnel and services remain available or have an approved transition.
4. Exact-origin routing, host-only cookies, CSRF, CORS and service audiences.
5. Identity provider, business membership, product entitlement and operator-realm migration plan.
6. Studio product audience, application roles and Publisher authority review.
7. Backup and independent restore evidence for control, tenant and object data.
8. Session re-authentication and rollback plan.
9. Route, cookie, authorization, support-grant and audit verification.
10. Independent acceptance before cutover.

No production migration, DNS change, certificate change, tunnel change or data cutover is
authorized by the frontend assignment.

## Historical decisions retained

- **13 November 2026:** `app.saven.economicsystems.cc` and
  `operator.saven.economicsystems.cc` were proposed. The 3 December target replaces
  `operator.saven` with `studio.saven` and `ops.saven`.
- **14 November 2026:** `app.economicsystems.cc` and `ops.economicsystems.cc` were selected as the
  operational Cloud targets after nested-host TLS issues. They remain historical/current deployment,
  not the approved target architecture.
- All host-only session, exact-origin, no-shared-cookie and independent-authorization requirements
  remain in force.

## Machine-readable and related records

- `contracts/origins-v1.json` version 2
- `contracts/runtime-hosting-v1.json` version 2
- `contracts/platform-portals-v1.json`
- `contracts/frontend-command-contract-v1.json` version 32
- `deployment/profiles.v2.json`
- `src/auth/README.md`
- `docs/39-ui-first-brand-and-origin-revision.md`
- `docs/43-native-domain-and-recovery-continuation.md`
- `docs/design/EXPANDED-PLATFORM-2026-12-03.md`
