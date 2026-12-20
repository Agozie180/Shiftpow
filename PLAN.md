# Shiftpow design and release plan

Production 2.2.0 and development 8.10.0 implement the recovery path below. See the [release audit](AUDIT.md) for live evidence and [judge guide](DEMO.md) for a reproducible exercise.

## Decision model

The configured facility is the unit of planning. Each installation stores its own facilities. A facility has one currency, up to eight energy resources, twelve equipment items, twelve activities and ten procedure references. Each mapped activity uses a distinct Jira issue and an equipment item within the facility. [Validation rules](src/storage/facilities.ts)

A 24-hour horizon contains 48 half-hour slots. The [planner](src/domain/planner.ts) selects activity starts and dispatches compatible power. It accounts for startup demand, continuous loads, available energy, fuel, reserves, dependencies and hard time windows. Continuity maximizes scheduled value. Deadline protection gives extra weight to earlier deadlines. Minimum mandatory cost minimizes dispatch cost and can defer all optional work. Continuity does not guarantee the cheapest dispatch.

HiGHS has an eight-second solve limit. The [schedule checker](src/domain/schedule-check.ts) and [allocation checker](src/domain/feasibility.ts) validate candidate results. Only verified optimal results can enter approval. An unknown result cannot establish that the outage is impossible.

## State and failure handling

| Transition | Guard and recovery |
| --- | --- |
| Draft configuration → saved facility | Verify issue visibility and procedure titles. Revision checks reject a conflicting save. Reload current data before trying again. |
| Facility → open incident | Reject stale, future-dated or superseded inputs. Freeze the saved revision and issue versions. A previous receipt needs a locally verifiable applied plan and closed incident. |
| Open incident → plan | Capture the input hash and strategy. Clear earlier selections and confirmations when the incident changes. |
| Draft → approved or rejected | Require administrator permission and exact confirmation. Reserve one approved plan per incident. Check freshness and issue versions before approval. |
| Approved → applying → applied | Take a lease, inspect every issue, then recheck before writes. Write the receipt before updating labels. A retry can finish a partial update. Stop on incompatible changes. |
| Open → closed | Recovery requires an applied plan. Escalation can document an unresolved disruption. Record actual observations only when available. |
| Closed → exported | Confirm the incident ID. Serialize export by incident and space, reuse a matching page and record the export. |

## Operational boundaries

Jira permissions govern issue access. Confluence uses the installation identity, so review the audience before publishing. Treat descriptions, orders, procedure titles and tool output as untrusted text. Keep secrets outside Jira, Forge records and source control. A manual estimate cannot certify safe operation.

## Next verification work

1. Exercise a fresh judge installation and verify that non-admin users can use the permitted read-only views while Workspace operations are denied.
2. Test simultaneous approvals, application and export on disposable data. Inspect receipts after interrupted writes and lease expiry.
3. Investigate duplicate Rovo entries, test an external MCP client under site policy, and review keyboard and narrow-screen usability.
4. Validate assumptions and measured outcomes with facility operators before making impact claims.
