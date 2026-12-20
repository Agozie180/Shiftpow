<p align="center">
  <img src="assets/shiftpow-mark.svg" width="104" height="104" alt="Shiftpow logo">
</p>

<h1 align="center">Shiftpow</h1>
<p align="center"><strong>Keep your business running when the grid doesn't.</strong></p>

<p align="center">
  <a href="https://github.com/Agozie180/Shiftpow/actions/workflows/ci.yml"><img src="https://github.com/Agozie180/Shiftpow/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache%202.0-blue" alt="Apache 2.0 license"></a>
  <img src="https://img.shields.io/badge/platform-Atlassian%20Forge-0052CC" alt="Atlassian Forge">
  <img src="https://img.shields.io/badge/integrations-Jira%20%2B%20Confluence-0052CC" alt="Jira and Confluence">
  <img src="https://img.shields.io/badge/language-TypeScript-3178C6" alt="TypeScript">
  <img src="https://img.shields.io/badge/runtime-Node.js%2022-339933" alt="Node.js 22">
</p>

Shiftpow helps a business decide what work can continue when electricity becomes scarce. It connects the energy available at a facility to its equipment, production activities, customer commitments, and Jira issues. The result is a recovery plan that a manager can inspect before authorizing any change to Jira.

The problem is familiar across Nigeria: a business may have grid power, diesel, solar, and batteries and still be unsure which orders it can finish during an outage. Shiftpow is designed for Nigerian businesses nationwide and for any operation facing uncertain power. **It is decision support, not a grid controller or an industrial safety system.**

![Live Shiftpow recovery result in Jira](assets/screenshots/recovery.jpg)

*Production Forge app, fictional Nigerian food facility. The ₦18,830 figure is an estimate from fictional input rates, not a measured saving.*

## Contents

