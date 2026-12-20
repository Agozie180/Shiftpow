# Shiftpow · Codegeist 2026

**Event** — [Atlassian Codegeist 2026: Build with context. Ship with confidence.](https://codegeist2026.devpost.com/)

**Category** — Apps for Specialized Industries · Manufacturing

**Deadline** — 22 December 2026, 12:00 PST / 20:00 UTC / 21:00 WAT

**Access** — [Signed installation URL file](JUDGE_INSTALL_URL.txt) · [Judge instructions](DEMO.md) · [Verified results](AUDIT.md)

## Pitch

When the grid goes down, a food manufacturer has to choose which orders can still ship without interrupting cold storage. Shiftpow combines the team's Jira work with manually observed electricity, fuel, solar and battery capacity. A manager can compare schedules, see which orders would be deferred and explicitly authorize a plan. The production example schedules all three activities at an estimated ₦18,830. With no power available, the same planner refuses to compromise mandatory cooling.

## Technology and event fit

Shiftpow runs on Atlassian Forge. A Jira global page collects facility and order constraints. Forge SQL preserves the decision inputs, alternatives and audit trail. A HiGHS model schedules work across 48 half-hour slots, with independent checks before approval. Jira receives planned or deferred labels and a receipt. Confluence preserves the outcome. Rovo retrieves that decision and runs read-only solar scenarios. [Partner tools and implementation](README.md#how-shiftpow-uses-partner-tools)

| Event consideration | Demonstrable evidence |
| --- | --- |
| Best Agents | The production Rovo agent returned the three correct Jira keys, order names, start and finish hours, plan state and cost from an incident ID. |
| Best app with Atlassian MCP | The Forge manifest declares five read-only tools. Verify access from an external client before claiming a successful external demonstration. |
| Teamwork Graph and Marketplace | No Graph integration or Marketplace listing evidence. Forge sharing provides judge access. |

## Suggested video · 4 minutes 40 seconds

| Time | Show | Point to make |
| --- | --- | --- |
| 0:00–0:30 | Two customer orders and the cold store | Explain why a generator rating alone cannot tell the manager what can ship. |
| 0:30–1:15 | The saved facility, circuits and task mappings | Distinguish instant power from energy available over a shift. |
| 1:15–2:00 | Continuity, minimum cost and the zero-source refusal | Compare work completed alongside cost. Explain the mandatory load. |
| 2:00–3:00 | A reported disruption, approval and separate application | Show the actual Jira label and the audit event. |
| 3:00–3:45 | Closed incident and Confluence report | Show the frozen procedure and leave unmeasured outcomes blank. |
| 3:45–4:40 | Rovo retrieval and solar simulation | Compare the stored result with a hypothetical scenario and identify the human decision point. |

## Submission checklist

- The developer console previously showed **Sharing with anyone** for Jira and Confluence and **Stores personal data** set to **Yes**. Recheck the [privacy notice](https://shiftpow-privacy.velvetshortbread128.chatgpt.site) and signed installation URL from an independent site.
- Publish a public YouTube demonstration under five minutes. Include the video URL, installation link, category, technology explanation and applicable bonus evidence in the [Devpost form](https://codegeist2026.devpost.com/).
- Confirm submission before the deadline. This repository records the technical evidence only. It does not establish submission or prize eligibility.
