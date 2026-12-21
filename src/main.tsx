import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { invoke, view as forgeView } from '@forge/bridge';
import type { PlannerInput, PlannerResult, Strategy } from './domain/planner';
import './styles.css';
import { FacilityEditor } from './FacilityEditor';

type IssueLookup = { found: false } | { found: true; blockers: { titles: string[]; more: boolean } | null; issue: { key: string; summary: string; status: string; dueDate: string | null; updatedAt: string | null } };

function App() {
  const [view, setView] = useState<'demo' | 'workspace' | 'jira'>('demo');
  const [scenario, setScenario] = useState<PlannerInput | null>(null);
  const [strategy, setStrategy] = useState<Strategy>('continuity');
  const [variant, setVariant] = useState<'outage' | 'infeasible'>('outage');
  const [result, setResult] = useState<PlannerResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issueKey, setIssueKey] = useState('');
  const [issueLookup, setIssueLookup] = useState<IssueLookup | null>(null);
  const [issueError, setIssueError] = useState<string | null>(null);

  const [environment, setEnvironment] = useState('Checking deployment…');
  const calculation = useRef(0);
  const lookup = useRef(0);

  function invalidate() {
    calculation.current++;
    setResult(null);
    setBusy(false);
    setError(null);
  }

  useEffect(() => {
    forgeView.getContext().then(({ environmentType, environmentId }) => {
      setEnvironment(environmentType + ' · ' + environmentId.slice(0, 8));
    }).catch(() => setEnvironment('Deployment unknown'));
  }, []);

  useEffect(() => {
    let active = true;
    invoke<PlannerInput>('demoScenario', { variant }).then(data => { if (active) setScenario(data); }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : 'Could not load demonstration data.');
    });
    return () => { active = false; };
  }, [variant]);

  async function calculate() {
    const ticket = ++calculation.current;
    setBusy(true);
    setResult(null);
    setError(null);
    try {
      const plan = await invoke<PlannerResult>('demoPlan', { strategy, variant });
      if (ticket === calculation.current) setResult(plan);
    } catch (cause) {
      if (ticket === calculation.current) setError(cause instanceof Error ? cause.message : 'Recovery calculation failed.');
    } finally {
      if (ticket === calculation.current) setBusy(false);
    }
  }

  async function lookUpIssue(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ticket = ++lookup.current;
    setIssueLookup(null);
    setIssueError(null);
    try {
      const response = await invoke<IssueLookup>('lookupIssue', { key: issueKey.trim().toUpperCase() });
      if (ticket === lookup.current) setIssueLookup(response);
    } catch (cause) {
      if (ticket === lookup.current) setIssueError(cause instanceof Error ? cause.message : 'Issue lookup failed.');
    }
  }

  return <main className="shell">
    <header className="header"><div className="mark">S</div><div><h1>Shiftpow</h1><strong className="eyebrow">{environment}</strong><p>Keep your business running when the grid doesn’t.</p></div></header>
    <nav className="nav" aria-label="Shiftpow sections">
      <button type="button" aria-current={view === 'demo' ? 'page' : undefined} onClick={() => setView('demo')}>Demonstration</button>
      <button type="button" aria-current={view === 'workspace' ? 'page' : undefined} onClick={() => setView('workspace')}>Workspace</button>
      <button type="button" aria-current={view === 'jira' ? 'page' : undefined} onClick={() => setView('jira')}>Jira lookup</button>
    </nav>
    {view === 'demo' && <>
    <section className="panel" aria-labelledby="scenario-title">
      <span className="eyebrow">Fictional demonstration · No Jira changes</span>
      <h2 id="scenario-title">Fictional Nigerian food facility · {variant === 'outage' ? 'grid outage' : 'critical shortage'}</h2>
      <p>Explore a 24 hour recovery schedule in 30 minute slots. This example uses manually supplied energy estimates and fictional production activities.</p>
      <div className="actions"><label htmlFor="variant">Scenario</label><select id="variant" value={variant} onChange={(event) => { setScenario(null); invalidate(); setVariant(event.target.value as 'outage' | 'infeasible'); }}><option value="outage">Grid outage with backups</option><option value="infeasible">All sources unavailable</option></select></div>
      {error && <div role="alert" className="status error">{error}</div>}
      {!scenario && !error && <div role="status" className="status">Loading demonstration scenario…</div>}
      {scenario && <>
        <div className="summary">
          <div><strong>{scenario.resources.length}</strong><span>energy sources</span></div>
          <div><strong>{scenario.equipment.length}</strong><span>equipment items</span></div>
          <div><strong>{scenario.activities.length}</strong><span>production activities</span></div>
        </div>
        <h3>Energy snapshot</h3>
        <div className="table-wrap"><table><thead><tr><th>Source</th><th>Power</th><th>Available energy</th><th>Status</th></tr></thead><tbody>
          {scenario.resources.map((resource) => <tr key={resource.id}><td>{resource.name}</td><td>{resource.capacityKW} kW</td><td>{resource.availableEnergyKWh} kWh</td><td>{resource.available ? 'Available' : 'Unavailable'}</td></tr>)}
        </tbody></table></div>
        <h3>Fictional customer commitments</h3><div className="table-wrap"><table><thead><tr><th>Order</th><th>Activity</th><th>Team</th><th>Deadline</th></tr></thead><tbody>
          {scenario.activities.map((activity) => <tr key={activity.id}><td>{activity.customerOrder ?? 'Internal work'}</td><td>{activity.id.replace('fictional-', '')}</td><td>{activity.responsibleTeam ?? 'Unassigned'}</td><td>Hour {activity.deadlineSlot / 2}</td></tr>)}
        </tbody></table></div>
        <div className="actions"><label htmlFor="strategy">Planning objective</label><select id="strategy" value={strategy} onChange={(event) => { invalidate(); setStrategy(event.target.value as Strategy); }}>
          <option value="continuity">Production continuity</option><option value="deadline">Deadline protection</option><option value="cost">Minimum mandatory operating cost</option>
        </select><button onClick={calculate} disabled={busy}>{busy ? 'Calculating…' : 'Calculate recovery'}</button></div>
      </>}
    </section>
    {result && <section className="panel result" aria-live="polite"><span className="eyebrow">Deterministic planner · {strategy} · {variant === 'outage' ? 'Grid outage' : 'All sources unavailable'}</span>
      <h2>{result.status === 'OPTIMAL' ? 'Feasible recovery plan' : result.status === 'INFEASIBLE' ? 'No feasible plan' : 'Plan could not be verified'}</h2>
      {result.status === 'OPTIMAL' ? <>
        <p><strong>{result.activities.length} of {scenario?.activities.length} production activities scheduled.</strong> {strategy === 'cost' && 'Minimum cost protects mandatory loads and may defer every optional order.'}</p>
        <p>Estimated energy operating cost: {result.cost.toLocaleString('en-NG', { style: 'currency', currency: 'NGN' })}. Fictional input rates are in NGN per kWh. A manager must review any real operational change.</p>
        <div className="table-wrap"><table><thead><tr><th>Order / activity</th><th>Start</th><th>Finish</th></tr></thead><tbody>
          {result.activities.map((activity) => <tr key={activity.activityId}><td>{scenario?.activities.find((item) => item.id === activity.activityId)?.customerOrder ?? 'Internal'} · {activity.activityId.replace('fictional-', '')}</td><td>Hour {(activity.startSlot / 2).toFixed(1)}</td><td>Hour {(activity.endSlot / 2).toFixed(1)}</td></tr>)}
        </tbody></table></div>
        <p>Deferred: {scenario?.activities.filter((item) => !result.activities.some((planned) => planned.activityId === item.id)).map((item) => item.customerOrder ?? item.id).join(', ') || 'None'}.</p>
        <p>{result.allocations.length} half-hour energy allocations checked independently against source and circuit constraints.</p>
      </> : <p>{result.reason}</p>}
    </section>}
    </>}
    {view === 'jira' &&
    <section className="panel result" aria-labelledby="jira-title"><span className="eyebrow">Jira · Read only</span><h2 id="jira-title">Look up a real work item</h2>
      <p>This lookup runs with your Jira permissions. It does not connect the issue to the fictional demonstration or change it.</p>
      <form className="actions" onSubmit={lookUpIssue}><label htmlFor="issue-key">Issue key</label><input id="issue-key" value={issueKey} onChange={(event) => { lookup.current++; setIssueLookup(null); setIssueError(null); setIssueKey(event.target.value); }} placeholder="PROJECT-123" required /><button type="submit">Look up</button></form>
      {issueError && <div role="alert" className="status error">{issueError}</div>}
      {issueLookup && <div role="status" className="status">{issueLookup.found ? <><strong>{issueLookup.issue.key}</strong> · {issueLookup.issue.summary} · {issueLookup.issue.status}{issueLookup.issue.dueDate ? ` · Due ${issueLookup.issue.dueDate}` : ''}</> : 'Issue not found or not visible to you.'}</div>}
      {issueLookup?.found && <section aria-label="Teamwork Graph dependencies">
        <h3>Blocking work · Teamwork Graph</h3>
        {!issueLookup.blockers ? <p>Blocker lookup unavailable. Check linked work in Jira.</p> :
          issueLookup.blockers.titles.length ? <>
            <ul>{issueLookup.blockers.titles.map((title, i) => <li key={i}>{title}</li>)}</ul>
            {issueLookup.blockers.more && <p>More links are available in Jira.</p>}
            <p>Check each blocker’s status in Jira before scheduling. These links do not change the plan.</p>
          </> : <p>No visible blocker links returned. Visibility depends on your permissions.</p>}
      </section>}
    </section>
    }
    {view === 'workspace' && <FacilityEditor />}
  </main>;
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);
