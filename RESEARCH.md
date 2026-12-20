# Shiftpow research and implementation decisions

Reviewed 20 December 2026 for [Atlassian Codegeist 2026](https://codegeist2026.devpost.com/).

## Hackathon

The [official rules](https://codegeist2026.devpost.com/rules) require a Forge app integrated with at least one Atlassian product or capability, a judge installation link, setup instructions, and a public YouTube demonstration under five minutes. The target category is Apps for Specialized Industries. Submission ends December 22, 2026 at noon Pacific. Implementation, design, impact, innovation, and presentation are equally weighted. Bonus categories cover Rovo agents, `rovo:mcp`, Teamwork Graph, and Marketplace publication or submission for listing. A working core takes precedence over bonuses.

The event theme is **Build with context. Ship with confidence.** The manufacturing example combines Jira commitments, manual energy inputs and Confluence procedures. The [submission guide](SUBMISSION.md) separates event requirements from completed work.

## Platform references

- [Forge SQL](https://developer.atlassian.com/platform/forge/storage-reference/sql/) provides installation-scoped storage. Application validation checks references between records.
- The [Forge SQL data type reference](https://developer.atlassian.com/platform/forge/storage-reference/sql-data-types/) informed the use of MEDIUMTEXT for solver results.
- [Invocation limits](https://developer.atlassian.com/platform/forge/limits-invocation) motivate bounded models and a three-issue limit on changes per invocation.
- [Rovo agent](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-agent) uses five administrator-gated read-only actions.
- The official [Forge Action module](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-action/) defines how the analyst calls the functions in [agent.ts](src/agent.ts).
- [Rovo MCP](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp) is declared using the same actions. External client invocation remains unverified.
- [Teamwork Graph connector](https://developer.atlassian.com/platform/forge/manifest-reference/modules/teamwork-graph-connector) was evaluated. The released app does not ingest or query graph data.
- [Distribution](https://developer.atlassian.com/platform/forge/distribute-your-apps/) uses Forge sharing for the signed installation URL.
- [Jira REST v3](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issues) provides issue reads and label edits under the caller’s identity.
- The official [issue properties API](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issue-properties/) provides the durable recovery receipt on each mapped issue.
- [Confluence REST v2 page API](https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/) supports procedure checks and historical report publishing under the installation identity.
- [Marketplace listing](https://developer.atlassian.com/platform/marketplace/listing-forge-apps) is separate from the signed installation link. No listing is claimed.

## Market context

The [World Bank Nigeria power-sector report](https://documents1.worldbank.org/curated/en/099061723133022449/pdf/P1762240038c17010bfb5087a5bcc325b5.pdf) documents generator use and unreliable supply. The [World Bank enterprise survey indicator for Nigeria](https://data.worldbank.org/indicator/IC.ELC.OUTG.ZS?locations=NG) is a national indicator; it does not limit the product's relevance to Lagos. Shiftpow addresses businesses across Nigeria, and its fictional demonstration facility is intentionally not assigned to a particular state or city.

## Solver selection

Shiftpow uses [HiGHS](https://www.npmjs.com/package/highs) through WebAssembly in Forge. Live development and production runs verified both a feasible recovery and a mandatory-load refusal. [The audit](AUDIT.md) records the tested inputs and remaining limits. No measured customer savings or broad solver performance benchmark is claimed.
