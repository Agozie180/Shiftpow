# Shiftpow privacy notice

Effective 21 December 2026

Shiftpow is an Atlassian Forge application operated by Chiagozie. For questions about this notice or data handled by Shiftpow, contact **agoziecrypto@gmail.com**.

## Data the app handles

An authorized Jira administrator may enter facility names, equipment and circuit details, manually observed energy resources, operating costs, work requirements, customer-order descriptions, responsible teams, disruption descriptions, outcomes, and lessons. The Jira lookup displays the issue summary and queries Teamwork Graph for visible blocking issue titles using the site and issue IDs. Shiftpow does not persist those blocker results. Demo setup checks selected issue keys and existing recovery receipts before loading the form. The app reads configured Jira issue identifiers, status, due dates, update timestamps, and existing Shiftpow recovery properties. It may read Confluence procedure page IDs and titles selected by the administrator.

Shiftpow stores these records in Forge SQL for the Atlassian app installation. Incident, approval, outcome, and audit records also store Atlassian account IDs of the people taking those actions. Saved recovery plans retain calculated schedules, energy allocations, input hashes, and decision history. A Confluence export can publish a selected closed incident's report into the selected space after explicit confirmation. An approved recovery plan can write a recovery property and planned or deferred label to mapped Jira issues after a separate explicit confirmation.

## Purpose and access

The app uses this data to analyze energy disruptions, compare deterministic recovery options, coordinate authorized Jira work, and preserve incident history. The Workspace and read-only Rovo actions require the caller's Jira administrator permission. The Jira issue lookup uses the caller's Jira permissions. Confluence procedure checks and report exports use the installed app's access. An administrator confirms the export and selects the space. People with access to the report may see details such as issue keys, procedure titles and operational lessons.

The read-only analyst can return customer-order descriptions, scheduled work hours, Jira issue keys and incident history to an authorized administrator. If the site enables external MCP access, authorized clients may receive those results, blocker titles and procedure references. Review client data handling before connecting. Solar simulations use a copy of the manual estimates. See the [data inventory](DATA_HANDLING.md) for the fields involved.

Shiftpow does not operate electrical equipment. Its energy observations are manually entered estimates, not live meter readings. The current app has no external smart-meter integration or independent analytics service.

## Retention and requests

The current app retains saved facility, incident, plan, outcome, and audit records without an automatic expiration or self-service deletion control. Jira issue properties, labels and exported Confluence pages remain in their respective products. Atlassian hosts the Forge app and its storage. Atlassian's platform terms and retention behavior also apply. For a request about Shiftpow's saved data, contact the address above and identify the relevant Atlassian site and installation. Do not send secrets or sensitive operational details by email.

## Changes

This notice may be updated when the app's data handling changes. The effective date will change with an update.
