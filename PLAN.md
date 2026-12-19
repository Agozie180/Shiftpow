# Shiftpow implementation plan

## Product boundary

Native Forge decision support for energy disruptions, not electrical control or a safety system. Initial horizon: 24 hours, 30-minute slots. Resource inputs are manually entered and timestamped. Scope prioritizes a correct, installed Jira workflow.

## Architecture

Target architecture: TypeScript domain models and validation; pure unit-safe energy calculations and deterministic planner; Forge service and authorization layer; Forge SQL repositories scoped per installation; Jira and Confluence adapters; Custom UI. Model incompatible circuits explicitly. Plans retain input snapshots and version stamps. Approval verifies authorization and freshness, and Jira writes use idempotent execution records with partial-failure recovery. Implementation and verification status are in PROGRESS.md. Closed-incident Confluence export is verified; other Phase 6 work remains open.

### Domain and data flow

- `Facility` owns operating calendar, local currency, circuits, equipment, and configured responsible users. `EnergyResource` describes type, circuit compatibility, kW ceiling, available kWh or fuel and consumption curve, cost, maintenance state, and observation time. `Activity` links a Jira issue to equipment, duration, earliest start, deadline, dependency IDs, priority, interruptibility, minimum run, and delay impact. `Disruption` and `ResourceSnapshot` are immutable incident inputs.
- UI input passes schema validation and server-side role checks before persistence. Incident analysis fetches current Jira items and stored mappings, freezes a revisioned snapshot, and invokes the pure planner. Each `RecoveryPlan` records model version, input hash, solver status, objective, allocations, costs, risks, and explanations.
- Approval rechecks snapshot versions, authorization, and Jira issue versions. Execution persists an operation key per issue, applies allowed Jira updates, records remote receipts, and can resume a partially completed run. A conflict pauses remaining writes for review; it never silently overwrites.
- Multiple facilities share one app installation but all queries include facility IDs and role checks. Installation-level isolation is supplied by Forge storage; facility isolation remains the app's responsibility.

### Optimization contract

Use 48 half-hour slots. Binary activity-start variables and source dispatch variables feed per-circuit power and cumulative energy/fuel/battery constraints. Source availability is a validated input snapshot. Mandatory critical loads and configured safety rules are hard constraints. Precedence, startup peaks, uninterrupted runtime, and deadlines are modeled explicitly. Evaluate three objectives on the same feasible model: least mandatory operating cost, most weighted production completion, and most protected deadlines. Current result states are `OPTIMAL`, `INFEASIBLE`, and `UNKNOWN`; only show an infeasibility explanation when the solver establishes one. Validate every returned schedule and allocation independently before presentation.

### Acceptance journeys

Configure a facility and sources; map actual Jira work; report an outage; see affected work and three honest strategies; approve one as an authorized manager; observe real Jira changes and a complete audit record; retry safely after a simulated partial failure; review the incident and Confluence report. Separately, reduce available capacity below mandatory cold storage and require an infeasible result with escalation and no Jira writes.

## Phases and gates

0. Research, architecture, threat model, journeys, acceptance criteria.
1. Forge foundation, storage, UI shell, actual installation.
2. Facilities, equipment, resources, snapshots, calculations.
3. Jira mapping and impact analysis on real issues.
4. Deterministic 48-slot optimization with mandatory feasibility checks; benchmark on Forge.
5. Disruption, comparison, approval, execution, audit.
6. Confluence knowledge and history.
7. Rovo agent with real read/compute actions.
8. Teamwork Graph and Rovo MCP, only with supported schemas and permissions.
9. UX polish.
10. Whole-product audit, defect fixes.
11. Deployment, judge install, demo, submission; Marketplace only if feasible.

Every phase requires acceptance tests, typecheck, lint, build, relevant manual/integration verification, security review, and a PROGRESS.md update. A failed mandatory gate remains open.

## Initial threat model

Unauthorized plan approval, cross-install data access, stale energy snapshots, concurrent approvals, partial Jira writes, duplicate retries, malicious Jira/Confluence text, and agent prompt injection are primary risks. Server-side permission checks, installation isolation, immutable plan inputs, version comparison, write receipts, and read-only agent actions mitigate them. Unverified external data is never used as a safety guarantee.

## Demonstration journey

Fictional Nigerian food manufacturer with cold storage, bakery/processing tasks, diesel, solar, battery, grid, limited fuel, and real demo Jira issues. A grid outage causes constrained plans and manager approval before issue updates. An infeasible cold-storage scenario must be reported without an unsafe recommendation.
