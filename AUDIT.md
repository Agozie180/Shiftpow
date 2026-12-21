# Shiftpow release verification

## Live blocker check · 21 December 2026

Production 3.1.0 and development 9.5.0 both passed the same signed-in lookup. The Jira REST check confirmed that fictional Batch B (SPOW-7) blocks Packing (SPOW-8). Looking up SPOW-8 returned **SPOW-7 · FICTIONAL Shiftpow Production — Batch B**. Looking up SPOW-7 returned **No visible blocker links returned**. The test link remains available for repeat checks.

The deployed schema rejected `JiraWorkItem.title` and the preview server rejected the `kinds` filter. The app now queries hierarchy IDs, matches same-site graph neighbours against incoming Jira Blocks links, and reads summaries from Jira as the caller. If an expected blocker is absent from the graph result, the app reports the lookup as unavailable. The local suite passed 70 tests.

## Earlier checks · Production 3.0.0 and development 9.0.0

Forge reported both Jira and Confluence up to date in both environments. The approved additional scope was `read:graph:issue:jira`. The local suite passed 68 tests across 13 files, including mocked Graph direction, missing access, partial errors, stale UI clearing, administrator checks and cost comparisons. TypeScript, ESLint and Vite passed.

| Check | Evidence and limit |
| --- | --- |
| Live Jira | The eight SPOW test issues returned no links. No positive blocker fixture was present. |
| Teamwork Graph | Direct API-token request returned HTTP 401. The service requires a supported user context. A positive Forge lookup remains outstanding. |
| External MCP | The app-specific endpoint returned HTTP 401 on initialize and advertised an OAuth authorization server. Discovery metadata was accessible. No authenticated tool result yet. |
| Marketplace | Public Cloud search found no exact Shiftpow listing. Private review status is unknown. Forge sharing remains the installation path. |

See [the verification steps](DEMO.md#verify-blocker-direction-and-external-access). The following production run predates these changes.

## 20 December 2026 · [Source revision 92b1c14](https://github.com/Agozie180/Shiftpow/commit/92b1c1468cce79d4a938f9b0e2438d1a7e8bdf0f) · [GitHub CI](https://github.com/Agozie180/Shiftpow/actions/runs/50651742916)

The local suite passed 62 tests in 12 files. TypeScript, ESLint, the Vite build and authenticated Forge lint passed. The development and production releases ran on the owner's Jira and Confluence site with fictional work. These results cover software behavior and estimated costs only.

## Production record

| Check | Observed in production 2.2.0 |
| --- | --- |
| Installation | Jira and Confluence reported up to date. Jira displayed separate development and production labels. |
| Demo | Grid outage returned ₦18,830. Zero sources returned no feasible plan. Objective and scenario changes cleared stale results. |
| Receipt protection | The development issue set failed preflight in production. Three dedicated production tasks passed. |
| Persistence | The test facility retained its three Jira mappings and Confluence procedure 3407873 after reload. |
| Incident | `39ca60ea-9c7b-46e6-8be0-8b4213d20492` opened automatically with revision 1 and the correct task list. |
| Plan | `6e0cbd34-2876-432f-b075-d03cb7f929fa` was optimal, approved, then applied after a separate confirmation. |
| Jira | Three issue audit events. REST returned `PLANNED` receipts and `shiftpow-planned` on SPOW-6, SPOW-7 and SPOW-8. All remained To Do without due dates. |
| Confluence | After closure, two exports to ITO returned page 3997697 and one export event. REST confirmed the three keys, procedure, APPLIED state and 18,830 estimate in the page body. |
| Rovo | The production analyst returned Order A at hours 1–2, Order B at 7–8 and packing at 13–14 with the correct issue keys and cost. |

## Other evidence

- Development 8.10.0 accepted its own completed receipts and protected the production receipt on SPOW-4. An isolated run on SPOW-5 scheduled one batch for ₦17,780. Jira REST verified the receipt and label. Export retry reused ITO page 3375152. Rovo returned the task key and hours 0–1.
- In an earlier two-incident exercise, SPOW-4 changed from planned to deferred after closure and reuse. A 50% solar reduction on the three-activity food fixture produced ₦20,510, matching a separate local calculation.
- [UI regressions](src/main.test.tsx) exercise late responses, selection, historical currency and closed-incident controls. [Resolver tests](src/apply-resolver.test.ts) simulate partial label failure, retry, permissions, receipt conflicts and concurrent export. [Demo tests](src/domain/demoSetup.test.ts) cover copies with one, two and three tasks.

## Remaining checks

Rovo search displayed duplicate entries within each environment. The environment suffix distinguishes releases. Independent installation, live lower-privilege access, simultaneous live writes, forced transport failures, external MCP access, full accessibility review and customer outcomes remain unverified. The [data inventory](DATA_HANDLING.md) covers retained account IDs and the disclosure correction.

<details>
<summary>Earlier engineering findings and evidence at the time of each fix</summary>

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

</details>
