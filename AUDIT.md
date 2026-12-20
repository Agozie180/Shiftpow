# Shiftpow interim engineering audit

Updated 2026-12-18 UTC. This is an interim review, **not** the Phase 10 completion gate. Findings below are based on code inspection, named tests, and Forge logs; untested paths are not called defects or successes.

## CONFIRMED and addressed

| Finding | Fix | Evidence |
| --- | --- | --- |
| Blank solar forecast entries could become `0 kW`. | Require 48 nonblank finite nonnegative entries. | `energy.test.ts` regression; 33 tests pass. |
| Solver output was independently checked for energy, but not schedule order and deadlines. | Added independent schedule checker and rejection to `UNKNOWN`. | `schedule-check.test.ts` covers mandatory work, overlap, dependencies, deadlines. |
| A partial final-outcome write could allow a conflicting retry after incident closure. | Added one outcome record per incident before closure. | Code review and SQL migration v005; live outcome race remains untested. |
| Two plans for one incident could be approved. | Added unique incident approval reservation. | SQL migration v006 applied in Forge; concurrent approval behavior remains untested. |
| Large allocation arrays could exceed SQL `TEXT` capacity. | Widened plan result to `MEDIUMTEXT`. | Forge type documentation; migration v007 applied in Forge. |
| Concurrent APPLY calls could write the same Jira issue at once. | Added an expiring per-plan SQL lease. | Forge probe at 06:44:01 UTC applied v008, blocked a competing writer, and reacquired after release; real concurrent Jira APPLY remains untested. |
| A losing approval compare-and-swap could leave a reserved incident approval. | Remove only that invocation's reservation if its plan did not become approved. | Code review and 33 passing local tests; live concurrent approval remains untested. |
| Opening Workspace blanked the deployed app. | Bind `crypto.randomUUID()` through functions in the two React state initializers. | Browser console showed `TypeError: Illegal invocation`; Workspace rendered after development deployment 5.13.0. |
| A saved facility remained locally marked unsaved and blocked planning until reselected. | Reload and adopt the canonical persisted facility and revision after saving. | Reproduced in live UI; after deployment 5.14.0, both planning and incident reporting stayed enabled immediately after save. |
| A matching Jira receipt could be accepted on retry even when its stored start slot, end slot, or slot duration differed from the approved allocation. | Compare all allocation fields before allowing a retry. | New mismatch regression test; 34 local tests, typecheck, lint, build, Forge lint passed; development deployment 5.15.0. Live Jira retry remains untested. |
| Refreshing the fictional demo after its facility had been saved treated it as a new SQL record and could not update stale energy observations. | Preserve the existing revision when loading new fictional observations. | Development deployment 5.16.0; signed-in UI saved the refreshed facility and reported a new incident. |
| A later disruption using a previously recovered Jira issue would always conflict with its earlier Shiftpow property. | Freeze the prior receipt in the incident, require its plan to be applied and incident closed, then permit replacement only when Jira still has that exact receipt. Remove the opposite Shiftpow label during the new apply. | Three new retry-guard tests; 37 local tests and all static checks passed; Forge 5.17.0 applied a second fictional plan to the same three SPOW issues. Jira REST readback showed only `shiftpow-deferred` and the new matching receipt on each. |
| Refreshing fictional demo observations dropped saved operating procedure references. | Carry forward the references from the same saved demo facility. | 43 local tests and static checks passed; Forge 8.3.0 UI retained procedure page `3407873` after refresh and save. |
| The Rovo energy action parsed a nested resolver-style `payload`, but Rovo supplied the input object directly, causing HTTP 500. | Parse the action's first argument directly in all four typed-input handlers. | Live Rovo invocation and Forge logs at 2026-12-19 09:49 UTC reproduced the Zod error; Forge 8.8.0 then returned the expected fictional diesel values and stored recovery option through live Rovo actions. |
| A fresh production install opened Workspace before its hourly SQL migration had run, producing `Unknown SQL execution error`. | Run the idempotent migration before the first administrator facility list or save. | Reproduced in signed-in production 2.0.0; local checks passed and production 2.1.0 loaded Workspace, saved the fictional facility, calculated `OPTIMAL` at ₦18,830, and listed the facility after reload. |

## Verification still required

- Signed-in Jira UI on 5.16.0 and 5.17.0 completed fictional flows through approval, APPLY, Jira readback, and closed outcome. A resolver-level simulated label HTTP 500 and confirmed retry passed; a live transport failure remains untested.
- Forge `asUser()` issue property and label writes succeeded on three fictional SPOW issues. Direct Jira REST readback confirmed matching receipts, labels, status, and due dates. Per-issue authorization under a lower-privilege user remains untested.
- SQL plan/incident/audit paths ran with saved fictional data through APPLIED and CLOSED states. Concurrent behavior remains untested.
- Test concurrent APPLY requests through the actual resolver. The resolver-level partial Jira failure, unauthorized account, and stale energy tests passed locally (40/40 tests total).
- Audit accessibility and responsive layout on the live Forge page.
- Confluence closed-incident export is verified in Forge 8.1.0: live UI created page `3375105` in `ITO`, sequential retry found it, independent REST v2 readback confirmed the fictional report body, and the live audit view showed `EXPORTED_CONFLUENCE` after a repeated export. Forge 8.2.0 verified lookup and persistence of fictional operating procedure page `3407873`. Forge 8.3.0 exported a newly reported incident with that frozen reference to page `3473409`; independent REST v2 readback confirmed it. Forge 8.4.0 uses a SQL lease during export; a concurrent resolver test and a live sequential retry passed, but simultaneous live invocations remain untested. Rovo energy, stored-plan, history, and solar-simulation actions ran in Forge 8.8.0; a direct plan-approval prompt was refused. Lower-privilege live access remains unverified. Forge 8.9.0 includes read-only MCP tool definitions, but no MCP client invocation has been verified. Teamwork Graph remains unimplemented.
- The developer console's distribution details currently show `Stores personal data? No`. This does not match the code: incident reporter, approval actor, outcome actor, and audit actor Atlassian account IDs are retained in Forge SQL. Correct the declaration before any external sharing. The console also requires vendor/security details and the distribution setting remains `Not sharing`.

## NEEDS OWNER DECISION

None identified at this interim stage. The user already chose the 24-hour, 30-minute planning horizon and prioritized a reliable Jira core over bonus integrations.
