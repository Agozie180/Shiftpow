# Shiftpow judge package

**Category:** Apps for Specialized Industries  
**Tagline:** Keep your business running when the grid doesn't.

## Product description

Shiftpow is an Atlassian Forge application for businesses planning work during an electricity disruption. It combines manually entered, timestamped energy availability with equipment requirements and real Jira work. A deterministic 24-hour planner uses 30-minute slots to compare production continuity, deadline protection, and operating cost while preserving configured mandatory loads and electrical compatibility. Authorized administrators can report an incident, review options, explicitly approve a feasible plan, and separately confirm Jira issue updates. Closed incidents can be exported to Confluence for organizational memory.

The demonstration uses a **fictional Nigerian food facility** with cold storage, production and packing equipment, diesel, solar, battery, and unavailable grid power. It is not a claim about a customer, measured savings, or physical equipment control. The app is intended for organizations across Nigeria and other regions with uncertain energy supply.

## Verified development evidence

- On the owner's development Jira site, an authorized fictional recovery plan was applied to three `SPOW` issues. Independent Jira REST readback confirmed the plan receipts and planned or deferred labels. A simulated partial Jira label-write failure and retry passed locally.
- The deterministic planner returned a feasible 24-hour result for the fictional outage and refused the deliberately infeasible mandatory cold-storage scenario in local tests.
- The development Confluence installation created fictional incident reports, including a frozen operating-procedure reference. Independent REST v2 readback confirmed the stored report content.
- The read-only Rovo agent invoked live energy, incident-history, stored-plan, and solar-reduction actions. One direct instruction to approve and apply Jira work was refused.
- Production Forge version 2.1.0 was installed on the owner's Jira and Confluence demo site. The production UI saved the fictional facility, retained it after reload, and calculated an `OPTIMAL` continuity result scheduling three activities at an estimated **₦18,830**. Its separate all-sources-unavailable demonstration returned **No feasible plan** without an allocation. It also verified a fictional Confluence procedure page by ID. No production Jira execution or Confluence export was tested.

## What is not verified

Independent judge installation; production approval and Jira execution; lower-privilege live authorization; simultaneous live Jira APPLY or Confluence export; external MCP client invocation; Teamwork Graph integration; Marketplace listing; and real-world operating outcomes. Manual energy observations can become stale and are not meter readings.

## Judge walkthrough

1. Install the app in Jira and Confluence using the signed production distribution link in [JUDGE_INSTALL_URL.txt](JUDGE_INSTALL_URL.txt). The link was opened and displayed the Shiftpow installation page; an installation on an independent site has not been verified.
2. Open the Shiftpow Jira global page. In **Demonstration**, compare the fictional outage with the infeasible case. The infeasible case should have no recommended plan.
3. In **Workspace**, load the clearly labeled fictional SPOW setup. Review its kW capacities, kWh reserves, costs in NGN, circuits, mandatory cold-storage load, and mapped Jira work. Save the facility.
4. Calculate the three objectives. Report a fictional grid outage and review the frozen Jira and energy context. Approval and APPLY are distinct typed confirmations and must be performed only on the dedicated demo issues by an authorized administrator.
5. Close the fictional incident with an explicit outcome, then export its report to the selected Confluence space. The export is separately confirmed and audited.
6. Ask the read-only Shiftpow Rovo agent for current manual energy observations, prior incidents, stored options, or a 50% solar-reduction simulation.

## Video outline (under five minutes)

0:00–0:35 — Explain the nationwide Nigerian energy-uncertainty problem and the fictional food facility.  
0:35–1:10 — Show circuits, mandatory cold storage, manual energy snapshots, and Jira mappings.  
1:10–2:10 — Report the outage and compare deterministic feasible options, cost, scheduled work, and deadlines.  
2:10–2:45 — Show the infeasible case refusing to relax mandatory cold storage.  
2:45–3:35 — Show typed approval, separate Jira APPLY, issue receipt and audit trail using fictional demo issues.  
3:35–4:15 — Close the incident and show its Confluence report.  
4:15–4:45 — Ask Rovo for a 50% solar-reduction scenario and state that it cannot approve or execute Jira changes.  
4:45–4:55 — Summarize what is verified and that energy inputs are manual.

## Distribution status and remaining requirements

- The developer console shows **Sharing with anyone**, Jira and Confluence selected, **Stores personal data: Yes**, support contact `agoziecrypto@gmail.com`, and the [public privacy notice](https://shiftpow-privacy.velvetshortbread128.chatgpt.site). The signed installation link opened a Shiftpow **Get app** page. [DATA_HANDLING.md](DATA_HANDLING.md) inventories stored fields.
- Verify an independent installation on a site other than the owner's demo site.
- Record and publicly upload the demonstration video, then submit the actual link and app installation instructions to Devpost before the verified deadline.
