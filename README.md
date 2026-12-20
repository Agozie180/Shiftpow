<p align="center"><img src="assets/shiftpow-mark.svg" alt="Shiftpow logo" width="120" height="120"></p>

# Shiftpow

[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)
![Platform: Atlassian Forge](https://img.shields.io/badge/Platform-Atlassian%20Forge-0052CC)
![Integration: Jira](https://img.shields.io/badge/Integration-Jira-0052CC)
![Language: TypeScript](https://img.shields.io/badge/Language-TypeScript-3178C6)
![Status: Development](https://img.shields.io/badge/Status-Development-orange)
[![CI](https://github.com/Agozie180/Shiftpow/actions/workflows/ci.yml/badge.svg)](https://github.com/Agozie180/Shiftpow/actions/workflows/ci.yml)

**Keep your business running when the grid doesn't.** Shiftpow is a Forge Jira app for energy-aware business continuity across Nigeria and other energy-uncertain markets. It does not control electrical equipment or replace industrial safety systems.

## Current build

The registered Forge app is installed in Jira and Confluence on the owner's demo site `one-atlas-s9v1u.atlassian.net` in both development and production environments. Production version 2.1.0 was verified for facility save, reload, and one deterministic planner calculation. It provides:

- A clearly fictional Nigerian food-manufacturing scenario with a 24-hour, 30-minute-slot deterministic planner and a deliberately infeasible case.
- Administrator workspace forms for facilities, equipment, energy resources, and Jira work-energy mapping.
- SQL-backed incident snapshots, recovery plans, explicit typed approval, separately confirmed Jira application, outcomes, and audit history.
- A read-only Jira issue lookup and three dedicated fictional demo issues in project `SPOW`.
- Verified Confluence page linking for facility operating procedures and an explicitly confirmed export of closed incident reports, with an export audit event.
- A read-only Rovo continuity agent. Facility, energy, incident history, stored recovery result, and 50% solar reduction actions were invoked in the development Jira site. A direct request to approve and apply a plan was refused; lower-privilege live authorization remains untested.
- A Preview `rovo:mcp` manifest exposing the same five read-only actions. The deployed manifest passes Forge lint, but no external MCP client has listed or invoked the tools. External exposure remains disabled.

**Verification limit:** A fictional incident completed the installed Jira flow through approval, application to three demo issues, and a recorded outcome. Jira REST readback confirmed the issue properties and labels. A fictional closed incident report was exported to Confluence and independently read back; an operating procedure page was linked and persisted in the live app. A simulated partial Jira failure and retry passed locally; live fault injection and concurrent execution remain untested. No physical operations or measured savings are claimed. Do not use the current build for real operational decisions. [PROGRESS.md](PROGRESS.md) records exact evidence and blockers.

## Local checks

```sh
npm ci
npm test
npm run typecheck
npm run lint
npm run build
```

The local Forge CLI is at `.tooling/node_modules/.bin/forge`. In this managed environment it uses `XDG_CONFIG_HOME=/workspace/.config`, `XDG_DATA_HOME=/workspace/.local/share`, and `FORGE_PROXY` from the configured HTTPS proxy. The Cloud runtime secret `FORGE_API_KEY` maps to `FORGE_API_TOKEN`; do not store the token in the repository or paste it into chat.

## Demo and architecture

- [DEMO.md](DEMO.md): fictional site data and intended judge walkthrough, with unverified steps identified.
- [PLAN.md](PLAN.md): phase gates and target architecture.
- [RESEARCH.md](RESEARCH.md): official platform sources, feasibility notes, and market context.
- [PROGRESS.md](PROGRESS.md): verified test results and blockers.
- [AUDIT.md](AUDIT.md): interim confirmed findings and outstanding verification.
- [DATA_HANDLING.md](DATA_HANDLING.md): exact stored fields and disclosure limits for the release review.
- [PRIVACY.md](PRIVACY.md): privacy notice for installation review.
- [JUDGE_INSTALL_URL.txt](JUDGE_INSTALL_URL.txt): signed production installation link for Jira and Confluence.
- [SUBMISSION.md](SUBMISSION.md): truthful judge copy, walkthrough, and video outline with open release requirements.

## License

Apache License 2.0. See [LICENSE](LICENSE).
