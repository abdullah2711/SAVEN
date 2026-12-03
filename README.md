# SA7EN

SA7EN (repository: SAVEN), pronounced **seven**, is Economic Systems Consulting's ERP with connected accounting and controlled AI.

## Continue in Codex CLI

Start with [CURRENT_HANDOFF.md](docs/CURRENT_HANDOFF.md), the [CLI/engineer process](docs/51-codex-cli-and-engineer-operating-model.md), [latest scope revision](docs/50-accounting-dashboard-and-mvp1-revision.md) and [skill/AI configuration](docs/52-project-skills-and-ai-configuration.md). The current checkpoint contains unfinished Accounting dashboard/register work and project-local skills; it is not a deployed or client-ready MVP. Main represents the prior reviewed live release. Model keys and deployment credentials are deliberately excluded.

For a fresh local UI with disposable synthetic books, run `npm run native:preview`; the CLI guide provides the public fixture sign-in. It uses a fresh OS-temp directory and never connects production or hosted AI.

## Governing specification and current evidence

The [consolidated owner mandate v2.3](docs/sources/SAVEN-mandate-v2.3.md) and [agent handoff](docs/sources/SAVEN-agent-handoff-v2.3.md) supersede conflicts. The full [v2 baseline](docs/sources/SAVEN-mandate-v2.md) retains nonconflicting scope. Read the [current reconciliation](docs/35-native-sqlite-local-first-v2.3.md), [ADRs](docs/07-architecture-decisions.md) and [checkpoint](docs/BUILD_STATE.md) before continuing.

The active app.economicsystems.cc and ops.economicsystems.cc services use native SQLite on the owner server, with Cloudflare DNS/TLS/tunnel only. The retained reference API still uses PostgreSQL schema13. Schema14 line invoices/basic taxes/defaults passed source contracts but have not been activated on the server. Preserve this working reference until SQLite equivalence, financial/security reconciliation and authorized migration gates pass. No D1 fallback writer is configured.

The v2.3 target has exactly two commercial models: SAVEN Cloud and Fully Private, both with native SQLite controls and business databases. D1 and PostgreSQL are not new-code targets. Cloudflare hosting and object storage are replaceable adapters. Offline is a restricted synchronized companion, not another hosting tier. No customer-supplied database can attach to shared SaaS; no accounting-firm or reseller hosting is offered.

## Archived testing frontend

The frozen [testing frontend source](archive/saventesting-20261114/public/index.html) preserves the earlier synthetic catalog. Its existing deployment is retained; it is not an actively developed application. Working software is public/live and src/local. It contains synthetic data, explicit simulations, global search and priority module examples. Specification briefs, interactive drafts, existing partial implementation and owner design approval are separate. It cannot call business APIs; it is not the working ERP or an offline client. Owner approval is still required.

Run the frontend locally with Node24:

```sh
npm run ui
```

The earlier synthetic preview is frozen historical review material. For the working native application and QA prerequisites, follow docs51 and inspect scripts/native-server.mjs. Do not infer active financial functionality from the archived catalog.

## Verify and reproduce

```sh
npm ci --ignore-scripts
python tools/build_feature_catalog.py
python tools/build_design_library.py
node scripts/check.mjs
node --test tests/*.test.mjs
python tools/validate_plan.py
```

[Screen inventory](docs/ui-screen-inventory.json), [typed design contracts](docs/workflow-contracts-v1.json), [PG reference inventory](docs/postgres-reference-inventory.json) and [technical contracts](docs/27-deployment-models-and-portability.md) are reproducible review artifacts. Mapping a requirement does not implement or approve it. The SQLite BI script is an in-memory synthetic feasibility test, not a tenant port or production reporting engine.

All work enters `testing-1`. Main and production require explicit owner authorization. Do not run irreversible business migrations, replace current financial services or claim private/fleet/offline deployment without their evidence gates. No secrets, customer records, private credentials or dumps belong in Git.

SAVEN is proprietary. Publication does not grant a software licence. Cloudflare target configuration and existing PostgreSQL deployment scripts are testing-specific references, not a turnkey private installer.

## Local native foundation proof

Run `node scripts/native-demo.mjs` for an isolated synthetic SQLite company, durable command, balanced journal and independently opened backup. It uses separate native identity, commerce, fleet, jobs and tenant files in an ignored QA directory. It is a developer harness, not an authenticated ERP service and not connected to design screens. Existing PostgreSQL routes remain separate. See [implementation evidence and limits](docs/38-native-foundation-verification-v2.3.md).

The private monthly certificate proof uses ephemeral test keys, signed challenges and acceptance receipts. Commercial grace, cutoff, emergency and seat policies remain unapproved. No vendor private key is committed or included in the private foundation allowlist.

## Current frontend and domains

The main testing URL now serves the SA7EN frontend. The previous public interface is retained under reference/legacy-ui for regression/source continuity. /design/ redirects to root. All displayed records and posting workflows remain clearly labelled samples. Projects and CRM are separate. Frontend completion precedes further backend feature work, module by module; offline implementation follows infrastructure while synchronization contracts remain required.

Approved target architecture (3 December 2026): SAVEN Core at https://app.saven.economicsystems.cc , SAVEN Studio and Publisher at https://studio.saven.economicsystems.cc , and platform operations for both products at https://ops.saven.economicsystems.cc . Current deployed endpoints https://app.economicsystems.cc and https://ops.economicsystems.cc remain operational and must not be changed until a separately authorized migration and cutover. Core and Studio share business identity but use separate host-only sessions on their own origins; Ops uses the operator realm. No shared cross-subdomain cookie. Fully Private also requires separate configured application, Studio and local-administration origins; vendor issuer/global billing remain excluded. See [domain architecture](docs/design/DOMAIN-ARCHITECTURE-2026-12-03.md), [owner UI/domain revision](docs/39-ui-first-brand-and-origin-revision.md), [module completion gates](docs/40-frontend-module-completion-plan.md) and [origin contract](contracts/origins-v1.json). The target domains are not a claim of production deployment. Same-origin testing walkthroughs are not domain security isolation.
