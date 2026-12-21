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
    edges: [{ node: { id: 'id', title: 'Bake' } }], pageInfo: { hasNextPage: true },
  } } }));
  expect(await lookup()).toMatchObject({ blockers: { titles: ['Bake'], more: true } });
  expect(mock.graph).toHaveBeenCalledWith(expect.stringContaining('[BLOCKED_BY]'), { id: 'ari:cloud:jira:site:issue/123' });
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
