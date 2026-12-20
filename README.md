<p align="center"><img src="assets/shiftpow-mark.svg" alt="Shiftpow logo" width="112" height="112"></p>

# Shiftpow

**Keep your business running when the grid doesn't.**

[![CI](https://github.com/Agozie180/Shiftpow/actions/workflows/ci.yml/badge.svg)](https://github.com/Agozie180/Shiftpow/actions/workflows/ci.yml)
[![Apache 2.0](https://img.shields.io/badge/license-Apache%202.0-blue)](LICENSE)
![Atlassian Forge](https://img.shields.io/badge/platform-Atlassian%20Forge-0052CC)
![Jira and Confluence](https://img.shields.io/badge/integrations-Jira%20%2B%20Confluence-0052CC)
![TypeScript](https://img.shields.io/badge/language-TypeScript-3178C6)
![Node.js 22](https://img.shields.io/badge/runtime-Node.js%2022-339933)

When the grid fails, a generator and a battery do not tell a production manager which orders can still ship. Shiftpow connects energy estimates, equipment, and Jira work so the team can compare recovery plans before changing anything. The idea came from the electricity uncertainty faced by businesses across **Nigeria**, and the planning model also applies elsewhere.

Shiftpow is decision support. It does not switch power sources, control equipment, read meters, or replace safety procedures.

## See it in 10 seconds

Already have Shiftpow installed? Open **Jira → Apps → Shiftpow → Demonstration → Calculate recovery**. Switch **Scenario** to **All sources unavailable** and calculate again. The first fictional case produces a schedule; the second refuses an impossible plan. This demonstration does not change Jira.

To install it on a Jira and Confluence site, use the signed [installation link](JUDGE_INSTALL_URL.txt), then open Shiftpow from Jira's Apps menu. Atlassian installation and consent take longer than ten seconds. An administrator is required for the workspace and recovery workflow.

![Two live Shiftpow results: feasible recovery and infeasible shortage](assets/screenshots/recovery-flow.gif)

These are captures from the production Forge app on the fictional demo site, not mockups. Inputs, orders, and costs shown here are fictional.

## What it does

1. **Describe the facility.** Add equipment, circuits, mandatory loads, and manually observed grid, diesel, petrol, gas, solar, or battery resources. Power is measured in kW; available energy is measured in kWh. Observations carry timestamps.
2. **Map the work.** Link Jira issues to equipment, duration, deadlines, dependencies, priority, and delay impact in NGN. Shiftpow checks the mapped issues through Jira.
3. **Report a disruption.** The app freezes the facility, energy observations, and Jira issue versions into an incident snapshot.
4. **Compare recovery options.** A deterministic 48-slot planner covers the next 24 hours in 30-minute steps. It checks source capacity, energy, circuit compatibility, dependencies, startup demand, and mandatory continuous loads. It offers continuity, deadline, and cost objectives. When no schedule meets the hard constraints, it reports infeasibility instead of inventing one.
5. **Approve, apply, and learn.** An authorized human reviews a plan, types an approval confirmation, and separately confirms application to Jira. The app records issue receipts, audit events, and the final outcome. A closed incident can be exported to Confluence after confirmation.

The read-only Rovo agent can retrieve saved energy observations and incidents, compare stored plans, and run a deterministic solar-reduction scenario. It cannot approve or apply Jira changes. The manifest also declares read-only `rovo:mcp` tools; external MCP client execution has **not** been verified. Teamwork Graph integration is **not** implemented.

| Live production capture | What it shows |
| --- | --- |
| ![Saved fictional facility](assets/screenshots/workspace.jpg) | A persisted fictional facility with equipment, circuits, and manually entered energy sources. |
| ![Feasible plan](assets/screenshots/recovery.jpg) | Three fictional activities scheduled with an estimated ₦18,830 energy cost. |
| ![Infeasible plan](assets/screenshots/infeasible.jpg) | Mandatory constraints cannot be satisfied, so no plan is offered. |

## Run the checks yourself

You need Node.js 22 and npm. From the repository root:

```sh
npm ci
npm test
npm run typecheck
npm run lint
npm run build
```

The UI is a Forge Custom UI, so a standalone Vite page cannot exercise Jira, Confluence, Forge SQL, or Rovo. To run the full app on your own Atlassian development site, install the [Forge CLI](https://developer.atlassian.com/platform/forge/getting-started/), authenticate with `forge login`, then:

```sh
npm ci
npm run build
forge register       # use your own app ID when working from a fork
forge deploy
forge install        # select your Jira site; install in Confluence too for report export
```

The repository's `manifest.yml` contains the existing Shiftpow app ID for the deployed distribution. **If you are reproducing it as your own app**, register your own app and replace that ID before deploying. Keep API tokens outside the repository. Forge SQL creates storage per installation; the app initializes its schema on first facility access. Use a Jira administrator account for the workspace. The fictional `SPOW` demo issues belong to the owner's demo site, so create and map your own test issues on another site. Never apply a demo plan to production work.

For the shortest real UI test, use the signed installation link above on a development site and follow [DEMO.md](DEMO.md). The production app was tested on the owner's site; installation on an independent site remains unverified.

## Verification and limits

On 20 December 2026, 49 unit and service tests across ten files, TypeScript typecheck, ESLint, the Vite build, and Forge lint passed. The installed production app was also checked in Jira: the fictional backup case returned a feasible three-activity plan at ₦18,830, and the zero-source case returned “No feasible plan.” Earlier development-site testing applied a fictional approved plan to three Jira issues and read back their properties and labels through Jira REST. A fictional incident report was exported to Confluence and read back.

Energy inputs are manual estimates, not telemetry. The app rejects stale snapshots for saved-facility planning. Live lower-privilege access, concurrent Jira execution, independent installation, and external MCP calls remain untested. There is no claim of real customer adoption or measured savings. [PROGRESS.md](PROGRESS.md) has the test history and open gates.

## Project notes

- [DEMO.md](DEMO.md) — fictional Nigerian food-facility walkthrough.
- [PLAN.md](PLAN.md) — architecture, phase gates, and threat model.
- [RESEARCH.md](RESEARCH.md) — platform sources and feasibility findings.
- [AUDIT.md](AUDIT.md) — confirmed findings and remaining verification.
- [DATA_HANDLING.md](DATA_HANDLING.md) and [PRIVACY.md](PRIVACY.md) — stored data and privacy notice.
- [SUBMISSION.md](SUBMISSION.md) — judge instructions and current submission status.

Licensed under [Apache 2.0](LICENSE).
