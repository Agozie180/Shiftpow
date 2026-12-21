# Shiftpow data inventory

Production 3.1.0 · Development 9.5.0 · [Privacy notice](PRIVACY.md)

## Where data goes

| Operation | Data handled | Destination and access |
| --- | --- | --- |
| Demonstration | Fictional resources, tasks, objective and scenario | The planner returns a result to the page without saving a facility or changing Jira. |
| Jira lookup and demo checks | Issue key, summary, status, due date, update time and prior receipt as needed | Jira REST runs as the caller. The administrator-only demo check returns validated keys before saving. |
| Teamwork Graph | Numeric Jira issue ID, site ID and incoming blocker titles | Queried as the caller. The lookup does not save blocker titles to Forge SQL. |
| Save facility | Name, currency, equipment, circuits, resource observations, costs, fuel, reserves, forecasts, Jira mappings, order and team text, procedure IDs and titles | Forge SQL keeps the saved configuration and revision per installation. |
| Report disruption | Facility snapshot, disruption type and description, issue IDs, keys, status, due dates, timestamps and previous receipts | Forge SQL retains the frozen inputs and reporter's Atlassian account ID. |
| Plan and decide | Input hash, solver status, allocations, schedule, estimate, decision, actor and times | Forge SQL stores plans, approval reservations and audit events. |
| Apply | Plan and incident IDs, input hash, action, slot boundaries and slot duration | Jira stores the `shiftpow-recovery` property and planned or deferred label. Forge SQL records execution events. |
| Close and export | Resolution, optional actual cost and hours, lessons, plan summaries, procedure references, mapped work and observations | Forge SQL stores the outcome. A confirmed export publishes a page under the app identity. The export audit records the page, space and actor. |
| Rovo | Selected facility details, observations, incident history, mapped keys, scheduled orders, blocker titles, procedure references, cost comparisons and simulation results | Administrator-gated actions return read-only results. The same actions appear in the MCP declaration. External client use remains unverified. |

## Access and lifecycle

- Workspace and Rovo actions check the calling user's Jira `ADMINISTER` permission. Jira operations use the caller's access. Confluence lookup and export use the app's access. Review the destination space audience before publishing.
- Forge SQL separates installations. Jira properties and Confluence pages are separate product records. A receipt from another environment may be visible to Jira even when its backing plan is unavailable locally.
- Short-lived execution leases coordinate application and export. Lease expiry does not delete the associated incident, plan or product records.
- The developer console declaration was updated to **Stores personal data — Yes** because Atlassian account IDs persist. The app has no automatic record expiry or self-service deletion control. Contact the operator through the [privacy notice](PRIVACY.md) for a data request.

[Storage schema](src/storage/schema.ts) · [Resolvers](src/index.ts) · [Rovo actions](src/agent.ts) · [Report fields](src/domain/report.ts)
