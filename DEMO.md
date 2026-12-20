# Shiftpow fictional Nigerian demonstration

This scenario represents a food manufacturer in Nigeria without assigning it to any city or state. All names, orders, energy quantities, costs, and results are fictional. No customer adoption or savings are claimed.

## Demo Jira work

The development demo site is `one-atlas-s9v1u.atlassian.net` (Atlassian reports expiry 2027-03-17). A dedicated project, `SPOW` — **Shiftpow Fictional Nigeria Demo** — contains three verified Task issues:

| Issue | Fictional commitment | Jira due date | Suggested equipment |
| --- | --- | --- | --- |
| `SPOW-1` | Order A, first food batch | 2026-12-18 | Production oven |
| `SPOW-2` | Order B, second food batch | 2026-12-19 | Production oven |
| `SPOW-3` | Order B, packing | 2026-12-19 | Packing line |

Each issue has `shiftpow-demo` and `fictional-data` labels. The demo fixture inside the app is independent and does not silently connect to or change these issues.

## Intended judge walkthrough

1. Open the Shiftpow Jira global page and choose **Demonstration**. Compare the grid-outage and infeasible cases. The former should produce only independently checked feasible allocations; the latter should refuse a plan for mandatory cold storage.
2. Open **Workspace** as a Jira administrator. Check the environment in the header. Enter one to three dedicated test tasks in **Demo Jira keys**, in batch A, batch B, packing order. Choose **Check issues and load fictional setup**. For the full schedule supply all three. If the check reports an unverifiable receipt, use fresh tasks or return to the original installation. Never clear a receipt to bypass the check. Review the fictional estimates, then choose **Save facility**.
3. Inspect the cold store, oven, packing line, circuits, and manually entered grid/diesel/solar/battery estimates. The source observation timestamp marks when the fictional demo values were loaded, not a physical meter reading. The app rejects snapshots older than four hours at planning time.
4. Inspect the three mapped Jira issues, different relative deadlines, and production-to-packing dependencies. The current form supports one selected dependency per activity.
5. Save, report a disruption, calculate and compare recovery options. Inspect scheduled/deferred work and cost. Type the exact plan approval confirmation, then the separate APPLY confirmation to write a Shiftpow issue property and planned/deferred label to the mapped Jira issues.
6. Record actual cost, actual hours, and lessons, or escalate when no feasible option exists. Review the audit trail.
7. For a closed incident, enter the Confluence space key and type the exact export confirmation. The app creates or finds the historical report and records an export audit event. A facility can also link an existing Confluence operating procedure by page ID; the fictional demo procedure is page `3407873` in space `ITO`.

**Verification status:** On 2026-12-18, the installed development app completed a fictional incident through facility refresh, Jira issue snapshot, deterministic continuity plan, approval, application, and outcome recording. Direct Jira REST readback confirmed all three issues retained their status and due dates and gained a matching `shiftpow-planned` label and recovery property. The incident was closed as escalated or unresolved because no physical production took place; actual cost and duration were left blank. A simulated partial-failure retry passed locally; live transport fault injection, concurrent execution, and independent judge installation remain unverified. See `PROGRESS.md`.

**Judge installation status:** Shiftpow production 2.1.0 is deployed and installed in Jira and Confluence on the owner's demo site. Production Workspace saved the fictional facility and calculated one `OPTIMAL` plan at ₦18,830 without applying Jira changes. The developer console shows Sharing with anyone and both products selected, and its signed [judge installation link](JUDGE_INSTALL_URL.txt) opened a Shiftpow Get app page. Independent judge installation, a public demonstration video, and Devpost submission remain outstanding.

A second fictional incident subsequently applied the minimum mandatory cost option. It deferred SPOW-1/2/3, replaced their prior recovery receipts, and changed each visible label from `shiftpow-planned` to `shiftpow-deferred`. Jira REST readback confirmed the new receipts and original due dates and statuses. Both incident outcomes explicitly state that no physical production or measured cost occurred.

Confluence export of fictional closed incident `a94ff097-5612-4479-8d36-0a0989fe629a` created page `3375105` in space `ITO`; a sequential retry found the same page, REST v2 readback confirmed its body, and the app audit showed `EXPORTED_CONFLUENCE`. The fictional operating procedure page `3407873` was verified, saved, and retained after a full app reload. A second fictional incident `6f9fe20c-ad85-4796-969f-7108f255d96f` was escalated without approving or applying a plan, then exported as Confluence page `3473409`; independent REST v2 readback confirmed that its frozen report includes procedure page `3407873`.
