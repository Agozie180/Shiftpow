# Shiftpow data handling inventory

This inventory describes the current Forge implementation. It is evidence for the developer-console personal-data declaration, not a published privacy policy.

## Stored per app installation

- Facility configuration: facility name, equipment, circuit compatibility, energy estimates in kW and kWh, fuel quantities and units, costs in the configured currency, Jira issue keys, customer-order text, responsible-team text, and Confluence procedure page IDs and titles.
- Incident snapshots: the facility configuration, disruption description, Jira issue IDs and keys, status, due date and update timestamp, prior Shiftpow receipt, reporting timestamp, and the reporting user's Atlassian account ID.
- Recovery plans: deterministic solver input hash, option, result, allocations, approval state, approving user's Atlassian account ID, and approval timestamp.
- Outcomes and audit events: actual cost and hours when entered, lessons, event details and timestamps, and acting users' Atlassian account IDs.
- Short-lived execution leases for duplicate Jira application and Confluence export prevention.

Forge SQL isolates installations. Administrator-only resolvers and read-only Rovo actions require the calling user's Jira `ADMINISTER` permission. The Jira issue lookup uses the calling user's Jira permissions. The Confluence export uses the installed app identity after an administrator's explicit typed confirmation.

## External writes

After separate typed human approval and application confirmation, Shiftpow writes a `shiftpow-recovery` property and a planned or deferred label to mapped Jira issues. After an explicit export confirmation, it creates or finds a closed-incident report in the selected Confluence space. The report can include incident descriptions, mapped issue keys, operating procedure references, estimates, and recorded outcomes.

## Disclosure and retention limits

The developer-console declaration must say **Yes** to storing personal data because account IDs persist in Forge SQL. The current app has no self-service deletion or retention schedule. Do not publish a privacy policy promising a deletion interval or user controls that are not implemented. Do not enable external installation sharing until the declaration and accurate contact and policy details are supplied.
