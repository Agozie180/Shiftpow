# Shiftpow judge walkthrough

[Codegeist 2026](https://codegeist2026.devpost.com/) · Apps for Specialized Industries · [Integration guide](README.md#how-shiftpow-uses-partner-tools)

## Choose your starting point

| Access | What you can verify |
| --- | --- |
| Installed Jira app | Open **Jira → Apps → Shiftpow (Production) → Demonstration**. No facility setup or writes. |
| Jira administrator with editable test tasks | Run the recovery workflow in Workspace. Applying changes writes to the selected tasks. |
| Confluence installation and a test space | Link a procedure and publish a closed incident. Space readers can see the report. |
| Rovo access and Jira administrator permission | Query the same saved incident through **Shiftpow analyst (Production)**. |

For a new site, open [the installation URL file](JUDGE_INSTALL_URL.txt) and copy the full URL into your browser. Install for both Jira and Confluence. The examples below use fictional data. Independent installation on another tenant remains unverified.

## 1. Test a plan and a refusal

Choose **Grid outage with backups → Production continuity → Calculate recovery**. Expect three activities and an estimated ₦18,830. Change to **Minimum mandatory operating cost**. The earlier result should disappear immediately. Recalculate to see ₦15,050 with all optional production deferred.

Start a calculation and switch to **All sources unavailable**. An earlier response must not reappear. Calculate again. Expect **No feasible plan** because cold storage must stay powered.

## 2. Prepare disposable work

Create three clearly fictional, editable Jira tasks for batch A, batch B and packing. In **Workspace → Demo Jira keys**, enter their keys in that order, separated by commas. One or two keys also work for a shorter exercise. The full example needs all three.

Choose **Check issues and load fictional setup**. This checks Jira visibility and prior recovery receipts before populating the form. Review the circuit assignments, continuous cold load, oven startup demand, deadlines and backup rates. Optionally enter a numeric **Confluence page ID** and choose **Verify and add page**. Choose **Save facility**. Reload Jira and select the saved facility to check persistence.

| Owner's installation only | Environment prefix | Dedicated test keys |
| --- | --- | --- |
| Production 3.1.0 | `6D09C46A` | `SPOW-6, SPOW-7, SPOW-8` |
| Development 9.5.0 | `152C7E27` | `SPOW-1, SPOW-2, SPOW-3` |

The original development receipts are visible to both installations through Jira. Each installation has its own SQL history. If the app cannot verify a receipt, switch to its owning environment or use fresh test issues. Do not delete the property. Use the same keys in the same order to refresh the matching fictional setup. Observations expire after four hours.

## 3. Compare and decide

1. Select **Production continuity** and **Calculate saved facility** for a preview. Changing the objective should clear the preview.
2. Select **Grid outage**, describe the fictional event and choose **Report disruption**. Confirm that the new incident opens with its own ID, revision and issue list.
3. Use **Calculate and save continuity option**. Change the objective and save deadline and cost alternatives. Expand each result. Check the deferred list before comparing prices.
4. On a draft you will discard, type `REJECTED <plan-id>` and choose **Reject plan**. On the verified continuity draft, type `APPROVED <plan-id>` and choose **Approve plan**. Use each displayed ID without angle brackets. An incomplete confirmation should leave the button disabled.
5. Only for the disposable issues, type `APPLY <plan-id>` and choose **Apply to Jira**. Check for `APPLIED` and one `APPLIED_ISSUE` event per task. Verify the label on each issue, unchanged workflow status and due date. If execution is interrupted, review the audit trail before retrying the same approved plan.

## 4. Close and verify

Record the simulated outcome and clearly identify it as fictional in **Operational lessons**. Leave unmeasured cost and hours blank. Recovery requires an applied plan. An unresolved incident can be escalated. Choose **Record final outcome**. A closed incident should have no calculation or apply controls.

Enter the test space key and `EXPORT <incident-id>`. Choose **Export report** and find **Shiftpow incident <incident-id>** in Confluence. Check the frozen observations, mapped issues, procedure reference, options and lessons. Repeat the confirmation in the same space. Expect the same page ID and one export event.

## 5. Ask Rovo to verify the decision

Choose the analyst with the same environment suffix as the app. If multiple matches appear, verify the facility and incident ID first. Ask “Retrieve the stored recovery options for incident `<incident-id>`. Show the state, cost, Jira keys, customer orders and hours.” Compare against the [production record](AUDIT.md#production-record). A separate solar simulation uses current saved observations, so refresh stale estimates first.


## Verify blocker direction and external access

1. Use two disposable Jira issues. Link the baking issue so it **blocks** packing. Record both keys and the exact baking summary.
2. In Shiftpow → Jira lookup, look up packing. Check for the baking summary under **Blocking work · Teamwork Graph**. Reverse the lookup to check direction. An empty list alone cannot verify the integration.
3. In Atlassian Administration, select Apps → Sites → your site → Connected apps → Shiftpow. Review which [MCP tools](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/) your site permits. External exposure is off by default.
4. For this published Forge build, connect an OAuth-capable MCP client to `https://mcp.atlassian.com/forge/576c3c6f-4c89-4006-b5fd-5b5490968b5d`. For your own build, substitute your app UUID. Choose the same site and a Jira administrator account.
5. Run `tools/list`. Use the returned blocker tool name in `tools/call` with the packing key as `key`. Compare the title with step 2. Record the tool name, site, timestamp and matching result without tokens. A Rovo chat response or OAuth challenge alone does not establish external invocation.
