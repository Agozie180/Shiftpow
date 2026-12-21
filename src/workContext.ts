import api, { getAppContext, route } from '@forge/api';
import { z } from 'zod';

const dependencies = `query Shiftpow_blockers($id: ID!) {
  jiraWorkItemHierarchy(id: $id, kinds: [BLOCKED_BY]) {
    edges { node { ... on JiraWorkItem { id title } } }
    pageInfo { hasNextPage }
  }
}`;

const graphResponse = z.object({
  errors: z.array(z.unknown()).optional(),
  data: z.object({ jiraWorkItemHierarchy: z.object({
    edges: z.array(z.object({ node: z.object({ id: z.string(), title: z.string() }) })),
    pageInfo: z.object({ hasNextPage: z.boolean() }),
  }) }),
});

async function readBlockers(issueId: string) {
  // Only use trusted installation context, never a tenant ID supplied by a client.
  try {
    const sites = new Set(getAppContext().installation?.contexts.map(c => c.cloudId).filter(Boolean));
    const [site] = sites;
    if (sites.size !== 1 || !site) return null;
    const response = await api.asUser().requestTeamworkGraph(dependencies,
      { id: `ari:cloud:jira:${site}:issue/${issueId}` });
    if (!response.ok) return null;
    const result = graphResponse.safeParse(await response.json());
    if (!result.success || result.data.errors?.length) return null;
    const { edges, pageInfo } = result.data.data.jiraWorkItemHierarchy;
    return { titles: edges.slice(0, 10).map(edge => edge.node.title),
      more: pageInfo.hasNextPage || edges.length > 10 };
  } catch {
    // Missing graph permission must not hide the original Jira issue.
    return null;
  }
}

export async function workContext(payload: unknown) {
  const { key } = z.object({ key: z.string().regex(/^[A-Z][A-Z0-9_]*-[1-9][0-9]*$/) }).parse(payload);
  const response = await api.asUser().requestJira(route`/rest/api/3/issue/${key}?fields=summary,status,duedate,updated`);
  if (response.status === 404) return { found: false as const };
  if (!response.ok) throw new Error(`Jira issue lookup failed (${response.status}).`);
  const body = await response.json() as { id: string; key: string; fields: { summary: string; status?: { name: string }; duedate?: string | null; updated?: string } };
  return { found: true as const, issue: {
    id: body.id, key: body.key, summary: body.fields.summary,
    status: body.fields.status?.name ?? 'Unknown', dueDate: body.fields.duedate ?? null,
    updatedAt: body.fields.updated ?? null,
  }, blockers: await readBlockers(body.id),
  guidance: 'Only visible Teamwork Graph blocker links are shown. Check status in Jira before scheduling. Null means unavailable.' };
}
