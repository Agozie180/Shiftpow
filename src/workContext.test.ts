import { expect, it, vi, beforeEach } from 'vitest';
import { workContext } from './workContext';

const mock = vi.hoisted(() => ({ jira: vi.fn(), graph: vi.fn() }));
vi.mock('@forge/api', () => ({
  route: String.raw,
  getAppContext: () => ({ installation: { contexts: [{ cloudId: 'site' }] } }),
  default: { asUser: () => ({ requestJira: mock.jira, requestTeamworkGraph: mock.graph }) },
}));

const lookup = () => workContext({ key: 'FOOD-1', cloudId: 'other' });
beforeEach(() => {
  vi.resetAllMocks();
  mock.jira.mockImplementation(async () => Response.json({ id: '123', key: 'FOOD-1', fields: { summary: 'Pack' } }));
});
it('reads incoming blockers with the trusted tenant and numeric issue ID', async () => {
  mock.graph.mockResolvedValue(Response.json({ data: { jiraWorkItemHierarchy: {
    edges: [{ node: { id: 'ari:cloud:jira:site:issue/456' } }], pageInfo: { hasNextPage: true },
  } } }));
  mock.jira.mockResolvedValueOnce(Response.json({ id: '123', key: 'FOOD-1', fields: { summary: 'Pack',
    issuelinks: [{ type: { name: 'Blocks' }, inwardIssue: { id: '456', key: 'FOOD-2', fields: { summary: 'Bake' } } }] } }));
  expect(await lookup()).toMatchObject({ blockers: { titles: ['FOOD-2 · Bake'], more: true } });
  expect(mock.graph).toHaveBeenCalledWith(expect.stringContaining('jiraWorkItemHierarchy'), { id: 'ari:cloud:jira:site:issue/123' });
});
it('does not query hidden Jira work', async () => {
  mock.jira.mockResolvedValue(new Response(null, { status: 404 }));
  expect(await lookup()).toEqual({ found: false });
  expect(mock.graph).not.toHaveBeenCalled();
});
it('distinguishes a successful empty response from unavailable results', async () => {
  const data = { jiraWorkItemHierarchy: { edges: [], pageInfo: { hasNextPage: false } } };
  mock.graph.mockResolvedValueOnce(Response.json({ data })).mockResolvedValueOnce(Response.json({ data, errors: [{}] }))
    .mockRejectedValueOnce(new Error('timeout'));
  expect(await lookup()).toMatchObject({ blockers: { titles: [], more: false } });
  for (let i = 0; i < 2; i++) expect(await lookup()).toMatchObject({ found: true, blockers: null });
});

it('uses the resolver site ahead of installation metadata and ignores payload tenancy', async () => {
  mock.graph.mockResolvedValue(Response.json({ data: { jiraWorkItemHierarchy: {
    edges: [], pageInfo: { hasNextPage: false },
  } } }));
  await workContext({ key: 'FOOD-1', cloudId: 'spoof' }, 'resolver-site');
  expect(mock.graph).toHaveBeenCalledWith(expect.stringContaining('jiraWorkItemHierarchy'),
    { id: 'ari:cloud:jira:resolver-site:issue/123' });
});

it('never resolves issue identifiers from another site', async () => {
  mock.jira.mockResolvedValueOnce(Response.json({ id: '123', key: 'FOOD-1', fields: { summary: 'Pack',
    issuelinks: [{ type: { name: 'Blocks' }, inwardIssue: { id: '456', key: 'FOOD-2', fields: { summary: 'Bake' } } }] } }));
  mock.graph.mockResolvedValue(Response.json({ data: { jiraWorkItemHierarchy: {
    edges: [{ node: { id: 'ari:cloud:jira:other:issue/456' } }], pageInfo: { hasNextPage: false },
  } } }));
  expect(await lookup()).toMatchObject({ found: true, blockers: null });
  expect(mock.jira).toHaveBeenCalledTimes(1);
});
