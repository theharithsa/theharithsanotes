---
name: project-deployment
description: Prepare, execute and verify authorized releases and rollback.
---

# Project Deployment

- Read the service operations context and release impact plan. [Service context](../../.agents/skills/app-launchpad/references/services.md).
- Resolve provider/environment/identity and authorization. [Boundaries](../../.agents/skills/app-launchpad/references/safety.md).
- Follow current-head checks, immutable delivery and rollback steps. [Release procedure](../../.agents/skills/app-launchpad/references/github-release.md).
- Record source/deployment/runtime states separately. [Evidence](../../.agents/skills/app-launchpad/references/evidence.md).

## Cost policy for The Harithsa Notes

- Keep total Firebase Hosting storage below 1 GB, including live, preview, and retained releases. Verify the existing total and the proposed upload before releasing. Keep artwork masters, ZIPs, and rollback bundles only in the Git-ignored `archives/` directory. Exclude that directory from container contexts and Hosting deploys.
- Stage from a clean, reviewed SHA with Node.js 24 and `node scripts/stage-firebase-release.mjs live|preview <full Git SHA>`. Follow the [Firebase release runbook](../../docs/firebase-only-migration.md#stage-and-release). Send fingerprinted public artwork and soundtrack files to Firebase Storage. Verify transfer costs and keep the one-day Functions build artifact cleanup policy.
- Aim for zero incremental deployment cost. Treat included credits as a discount on usage. Verify the free allowance before choosing hosted build compute, storage, or transfer. Ask the owner before introducing a paid dependency or raising a resource limit.
- Deploy the staged Function, verify its ready managed revision, then publish with the staged `firebase.hosting.json` so Hosting pins that revision without rebuilding it. The managed Functions build uses Cloud Build and Artifact Registry. Record the [provider receipts](../../docs/cms-observability.md#trusted-ci-reports) while the active Function still points to its build. Confirm cleanup and Grail receipt.
- Keep the Functions minimum instance count at zero. Preserve publishing and invitation-only reading. Keep a verified private-aware rollback bundle with its matching client assets and confirm the Hosting pin before restoring it.
- Track Firebase Hosting downloads, Firestore, Cloud Storage, Cloud Run, and telemetry separately. Measure requests and bytes before changing media delivery. Budget alerts report spend without stopping it. See the [CMS architecture](../../docs/cms-architecture.md) for the current runtime and release steps.
- Treat Firebase Hosting totals as the billing source and Cloud Run logs as origin traffic only. Check whether Hosting request logs existed in the incident window before assigning bytes to a URL. Use local fixtures for image and repeated browser checks, then run a small live smoke test. Prefer existing CMS 400/800/1600 px variants and reserve full-size downloads for large displays or explicit gallery viewing. Cache public static artwork by path and preserve private media authorization and `no-store`.
