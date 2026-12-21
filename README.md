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

<p align="center">
  Built for <a href="https://codegeist2026.devpost.com/"><strong>Atlassian Codegeist 2026: Build with context. Ship with confidence.</strong></a><br>
  Apps for Specialized Industries · Manufacturing and cold-chain operations
</p>

A Nigerian food manufacturer loses grid power before two customer orders are ready. The cold store must keep running. Can the production team still bake both batches and pack the second order before dispatch?

**Shiftpow answers that question inside Jira.** A manager enters available power and energy, maps equipment to work items, and compares recovery schedules. Shiftpow checks each schedule against circuit limits, equipment demand and delivery windows. The manager decides whether to update Jira and can publish the outcome to Confluence.

[Installation URL file](JUDGE_INSTALL_URL.txt) · [Judge walkthrough](DEMO.md) · [Partner tools](#how-shiftpow-uses-partner-tools) · [Developer setup](#run-your-own-forge-copy) · [Release evidence](AUDIT.md)

![Shiftpow recovery plan in Jira with estimated cost and order timings](assets/screenshots/recovery.jpg)

**Deployed 21 December 2026** · Production 3.1.0 · Development 9.5.0 · [70 tests](AUDIT.md) · [Devpost](https://devpost.com/software/shiftpow) · [Video](https://youtu.be/-ZA5bblzxoU)

## Try the demo

Open **Jira → Apps → Shiftpow (Production) → Demonstration**. Select **Grid outage with backups** and **Production continuity**, then choose **Calculate recovery**. The demonstration uses fictional inputs and makes no Jira changes. Change the objective or scenario to clear the result, then calculate again.

| Experiment | What to expect | What it tells the manager |
| --- | --- | --- |
| Production continuity | 3 of 3 activities, ₦18,830 | Both batches and packing can run alongside cold storage. |
| Deadline protection | 3 of 3 activities, ₦18,830 | Earlier deadlines receive more weight. The same work fits in this example, although start times can differ. |
| Minimum mandatory operating cost | 0 of 3 production activities, ₦15,050 | Keeping only mandatory loads powered defers all optional orders. |
| All sources unavailable | No feasible plan | The planner cannot supply mandatory cold storage. No schedule is offered. |

The ₦3,780 difference between continuity and mandatory-only operation is the modelled extra energy cost of completing all three activities. It excludes revenue, spoilage and the cost of late deliveries. All rates are fictional. Shiftpow provides decision support. It does not control equipment or certify electrical safety.

![Two recorded result screens showing a feasible schedule and an impossible outage](assets/screenshots/recovery-flow.gif)

*The animation alternates between two captured results. Earlier screenshots may show the original app name.*

## How Shiftpow uses partner tools

Codegeist asks teams to build on Forge and integrate an Atlassian product or platform capability. Shiftpow uses Jira for the work itself, Confluence for procedures and reports, and Rovo for questions about the same records. [The manifest](manifest.yml) lists every module, handler and permission.

### Atlassian Forge and Forge SQL

- **Custom UI** embeds the [React application](src/main.tsx) in a Jira global page. Forge Bridge supplies the environment type and short ID. It sends requests to [server-side resolvers](src/index.ts) that check permissions and validate input.
- **Forge functions** run the planner in the Node.js 22 runtime. The HiGHS WebAssembly solver handles the mixed-integer model. Separate TypeScript checks validate the returned schedule and energy allocations before approval.
- **Forge SQL** keeps facility revisions, incident snapshots, recovery options, approval reservations, outcomes and audit events per installation. Short-lived execution leases coordinate retries. [Schema migrations](src/storage/schema.ts) run hourly and before facility listing or saving so a new installation can open Workspace immediately.

### Jira Cloud

**Jira lookup** reads an issue using the caller’s permissions. In **Workspace**, a Jira administrator maps each issue to equipment, duration, earliest start, deadline, delay impact, customer order and dependencies. The planning window uses the configured relative hours. A Jira due date is captured for reference.

When an incident is reported, Shiftpow freezes each issue's ID, key, status, due date, update timestamp and previous recovery receipt. It checks for conflicting changes before execution. After approval and a separate **Apply to Jira** confirmation, Jira REST v3 writes the `shiftpow-recovery` property and sets `shiftpow-planned` or `shiftpow-deferred`. The receipt records the plan, incident, input hash, action and slot bounds. Status, due dates and unrelated labels stay intact. [Retry logic](src/domain/execution.ts) can finish a missing label after a receipt succeeds.

### Confluence Cloud

An administrator can verify a procedure page by numeric ID. The app checks its title again on save and freezes the ID and title with the incident. After closure, **Export report** uses the app's Confluence REST v2 access to find the requested space and publish [a report](src/domain/report.ts) containing energy observations, mapped work, procedure references, plan outcomes and lessons. A retry checks the title and incident ID in the same space before reusing an existing page. Choose a space whose readers may see those details.

### Teamwork Graph

Open **Jira lookup** and enter a packing issue key. Shiftpow reads the issue as the caller and asks [Teamwork Graph](https://developer.atlassian.com/platform/teamwork-graph/curated-queries/) which work blocks it. For example, if baking blocks packing, look up packing to see the baking task. Check whether that task is resolved before adding it as a planning dependency. Links never change a schedule automatically.

[The lookup](src/workContext.ts) uses the trusted Forge site and numeric Jira issue ID to query hierarchy IDs. It matches them against incoming Jira Blocks links and uses Jira summaries for the matching issues. It displays up to ten titles. An empty list means no links were returned within the caller’s visibility. An unavailable result leaves Jira details visible. Upgrading from v2 requires approval for `read:graph:issue:jira` and an upgrade of both product installations.

### Rovo and Atlassian MCP

Select **Shiftpow analyst (Production)** in Rovo. The analyst uses six [read-only Forge actions](src/agent.ts). Each checks the caller's Jira administrator permission. The same action keys are declared under `rovo:mcp`. External MCP client access depends on site configuration and has not been verified. The live Rovo checks used the agent.

| Action key | Inputs | Result |
| --- | --- | --- |
| `shiftpow-check-blockers` | `key` | Current Jira details and visible incoming blocker links |
| `shiftpow-list-facilities` | None | Facility IDs, names, revision, currency and resource and issue counts |
| `shiftpow-read-energy` | `facilityId` | Available kW, usable kWh, fuel, battery reserves, circuit IDs, cost and observation freshness |
| `shiftpow-read-incidents` | `facilityId` | Up to 50 recent reports, their IDs, status, descriptions and Jira keys |
| `shiftpow-read-recovery-options` | `incidentId` | Stored plan states, solver results, estimated cost, scheduled Jira keys, orders, relative hours, deferred work, procedure references and the cost difference when an eligible mandatory plan exists |
| `shiftpow-simulate-solar` | `facilityId`, `reductionPercent` from 0 to 100, `strategy` of `continuity`, `deadline` or `cost` | Recalculates a copy with lower solar power, energy and slot forecasts. The saved facility stays unchanged. |

Try asking “Which facilities can I review?” Then ask “For facility `<facilityId>`, simulate a 50% solar reduction using continuity. Which orders move?” For a historical decision, ask “Show the scheduled Jira keys, orders, hours and cost for incident `<incidentId>`.” The analyst cannot approve a plan, apply Jira changes or publish reports.

**Integration boundaries.** Shiftpow uses the Forge-hosted Rovo agent and local solver. It does not call Forge LLM APIs or use Assignable Agents, Bitbucket or Jira Service Management. Distribution uses Forge sharing. No Marketplace listing is claimed.

## Verified production example

On the owner's demo site, the operator reported a grid outage, approved continuity and applied the plan to dedicated fictional Jira tasks. Rovo retrieved the following schedule from the incident ID alone.

| Task | Customer commitment | Hours from planning start |
| --- | --- | --- |
| SPOW-6 | Order A, first batch | 1–2 |
| SPOW-7 | Order B, second batch | 7–8 |
| SPOW-8 | Order B, packing | 13–14 |

Jira REST confirmed three planned receipts and labels. All tasks remained **To Do** with no due date. The operator closed the incident and exported it twice. Both attempts returned Confluence page `3997697` in `ITO`, with one export event. [Audit evidence and limits](AUDIT.md) include the run IDs and independent readback. Use your own tasks on a different site.

## Model a facility

A 12 kW generator can deliver a short burst of power, but fuel limits how long it can operate. The planner checks both the kW needed in each slot and the total usable kWh. A cold-store battery cannot supply the production oven unless its circuit is configured for that equipment.

| Enter in Workspace | What the planner checks |
| --- | --- |
| Equipment circuit, startup kW, running kW and continuous-operation flag | The source can serve that circuit and cover startup and running demand. Mandatory loads remain supplied. |
| Grid, solar, diesel, petrol, gas and battery observations | Availability, power ceiling, 48 solar forecasts where applicable, fuel limits and battery reserves constrain dispatch. |
| Activity duration, earliest start, deadline and predecessor | The equipment is available, the predecessor finishes first and the activity fits its window. |
| Delay impact and operating rates | Continuity maximizes scheduled value. Deadline protection gives more weight to earlier deadlines. Minimum cost minimizes energy expenditure subject to mandatory requirements. |

![Saved fictional facility equipment and resources](assets/screenshots/workspace.jpg)

*The Workspace view contains a persisted fictional facility. The source timestamps are manual observations.*

## Recovery workflow

1. **Configure.** Save the facility and current observations. Keep power (kW) separate from energy (kWh). A 2 kW load running for half an hour consumes 1 kWh.
2. **Report.** Describe the disruption. Check the newly selected incident ID, frozen revision and issue keys.
3. **Compare.** Calculate and save each strategy you want to review. Inspect scheduled and deferred orders before deciding.
4. **Decide.** Type `APPROVED <plan-id>` or `REJECTED <plan-id>` using the displayed ID. Only an `OPTIMAL` draft can be approved.
5. **Apply.** Type `APPLY <plan-id>` separately. Each invocation changes at most three issues. For `APPLYING`, review the audit events and repeat the confirmed action until `APPLIED`.
6. **Close.** Record recovery after an applied plan or escalate an unresolved incident. Leave unmeasured actual cost and duration blank. To publish, enter the Confluence space key and `EXPORT <incident-id>`.

![Infeasible result when mandatory cold storage cannot run](assets/screenshots/infeasible.jpg)

## Install the deployed app

1. Open [JUDGE_INSTALL_URL.txt](JUDGE_INSTALL_URL.txt), copy the entire signed URL and open it in a browser. A site administrator should select a test site and install Shiftpow for Jira and Confluence. Review the [privacy notice](PRIVACY.md) and [data inventory](DATA_HANDLING.md).
2. Open **Shiftpow (Production)** under Jira Apps and try **Demonstration**. The owner's existing site requires separate access. Installing on your own site gives you independent storage.
3. For a writable exercise, create one to three disposable tasks. As a Jira administrator, enter their keys under **Workspace → Demo Jira keys**. Choose **Check issues and load fictional setup**, review the estimates, then **Save facility**. Follow the [full walkthrough](DEMO.md).
4. For a custom facility, supply 48 half-hour solar forecasts, fuel quantities and consumption rates where applicable, battery reserves and compatible circuits. Refresh observations older than four hours before planning.

## Run your own Forge copy

Use this path to run a separate developer installation.

**Requirements:** Node.js 22, npm, an Atlassian developer account, a Jira development site, and the official [Forge CLI](https://developer.atlassian.com/platform/forge/getting-started/). Install in Confluence to verify procedure references and export reports. Keep your Forge API token outside Git and out of chat.

```sh
git clone https://github.com/Agozie180/Shiftpow.git
cd Shiftpow
git switch --detach 92b1c14  # Optional, to reproduce the verified release
npm ci
npm test
npm run typecheck
npm run lint
npm run build
forge login
forge register  # Only for a new, independently registered copy
forge lint
npm run deploy:development
forge install --environment development --site your-site.atlassian.net --product Jira
forge install --environment development --site your-site.atlassian.net --product Confluence
```

`forge register` is for a developer making their **own** copy. Check that it replaces the repository's existing `app.id` in `manifest.yml` with your new app ID before deploying. If you are a collaborator on the existing registered app, use the authorized app ID and skip registration. The deployment scripts label the Jira page, analyst and MCP tools for development, staging or production. Run `npm run deploy:staging` or `npm run deploy:production` only for the corresponding release. Redeploy each existing environment to replace its old labels. A direct Forge deployment without SHIFTPOW_STAGE shows Unlabelled. Check the runtime environment and short ID in the app header before applying a plan.

**Local builds.** `npm run build` produces the `dist/` resource consumed by Forge, but opening a Vite page alone cannot exercise Forge SQL, Jira, Confluence, or Rovo.

After deployment, choose the matching environment under Jira Apps. Use the Demonstration tab for a read-only smoke test, then use Workspace with your own test Jira project. If Forge reports changed scopes after a deployment, upgrade the Jira and Confluence installations through the CLI before retesting.

## Architecture

```text
Jira global page (React Custom UI)
       │ Forge bridge calls
       ▼
Forge resolver ── authorization, validation, incident and approval services
       ├── Forge SQL: facilities, snapshots, plans, outcomes, audit events
       ├── Jira REST: issue lookup and explicitly approved issue updates
       ├── Confluence REST: procedure lookup and confirmed report export
       └── TypeScript planner: HiGHS mixed-integer model + independent feasibility check

Rovo agent and rovo:mcp declaration ── read-only Forge actions over saved data and planner
```

`src/domain/` holds validated models, energy calculations, the planner, and its independent checker. `src/storage/` contains Forge SQL repositories and schema migration. `src/index.ts` handles Forge resolver calls and Atlassian adapters. `src/agent.ts` contains read-only Rovo actions. `src/main.tsx` and `src/FacilityEditor.tsx` provide the UI. `manifest.yml` declares the Jira page, Forge functions, Rovo modules, SQL, and scopes.

The solver uses 48 half-hour slots and a bounded mixed-integer formulation. `OPTIMAL` means the configured model was solved and the allocation passed the independent check. `INFEASIBLE` means the mandatory constraints cannot all be met. `UNKNOWN` means the result could not be verified, for example after a timeout. These statements apply only to the **entered snapshot and model**.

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

The [release checks](AUDIT.md) cover the local suite, GitHub CI, authenticated Forge lint and live tests on the owner's Jira and Confluence site. Independent installation, live non-admin behavior, simultaneous execution and external MCP invocation remain unverified.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| An issue has a receipt this deployment cannot verify | Use a fresh test key or return to the original environment. Never clear another deployment's receipt to force a run. |
| Rovo shows more than one entry | Match the environment suffix to Jira, then verify the facility and incident ID. Duplicate entries within an environment were observed. |
| A saved incident uses old inputs | Refresh the facility, save and report a new incident. Prior snapshots preserve the original inputs and currency. |
| `forge` is not found | Install the official Forge CLI and confirm `forge --version`. The repository's `.tooling/` directory is local and ignored by Git. |
| App page is blank or old after deploy | Run `npm run build`, deploy again, then check the installation environment and upgrade if scopes changed. |
| Workspace rejects a plan as stale | Refresh manually observed resource values and save the facility; snapshots older than four hours are rejected. |
| Solar entry is rejected | Enter exactly 48 comma-separated, nonnegative kW forecasts, one per 30-minute slot. |
| Jira issue mapping fails | Check the issue key, your Jira access, and that the issue exists on the site where the app is installed. |
| Confluence export fails | Install the app in Confluence, use a space accessible to the app, close the incident first, and enter the exact export confirmation. |
| A plan cannot be approved | Only a verified feasible (`OPTIMAL`) draft can be approved; review the mandatory constraints and use the exact confirmation text shown in the UI. |

## Project documents

- [DEMO.md](DEMO.md) — fictional Nigerian facility and judge walkthrough.
- [PLAN.md](PLAN.md) — design, data flow, safeguards and remaining work.
- [RESEARCH.md](RESEARCH.md) — platform sources and business context.
- [PROGRESS.md](PROGRESS.md) — dated implementation and test evidence.
- [AUDIT.md](AUDIT.md) — confirmed findings and remaining checks.
- [DATA_HANDLING.md](DATA_HANDLING.md) and [PRIVACY.md](PRIVACY.md) — data inventory and privacy notice.
- [SUBMISSION.md](SUBMISSION.md) — hackathon package and outstanding submission work.

Maintained by **Agozie180**. Questions about the deployed app: **agoziecrypto@gmail.com**. Licensed under [Apache 2.0](LICENSE).
