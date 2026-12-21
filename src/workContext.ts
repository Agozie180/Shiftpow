import api, { getAppContext, route } from '@forge/api';
import { z } from 'zod';

const dependencies = `query Shiftpow_blockers($id: ID!) {
  jiraWorkItemHierarchy(id: $id) {
    edges { node { ... on JiraWorkItem { id } } }
    pageInfo { hasNextPage }
  }
}`;

const graphResponse = z.object({
  errors: z.array(z.unknown()).optional(),
  data: z.object({ jiraWorkItemHierarchy: z.object({
    edges: z.array(z.object({ node: z.object({ id: z.string() }) })),
    pageInfo: z.object({ hasNextPage: z.boolean() }),
  }) }),
});

type IssueLink = { type: { name: string }; inwardIssue?: { id: string; key: string; fields: { summary: string } } };

async function readBlockers(issueId: string, links: IssueLink[], cloudId?: string) {
  // Only use trusted installation context, never a tenant ID supplied by a client.
  try {
    const sites = new Set(cloudId ? [cloudId] : getAppContext().installation?.contexts.map(c =>
      c.cloudId ?? c.toString().match(/^ari:cloud:jira::site\/([a-f0-9-]+)$/i)?.[1]).filter(Boolean));
    const [site] = sites;
    if (sites.size !== 1 || !site) {
      console.warn('Teamwork Graph: no unique installation site');
      return null;
    }
    const response = await api.asUser().requestTeamworkGraph(dependencies,
      { id: `ari:cloud:jira:${site}:issue/${issueId}` });
    if (!response.ok) {
      console.warn('Teamwork Graph HTTP', response.status);
      return null;
    }
    const raw = await response.json();
    const result = graphResponse.safeParse(raw);
    if (!result.success || result.data.errors?.length) {
      const errors = z.object({ errors: z.array(z.object({ extensions: z.object({ code: z.string() }).optional() })) }).safeParse(raw);
      console.warn('Teamwork Graph response', errors.data?.errors[0]?.extensions?.code ?? 'unexpected shape',
        result.error?.issues[0]?.path.join('.'));
      return null;
    }
    const { edges, pageInfo } = result.data.data.jiraWorkItemHierarchy;
    // The preview service rejects the kinds filter. Intersect graph neighbours with
    // incoming Jira Blocks links so a parent or downstream task cannot become a blocker.
    const neighbours = new Set(edges.map(({ node }) => node.id));
    const blockers = links.flatMap(link =>
      link.type.name === 'Blocks' && link.inwardIssue ? [link.inwardIssue] : []);
    const matched = blockers.filter(issue => neighbours.has(`ari:cloud:jira:${site}:issue/${issue.id}`));
    if (matched.length !== blockers.length) {
      console.warn('Teamwork Graph: incomplete blocker coverage', edges.length, blockers.length);
      return null;
    }
    return { titles: matched.slice(0, 10).map(item => item.key + ' · ' + item.fields.summary),
      more: pageInfo.hasNextPage || matched.length > 10 };
  } catch (error) {
    console.warn('Teamwork Graph exception', error instanceof Error ? error.name : 'unknown');
    // Missing graph permission must not hide the original Jira issue.
    return null;
  }
}

export async function workContext(payload: unknown, cloudId?: string) {
  const { key } = z.object({ key: z.string().regex(/^[A-Z][A-Z0-9_]*-[1-9][0-9]*$/) }).parse(payload);
  const response = await api.asUser().requestJira(route`/rest/api/3/issue/${key}?fields=summary,status,duedate,updated,issuelinks`);
  if (response.status === 404) return { found: false as const };
  if (!response.ok) throw new Error(`Jira issue lookup failed (${response.status}).`);
  const body = await response.json() as { id: string; key: string; fields: { issuelinks?: IssueLink[]; summary: string; status?: { name: string }; duedate?: string | null; updated?: string } };
  return { found: true as const, issue: {
    id: body.id, key: body.key, summary: body.fields.summary,
    status: body.fields.status?.name ?? 'Unknown', dueDate: body.fields.duedate ?? null,
    updatedAt: body.fields.updated ?? null,
  }, blockers: await readBlockers(body.id, body.fields.issuelinks ?? [], cloudId),
  guidance: 'Only visible Teamwork Graph blocker links are shown. Check status in Jira before scheduling. Null means unavailable.' };
}
