# Shiftpow research and feasibility

Researched 2026-12-17 and updated 2026-12-18. Recheck mutable platform rules before submission.

## Hackathon

The [official rules](https://codegeist2026.devpost.com/rules) require a Forge app integrated with at least one Atlassian product or capability, a judge installation link, setup instructions, and a public YouTube demonstration under five minutes. The target category is Apps for Specialized Industries. Submission ends December 22, 2026 at noon Pacific. Implementation, design, impact, innovation, and presentation are equally weighted. Bonus categories cover Rovo agents, `rovo:mcp`, Teamwork Graph, and Marketplace publication or submission for listing. A working core takes precedence over bonuses.

## Platform findings

- [Forge SQL](https://developer.atlassian.com/platform/forge/storage-reference/sql/) creates a database per app installation. Foreign keys are unsupported. This is suitable for structured facility, activity, incident, and plan data, with application-level referential checks. SQL cannot make Jira writes atomic with local writes.
- The [Forge SQL data type reference](https://developer.atlassian.com/platform/forge/storage-reference/sql-data-types/) lists `TEXT` at up to 65,535 bytes and `MEDIUMTEXT` at up to 16 MB. Recovery-plan allocation arrays can exceed `TEXT`, so a queued migration widens that column. Forge's lower per-row and response limits still apply and require live testing.
- [Invocation limits](https://developer.atlassian.com/platform/forge/limits-invocation) list 25 seconds for user invocations and 55 seconds for actions. Solver duration must be bounded and benchmarked on Forge.
- [Rovo agent](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-agent) supports executable actions. Jira and Confluence access depends on app installation and configuration.
- [Rovo MCP](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp) exposes action modules. It is Preview; external exposure requires site or organization admin enablement. The manifest permits one `rovo:mcp` module.
- [Teamwork Graph connector](https://developer.atlassian.com/platform/forge/manifest-reference/modules/teamwork-graph-connector) ingests external data using supported schemas. Its terms restrict regulated financial and other sensitive data. [Supported connector types](https://developer.atlassian.com/platform/teamwork-graph/connector-reference/object-types-connectors/overview) include work item and document, but do not list facility, generator, or recovery plan as custom types. Do not mislabel local entities as official graph types.
- [Forge development MCP](https://developer.atlassian.com/platform/forge/ai-development-toolkit/forge-mcp/) is a remote public documentation server at `https://mcp.atlassian.com/v1/forge/mcp`. It does not deploy apps or run CLI commands.
- [Distribution](https://developer.atlassian.com/platform/forge/distribute-your-apps/) requires Sharing for external judge installation. Marketplace distribution may interact with installation-link availability; verify the exact delivery path before listing.

## Market and evidence

The [World Bank Nigeria power-sector report](https://documents1.worldbank.org/curated/en/099061723133022449/pdf/P1762240038c17010bfb5087a5bcc325b5.pdf) documents generator use and unreliable supply. The [World Bank enterprise survey indicator for Nigeria](https://data.worldbank.org/indicator/IC.ELC.OUTG.ZS?locations=NG) is a national indicator; it does not limit the product's relevance to Lagos. Shiftpow addresses businesses across Nigeria, and its fictional demonstration facility is intentionally not assigned to a particular state or city. Do not quote headline loss or cost estimates until methodology and year are confirmed. Marketplace resource-planning products such as [Tempo Capacity Planner](https://marketplace.atlassian.com/apps/1211881/tempo-planner) and [Resource Planning for Jira](https://marketplace.atlassian.com/apps/1278603037) focus on people or project capacity; Shiftpow's intended differentiation is time-indexed energy feasibility linked to Jira decisions. This is a provisional comparison pending detailed listing review.

## Feasibility gates and unknowns

Forge CLI 16.2.0 is installed locally in `.tooling` and authenticated through a Cloud runtime secret plus the supplied Atlassian account email. The app is registered, deployed, and installed on a seeded Jira demo site. Direct Jira REST requests verified administrator access and created fictional demo issues. Scheduled Forge probes verified SQL migrations, a facility insert/read/update/delete cycle, an `OPTIMAL` solver run in 3017 ms, and the per-plan execution lease. The temporary probes were removed in development version 5.12.0. The shared browser still reaches Atlassian sign-in, so the app UI, user-scoped resolver paths, approval, and Jira execution remain unverified. Teamwork Graph ingestion should be attempted only after supported representations and permissions are verified. No first-party smart-meter interface is assumed.

## Jira, Confluence, and Marketplace details

- [Forge authorization](https://developer.atlassian.com/platform/forge/runtime-reference/authorize-api/) supports per-issue `canEdit()` checks. Issue changes should execute as the approving user when supported and recheck Jira state immediately before write. Verify exact fields and scopes on the target developer site.
- [Jira REST v3](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issues) supports issue retrieval and edit. Shiftpow should preserve an audit receipt for each attempted change.
- The official [issue properties API](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-properties/) documents `GET` and `PUT /rest/api/3/issue/{issueIdOrKey}/properties/{propertyKey}`; setting a property requires `write:jira-work` and Browse/Edit issue permissions. The official [edit issue API](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issues/#api-rest-api-3-issue-issueIdOrKey-put) also requires `write:jira-work`. Shiftpow's planned execution uses a per-issue property receipt plus a visible label, only after typed human approval. Live app-scope and partial-retry behavior still require verification.
- [Confluence REST v2 page API](https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page) supports incident reports, subject to the installed app's access and permissions.
- [Marketplace listing](https://developer.atlassian.com/platform/marketplace/listing-forge-apps) needs app metadata and scope justification. Once listed, developer-console installation-link sharing is unavailable for that app, so verify the judge path before listing.

## Solver research

The npm registry reports `highs` 1.16.1 as a WebAssembly mixed-integer solver and `glpk.js` 5.0.0 as a Node/browser GLPK build. Package existence does not establish Forge compatibility. Select a solver only after an actual Forge bundle and runtime benchmark. A time-indexed mixed-integer model is appropriate for the configured 48 slots; the initial capability should cap problem size and return an explicit timeout/unknown status when proof is unavailable.
