---
name: project-implementation
description: Implement application changes using the affected service contracts.
---

# Project Implementation

- Inspect source and register actual services/modules before code. [Service skills](../../.agents/skills/app-launchpad/references/services.md).
- Build the accepted vertical slice with shared domain/policy logic. [Build](../../.agents/skills/app-launchpad/references/build.md).
- Add applicable checks and instrumentation. [Testing](../../.agents/skills/app-launchpad/references/testing.md).
- Update the affected instructions or continuation under `skills/` in the same PR. Update `skills/catalog.json` when ownership, entrypoints, checks or the reviewed source revision changes. Capture durable guidance in the skill and current change evidence in its continuation.
- Deliver the change through its issue and PR. [Delivery](../../.agents/skills/app-launchpad/references/github-release.md).