- [Try the demo](#try-the-demo)
- [What the app does](#what-the-app-does)
- [Recovery workflow](#recovery-workflow)
- [Install the deployed app](#install-the-deployed-app)
- [Run your own Forge copy](#run-your-own-forge-copy)
- [Architecture](#architecture)
- [Testing and current status](#testing-and-current-status)
- [Troubleshooting](#troubleshooting)
- [Project documents](#project-documents)

## Try the demo

**If Shiftpow is already installed:** open **Jira → Apps → Shiftpow → Demonstration**, then select **Calculate recovery**. This is the quickest way to see the planner work, without saving data or touching Jira issues. Change **Scenario** to **All sources unavailable** and calculate again to see it refuse an impossible schedule. The two clicks take about ten seconds once the app is open; installing an Atlassian app takes longer.

The scenario is a **fictional Nigerian food manufacturer** with cold storage, two production batches, a packing activity, an unavailable grid, and limited diesel, solar, and battery capacity. It is not tied to Lagos or any other single state. The backup scenario schedules all three fictional activities while keeping mandatory cold storage powered. The zero-source scenario reports **No feasible plan** and offers no allocation.

![Live feasible and infeasible Shiftpow results](assets/screenshots/recovery-flow.gif)

*This GIF alternates between two real production-app screenshots. It is a visual summary, not a recording of the full approval workflow.*

For live testing, use **Workspace → Demo Jira keys**. Enter one to three dedicated test keys and choose **Check issues and load fictional setup**. The app checks existing recovery receipts first. Use separate test issues per deployment. Reuse an issue only after its original deployment has applied the plan and closed the incident.

For a guided Jira and Confluence exercise, see [DEMO.md](DEMO.md). The `SPOW` Jira issues mentioned there exist on the owner's demonstration site; create your own clearly marked test issues on another site.

## What the app does

| Area | Current capability |
| --- | --- |
| Facilities and equipment | Configure multiple facilities, circuits, equipment running and startup power in kW, and mandatory continuous loads. |
| Energy observations | Enter timestamped grid, diesel, petrol, gas, solar, and battery availability manually. Keep power (kW), energy (kWh), fuel (litres or cubic metres), and cost (currency/kWh) separate. |
| Jira mapping | Map real issues to equipment, half-hour durations, earliest starts, deadlines, dependencies, customer-order descriptions, responsible teams, and delay impact. |
| Disruptions | Report a grid outage, generator failure, fuel shortage, reduced solar output, battery depletion, maintenance restriction, demand increase, or another change. Freeze the context used for planning. |
| Recovery planning | Compare production continuity, deadline protection, and minimum mandatory operating cost over 24 hours in 30-minute slots. Return a proven feasible plan, proven infeasibility, or an explicit unknown result. |
| Human decision and Jira execution | Review options, approve or reject with exact typed confirmation, then separately confirm Jira application. The app writes a Shiftpow issue property and a planned/deferred label, leaving Jira status and due date intact. |
| History and Confluence | Record an outcome and audit events. Link a Confluence operating procedure; export a closed fictional or real incident report to an accessible space after a separate confirmation. |
| Rovo | A read-only agent retrieves facility observations, incidents, and saved plans, and runs a deterministic solar-reduction calculation. It cannot approve or apply work. |

Source compatibility is explicit: a battery on the cold-storage circuit is not silently added to production-circuit capacity. Fuel-powered sources are limited by both available kWh and fuel quantity. Battery plans preserve the configured reserve. Solar requires **48 nonblank kW forecasts**, one for each half-hour slot; missing forecasts are not interpreted as zero generation. Saved-facility planning rejects observations older than four hours or dated in the future.

![Saved fictional facility equipment and resources](assets/screenshots/workspace.jpg)

*The Workspace view contains a persisted fictional facility. The source timestamps are manual observations, not live meter readings.*

## Recovery workflow

1. **Configure:** an administrator saves a facility, its equipment and compatible sources, and its Jira work mappings.
2. **Report:** an energy disruption freezes the facility revision, resource observations, and mapped Jira issue versions into an incident.
3. **Calculate:** the deterministic planner checks power, energy, circuit, startup, dependency, deadline, and mandatory-load constraints for each strategy. The app independently checks a returned allocation before presenting it.
4. **Decide:** an authorized human reviews the trade-offs and types `APPROVED <plan-id>` or `REJECTED <plan-id>`. An infeasible or unknown result cannot be approved.
5. **Apply:** a separate `APPLY <plan-id>` confirmation updates mapped Jira issues. Each issue receives a recovery receipt; execution is recorded and a partial application can be retried. Up to three changed issues are processed per action.
6. **Close:** record whether the incident recovered or was escalated, with actual cost and duration only if known. A closed incident may be exported to Confluence using `EXPORT <incident-id>`.

No AI model calculates the schedule or overrides mandatory constraints. The Rovo agent reads application data and invokes deterministic actions only. Jira and Confluence text is treated as untrusted input.

![No feasible plan when all fictional energy sources are unavailable](assets/screenshots/infeasible.jpg)

*The infeasible case refuses to relax mandatory cold-storage requirements.*

## Install the deployed app

The signed [Shiftpow installation link](JUDGE_INSTALL_URL.txt) opens Atlassian's installation page for Jira and Confluence. An administrator can install it on a development site and then open **Jira → Apps → Shiftpow**. Install in Confluence as well if you want to export incident reports. The link was opened and its installation page rendered, but installation on an independent second site has **not** been verified.

After installation:

1. Run the safe Demonstration tab first. It does not write to Jira.
2. Open Workspace as a Jira administrator. Save a facility and timestamped sources. For solar, enter 48 comma-separated half-hour kW values; for diesel or petrol, use litres and litres/kWh; for gas, use cubic metres and cubic metres/kWh.
3. Create your own test Jira issues and map them in Workspace. The fictional `SPOW` keys work only on the owner's demo site.
4. Report a fictional disruption, calculate the three strategies, and inspect the plan and audit trail. Apply only to issues you are authorized to use for testing.

Forge SQL storage is scoped to each app installation. The app initializes its schema on the first facility list or save. Shiftpow does not require an external database or a smart-meter account.

## Run your own Forge copy

Use this path if you want to develop or modify the source rather than install the existing deployed app.

**Requirements:** Node.js 22, npm, an Atlassian developer account, a Jira development site, and the official [Forge CLI](https://developer.atlassian.com/platform/forge/getting-started/). A Confluence installation is needed only for report export. Keep your Forge API token outside Git and out of chat.

```sh
git clone https://github.com/Agozie180/Shiftpow.git
cd Shiftpow
npm ci
npm test
npm run typecheck
npm run lint
npm run build
forge login
forge register
forge lint
npm run deploy:development
forge install --environment development --site your-site.atlassian.net --product Jira
forge install --environment development --site your-site.atlassian.net --product Confluence
```

`forge register` is for a developer making their **own** copy. Check that it replaces the repository's existing `app.id` in `manifest.yml` with your new app ID before deploying. If you are a collaborator on the existing registered app, use the authorized app ID and skip registration. The deployment scripts label the Jira page, analyst and MCP tools for development, staging or production. Run `npm run deploy:staging` or `npm run deploy:production` only for the corresponding release. Redeploy each existing environment to replace its old labels. A direct Forge deployment without SHIFTPOW_STAGE shows Unlabelled. Check the runtime environment and short ID in the app header before applying a plan. The source is a Forge Custom UI: `npm run build` produces the `dist/` resource consumed by Forge, but opening a Vite page alone cannot exercise Forge SQL, Jira, Confluence, or Rovo.

After deployment, choose Shiftpow under Jira Apps. Use the Demonstration tab for a read-only smoke test, then use Workspace with your own test Jira project. If Forge reports changed scopes after a deployment, upgrade the Jira and Confluence installations through the CLI before retesting.

## Architecture

```text
Jira global page (React Custom UI)
       │ Forge bridge calls
       ▼
Forge resolver ── authorization, validation, incident and approval services
       ├── Forge SQL: facilities, snapshots, plans, receipts, audit events
       ├── Jira REST: issue lookup and explicitly approved issue updates
       ├── Confluence REST: procedure lookup and confirmed report export
       └── pure TypeScript planner: HiGHS mixed-integer model + independent feasibility check

Rovo agent and rovo:mcp declaration ── read-only Forge actions over saved data and planner
```

`src/domain/` holds validated models, energy calculations, the planner, and its independent checker. `src/storage/` contains Forge SQL repositories and schema migration. `src/index.ts` handles Forge resolver calls and Atlassian adapters; `src/agent.ts` contains read-only Rovo actions. `src/main.tsx` and `src/FacilityEditor.tsx` provide the UI. `manifest.yml` declares the Jira page, Forge functions, Rovo modules, SQL, and scopes.

The solver uses 48 half-hour slots and a bounded mixed-integer formulation. `OPTIMAL` means the configured model was solved and the allocation passed the independent check; `INFEASIBLE` means the mandatory constraints cannot all be met; `UNKNOWN` means no result was proven in the allotted run. These statements apply to the **entered snapshot and model**, not to the physical state of a facility.

## Testing and current status

The repository CI runs `npm ci`, the automated tests, TypeScript typecheck, ESLint, and a Vite production build. Run `forge lint` with a signed-in Forge CLI before deploying. To repeat the code checks:

```sh
npm ci
npm test
npm run typecheck
npm run lint
npm run build
forge lint
```

On the owner's Atlassian development site, a fictional incident was approved and applied to three `SPOW` issues. Jira REST readback confirmed the Shiftpow properties and labels; issue status and due dates were preserved. A fictional closed-incident report was created in Confluence and independently read back. In the installed production app, the fictional backup scenario produced three scheduled activities at an estimated **₦18,830**, and the zero-source scenario returned **No feasible plan**. The images on this page came from that production UI. [PROGRESS.md](PROGRESS.md) records the dates and exact evidence.

**Open verification gates:** an independent judge installation, live lower-privilege permission testing, live concurrent Jira application, an external MCP client invocation, and Marketplace publication. `rovo:mcp` is declared in the manifest but externally disabled by default and has not been exercised by a client. An official Teamwork Graph integration is not implemented. No public YouTube demo or Devpost submission is claimed here. No physical operations, customer adoption, or measured savings are claimed.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| `forge` is not found | Install the official Forge CLI and confirm `forge --version`. The repository's `.tooling/` directory is local and ignored by Git. |
| App page is blank or old after deploy | Run `npm run build`, deploy again, then check the installation environment and upgrade if scopes changed. |
| Workspace rejects a plan as stale | Refresh manually observed resource values and save the facility; snapshots older than four hours are rejected. |
| Solar entry is rejected | Enter exactly 48 comma-separated, nonnegative kW forecasts, one per 30-minute slot. |
| Jira issue mapping fails | Check the issue key, your Jira access, and that the issue exists on the site where the app is installed. |
| Confluence export fails | Install the app in Confluence, use a space accessible to the app, close the incident first, and enter the exact export confirmation. |
| A plan cannot be approved | Only a verified feasible (`OPTIMAL`) draft can be approved; review the mandatory constraints and use the exact confirmation text shown in the UI. |

## Project documents

- [DEMO.md](DEMO.md) — fictional Nigerian facility and judge walkthrough.
- [PLAN.md](PLAN.md) — design, data flow, phase gates, and threat model.
- [RESEARCH.md](RESEARCH.md) — platform sources and business context.
- [PROGRESS.md](PROGRESS.md) — dated implementation and test evidence.
- [AUDIT.md](AUDIT.md) — confirmed findings and remaining checks.
- [DATA_HANDLING.md](DATA_HANDLING.md) and [PRIVACY.md](PRIVACY.md) — data inventory and privacy notice.
- [SUBMISSION.md](SUBMISSION.md) — hackathon package and outstanding submission work.

Maintained by **Agozie180**. Questions about the deployed app: **agoziecrypto@gmail.com**. Licensed under [Apache 2.0](LICENSE).
