import React, { useEffect, useRef, useState } from 'react';
import { invoke } from '@forge/bridge';
import { equipmentSchema, parseSolarForecast, resourceSchema, type EnergyResource, type Equipment } from './domain/energy';
import type { Facility } from './storage/facilities';
import { activitySchema } from './domain/activity';
import type { PlannerResult, Strategy } from './domain/planner';
import type { IncidentRecord } from './storage/incidents';
import type { z } from 'zod';
import type { incidentTypeSchema } from './domain/incident';
import type { RecoveryPlanRecord } from './storage/plans';
import { demoSetup } from './domain/demoSetup';

type Saved = { facility: Facility; revision: number };
type ResourceKind = EnergyResource['kind'];

function deferredIssues(incident: IncidentRecord | undefined, result: RecoveryPlanRecord['result']): string {
  if (!incident || result.status !== 'OPTIMAL') return '';
  const planned = new Set(result.activities.map((activity) => activity.activityId));
  return incident.snapshot.facility.activities.filter((activity) => !planned.has(activity.id))
    .map((activity) => activity.jiraIssueKey).join(', ');
}

function emptyFacility(): Facility {
  return { id: `facility-${crypto.randomUUID()}`, name: '', currency: 'NGN',
    resources: [], equipment: [], activities: [], alwaysOnEquipmentIds: [] };
}

export function FacilityEditor() {
  const [saved, setSaved] = useState<Saved[]>([]);
  const [facility, setFacility] = useState<Facility>(emptyFacility);
  const [revision, setRevision] = useState<number | null>(null);
  const [procedurePageId, setProcedurePageId] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [strategy, setStrategy] = useState<Strategy>('continuity');
  const [plan, setPlan] = useState<{ result: PlannerResult; facilityRevision: number; calculatedAt: string } | null>(null);
  const [incidentType, setIncidentType] = useState<z.infer<typeof incidentTypeSchema>>('grid_outage');
  const [incidentDescription, setIncidentDescription] = useState('');
  const [incidentId, setIncidentId] = useState(() => crypto.randomUUID());
  const [incidents, setIncidents] = useState<IncidentRecord[]>([]);
  const [selectedIncidentId, setSelectedIncidentId] = useState('');
  const [incidentPlanId, setIncidentPlanId] = useState(() => crypto.randomUUID());
  const [recoveryPlans, setRecoveryPlans] = useState<RecoveryPlanRecord[]>([]);
  const [decisionText, setDecisionText] = useState('');
  const [outcome, setOutcome] = useState({ resolution: 'RECOVERED' as 'RECOVERED' | 'ESCALATED', actualCost: '', actualHours: '', lessons: '' });
  const [audit, setAudit] = useState<{ action: string; actorId: string; at: string; detail: unknown }[]>([]);
  const [confluenceSpaceKey, setConfluenceSpaceKey] = useState('');
  const [exportConfirmation, setExportConfirmation] = useState('');
  const [exportedPage, setExportedPage] = useState<{ pageId: string; spaceKey: string } | null>(null);
  const [equipmentDraft, setEquipmentDraft] = useState({ name: '', circuitId: '', runningKW: '', startupKW: '', mandatory: false });
  const [resourceDraft, setResourceDraft] = useState({ name: '', kind: 'grid' as ResourceKind, circuits: '', capacityKW: '',
    availableEnergyKWh: '', costPerKWh: '', fuelQuantity: '', fuelUnitsPerKWh: '', batteryReserveKWh: '', solarForecast: '', available: true });
  const [activityDraft, setActivityDraft] = useState({ jiraIssueKey: '', equipmentId: '', durationHours: '', earliestHour: '0',
    deadlineHour: '24', impact: '', mandatory: false, dependencyId: '', customerOrder: '', responsibleTeam: '' });

  const [demoKeys, setDemoKeys] = useState('');
  const loadVersion = useRef(0);

  function clearIncident() {
    setSelectedIncidentId(''); setRecoveryPlans([]); setAudit([]);
    setDecisionText(''); setExportConfirmation(''); setExportedPage(null); setConfluenceSpaceKey('');
    setOutcome({ resolution: 'RECOVERED', actualCost: '', actualHours: '', lessons: '' });
    setIncidentPlanId(crypto.randomUUID());
  }

  function clearFacility() {
    clearIncident();
    setPlan(null); setIncidents([]); setIncidentDescription(''); setIncidentId(crypto.randomUUID());
    setProcedurePageId(''); setNotice(''); setError(''); setIncidentType('grid_outage');
    setStrategy('continuity');
    setActivityDraft(draft => ({ ...draft, equipmentId: '', dependencyId: '', jiraIssueKey: '' }));
  }

  async function refresh() {
    const version = ++loadVersion.current;
    setBusy(true);
    try {
      const rows = await invoke<Saved[]>('listFacilities');
      if (version !== loadVersion.current) return;
      setSaved(rows);
      const current = rows.find(row => row.facility.id === facility.id);
      if (current && revision !== null && unsaved) {
        setNotice('Local edits retained. To discard them, select New facility and reopen the saved facility.');
      } else if (current && revision !== null) {
        clearFacility();
        setFacility(current.facility); setRevision(current.revision);
        await refreshIncidents(current.facility.id);
      }
    } catch (cause) {
      if (version === loadVersion.current) setError(cause instanceof Error ? cause.message : 'Could not load facilities.');
    } finally { if (version === loadVersion.current) setBusy(false); }
  }

  async function refreshIncidents(id: string) {
    try { setIncidents(await invoke<IncidentRecord[]>('listIncidents', { facilityId: id })); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load incidents.'); }
  }

  async function openFacility(selected: Saved | undefined) {
    clearFacility();
    setFacility(selected?.facility ?? emptyFacility());
    setRevision(selected?.revision ?? null);
    if (selected) {
      setBusy(true);
      try { await refreshIncidents(selected.facility.id); }
      finally { setBusy(false); }
    }
  }

  useEffect(() => { void refresh(); }, []);

  function addEquipment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    try {
      const item: Equipment = equipmentSchema.parse({ id: `equipment-${crypto.randomUUID()}`, facilityId: facility.id,
        name: equipmentDraft.name, circuitId: equipmentDraft.circuitId,
        runningKW: Number(equipmentDraft.runningKW), startupKW: Number(equipmentDraft.startupKW), available: true });
      setFacility({ ...facility, equipment: [...facility.equipment, item],
        alwaysOnEquipmentIds: equipmentDraft.mandatory ? [...facility.alwaysOnEquipmentIds, item.id] : facility.alwaysOnEquipmentIds });
      setEquipmentDraft({ name: '', circuitId: '', runningKW: '', startupKW: '', mandatory: false });
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Invalid equipment.'); }
  }

  function addResource(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    try {
      const kind = resourceDraft.kind;
      const item: EnergyResource = resourceSchema.parse({ id: `resource-${crypto.randomUUID()}`, facilityId: facility.id,
        name: resourceDraft.name, kind, circuitIds: resourceDraft.circuits.split(',').map((part) => part.trim()).filter(Boolean),
        available: resourceDraft.available, capacityKW: Number(resourceDraft.capacityKW),
        availableEnergyKWh: Number(resourceDraft.availableEnergyKWh), costPerKWh: Number(resourceDraft.costPerKWh),
        observedAt: new Date().toISOString(),
        ...(kind === 'solar' ? { capacityBySlotKW: parseSolarForecast(resourceDraft.solarForecast) } : {}),
        ...(['diesel', 'petrol', 'gas'].includes(kind) ? { fuelQuantity: Number(resourceDraft.fuelQuantity),
          fuelUnit: kind === 'gas' ? 'cubic_metre' : 'litre', fuelUnitsPerKWh: Number(resourceDraft.fuelUnitsPerKWh) } : {}),
        ...(kind === 'battery' ? { batteryReserveKWh: Number(resourceDraft.batteryReserveKWh) } : {}),
      });
      setFacility({ ...facility, resources: [...facility.resources, item] });
      setResourceDraft({ name: '', kind: 'grid', circuits: '', capacityKW: '', availableEnergyKWh: '', costPerKWh: '',
        fuelQuantity: '', fuelUnitsPerKWh: '', batteryReserveKWh: '', solarForecast: '', available: true });
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Invalid energy source.'); }
  }

  function addActivity(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    try {
      const item = activitySchema.parse({ id: `activity-${crypto.randomUUID()}`,
        jiraIssueKey: activityDraft.jiraIssueKey.trim().toUpperCase(), equipmentId: activityDraft.equipmentId,
        durationSlots: Number(activityDraft.durationHours) * 2, earliestSlot: Number(activityDraft.earliestHour) * 2,
        deadlineSlot: Number(activityDraft.deadlineHour) * 2, value: Number(activityDraft.impact),
        ...(activityDraft.customerOrder.trim() ? { customerOrder: activityDraft.customerOrder.trim() } : {}),
        ...(activityDraft.responsibleTeam.trim() ? { responsibleTeam: activityDraft.responsibleTeam.trim() } : {}),
        mandatory: activityDraft.mandatory, dependencyIds: activityDraft.dependencyId ? [activityDraft.dependencyId] : [] });
      if (item.deadlineSlot > 48 || item.earliestSlot + item.durationSlots > item.deadlineSlot) {
        throw new Error('Activity must fit between its earliest start and deadline within 24 hours.');
      }
      setFacility({ ...facility, activities: [...facility.activities, item] });
      setActivityDraft({ jiraIssueKey: '', equipmentId: '', durationHours: '', earliestHour: '0', deadlineHour: '24',
        impact: '', mandatory: false, dependencyId: '', customerOrder: '', responsibleTeam: '' });
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Invalid work mapping.'); }
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setNotice(''); setBusy(true);
    try {
      const result = await invoke<{ revision: number }>('saveFacility', { facility, expectedRevision: revision });
      const current = await invoke<Saved[]>('listFacilities');
      const persisted = current.find((item) => item.facility.id === facility.id && item.revision === result.revision);
      if (!persisted) throw new Error('Facility was saved, but its latest revision could not be reloaded. Reload facilities.');
      clearIncident(); setPlan(null); setIncidents([]);
      setSaved(current); setFacility(persisted.facility); setRevision(persisted.revision);
      await refreshIncidents(facility.id);
      setNotice('Facility saved. Energy observations remain manual estimates.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not save facility.'); }
    finally { setBusy(false); }
  }

  async function addProcedure(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const page = await invoke<{ pageId: string; title: string }>('lookupProcedure', { pageId: procedurePageId.trim() });
      if ((facility.operatingProcedures ?? []).some((item) => item.pageId === page.pageId)) throw new Error('This procedure is already linked.');
      setFacility({ ...facility, operatingProcedures: [...(facility.operatingProcedures ?? []), page] });
      setProcedurePageId('');
      setNotice('Confluence page verified. Save the facility to retain this reference.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not verify Confluence page.'); }
    finally { setBusy(false); }
  }

  async function calculatePlan() {
    if (revision === null) return;
    setBusy(true); setError(''); setNotice(''); setPlan(null);
    try {
      setPlan(await invoke('planConfiguredFacility', { facilityId: facility.id, revision, strategy }));
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not calculate recovery.'); }
    finally { setBusy(false); }
  }

  async function submitIncident(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const reported = await invoke<IncidentRecord>('reportDisruption', { id: incidentId, facilityId: facility.id, revision,
        type: incidentType, description: incidentDescription });
      clearIncident();
      setIncidentDescription(''); setIncidentId(crypto.randomUUID());
      setIncidents(previous => [reported, ...previous.filter(item => item.id !== reported.id)]);
      await selectIncident(reported.id);
      setNotice('Disruption recorded with a frozen facility and Jira issue snapshot.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not report disruption.'); }
    finally { setBusy(false); }
  }

  async function selectIncident(id: string) {
    setBusy(true); clearIncident(); setError(''); setNotice('');
    try {
      const [plans, events] = await Promise.all([
        invoke<RecoveryPlanRecord[]>('listRecoveryPlans', { incidentId: id }),
        invoke<typeof audit>('listIncidentAudit', { id }),
      ]);
      setSelectedIncidentId(id); setRecoveryPlans(plans); setAudit(events);
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not load recovery plans.'); }
    finally { setBusy(false); }
  }

  async function calculateIncidentPlan() {
    setBusy(true); setError(''); setNotice('');
    try {
      await invoke('calculateIncidentPlan', { id: incidentPlanId, incidentId: selectedIncidentId, strategy });
      setIncidentPlanId(crypto.randomUUID());
      setRecoveryPlans(await invoke<RecoveryPlanRecord[]>('listRecoveryPlans', { incidentId: selectedIncidentId }));
      setAudit(await invoke<typeof audit>('listIncidentAudit', { id: selectedIncidentId }));
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not calculate incident plan.'); }
    finally { setBusy(false); }
  }

  async function decidePlan(item: RecoveryPlanRecord, decision: 'APPROVED' | 'REJECTED') {
    setBusy(true); setError(''); setNotice('');
    try {
      await invoke('decideRecoveryPlan', { id: item.id, decision, confirmation: decisionText });
      setDecisionText(''); setRecoveryPlans([]); setAudit([]);
      setRecoveryPlans(await invoke<RecoveryPlanRecord[]>('listRecoveryPlans', { incidentId: selectedIncidentId }));
      setAudit(await invoke<typeof audit>('listIncidentAudit', { id: selectedIncidentId }));
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not record decision.'); }
    finally { setBusy(false); }
  }

  async function applyPlan(item: RecoveryPlanRecord) {
    setBusy(true); setError(''); setNotice('');
    try {
      await invoke('applyRecoveryPlan', { id: item.id, confirmation: decisionText });
      setDecisionText(''); setRecoveryPlans([]); setAudit([]);
      setRecoveryPlans(await invoke<RecoveryPlanRecord[]>('listRecoveryPlans', { incidentId: selectedIncidentId }));
      setAudit(await invoke<typeof audit>('listIncidentAudit', { id: selectedIncidentId }));
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Jira execution stopped. Review and retry.'); }
    finally { setBusy(false); }
  }

  async function recordOutcome(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const closed = await invoke<IncidentRecord>('closeIncident', { id: selectedIncidentId, outcome: {
        resolution: outcome.resolution, actualCost: outcome.actualCost === '' ? null : Number(outcome.actualCost),
        actualHours: outcome.actualHours === '' ? null : Number(outcome.actualHours), lessons: outcome.lessons } });
      setIncidents(previous => previous.map(item => item.id === closed.id ? closed : item));
      setAudit(await invoke<typeof audit>('listIncidentAudit', { id: selectedIncidentId }));
      setNotice('Incident outcome recorded.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not record outcome.'); }
    finally { setBusy(false); }
  }

  async function exportIncident(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const result = await invoke<{ pageId: string; spaceKey: string; existing: boolean }>('exportIncidentToConfluence', {
        id: selectedIncidentId, spaceKey: confluenceSpaceKey, confirmation: exportConfirmation });
      setExportedPage(result); setExportConfirmation('');
      setAudit(await invoke<typeof audit>('listIncidentAudit', { id: selectedIncidentId }));
      setNotice(result.existing ? 'Existing Confluence incident report found.' : 'Incident report created in Confluence.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not export to Confluence.'); }
    finally { setBusy(false); }
  }

  const unsaved = revision === null || JSON.stringify(facility) !== JSON.stringify(saved.find((item) => item.facility.id === facility.id)?.facility);
  const optimal = plan?.result.status === 'OPTIMAL' ? plan.result : null;
  const selectedIncident = incidents.find((incident) => incident.id === selectedIncidentId);

  async function loadFictionalDemo() {
    setError(''); setNotice(''); setBusy(true);
    const input = demoKeys.trim().toUpperCase().split(/[\s,]+/);
    try {
      if (input.length > 3 || input.some(key => !/^[A-Z][A-Z0-9_]*-[1-9][0-9]*$/.test(key))) {
        throw new Error('Enter one to three test issue keys separated by commas.');
      }
      const keys = await invoke<string[]>('checkDemoIssues', { keys: input });
      const setup = demoSetup(keys, saved);
      clearFacility();
      setFacility(setup.facility);
      setRevision(setup.revision);
      setNotice('Verified ' + keys.join(', ') + '. Review these fictional estimates and save to continue.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not verify test issues.');
    } finally { setBusy(false); }
  }

  return <section className="panel result" aria-labelledby="facility-title">
    <span className="eyebrow">Administrator workspace</span><h2 id="facility-title">Facilities and energy</h2>
    <p>Configure a facility and its circuits. Each source is a timestamped manual snapshot. Energy and power are entered separately.</p>
    <fieldset className="workspace-fields" disabled={busy}>
    <button type="button" className="secondary-button" onClick={() => { setError(''); void refresh(); }}>Reload facilities</button>{' '}
    <div className="config-form">
      <label>Demo Jira keys<input placeholder="TEST-1, TEST-2, TEST-3" value={demoKeys} onChange={event => setDemoKeys(event.target.value)} /></label>
      <p>Use one to three dedicated test tasks in order (batch A, batch B, packing). If another deployment owns a receipt, enter fresh keys here. Checking does not change Jira.</p>
      <button type="button" className="secondary-button" disabled={!demoKeys.trim()} onClick={loadFictionalDemo}>Check issues and load fictional setup</button>
      {error && <div role="alert" className="status error">{error}</div>}
    </div>
    <div className="actions"><label htmlFor="facility-select">Facility</label><select id="facility-select" value={revision === null ? '' : facility.id}
      onChange={event => void openFacility(saved.find(item => item.facility.id === event.target.value))}><option value="">New facility</option>{saved.map((item) => <option key={item.facility.id} value={item.facility.id}>{item.facility.name}</option>)}</select></div>
    <form onSubmit={save} className="config-form"><h3>Facility</h3><div className="field-grid">
      <label>Name<input required maxLength={160} value={facility.name} onChange={(event) => setFacility({ ...facility, name: event.target.value })} /></label>
      <label>Currency (ISO 4217)<input required maxLength={3} value={facility.currency} onChange={(event) => setFacility({ ...facility, currency: event.target.value.toUpperCase() })} /></label>
    </div><button disabled={busy} type="submit">{busy ? 'Saving…' : 'Save facility'}</button></form>
    <h3>Operating procedures</h3><p>Link existing Confluence pages by ID. References are frozen when a disruption is reported.</p>
    <ul className="plain-list">{(facility.operatingProcedures ?? []).map((page) => <li key={page.pageId}>{page.title} · Confluence page {page.pageId} <button type="button" className="text-button" onClick={() => setFacility({ ...facility, operatingProcedures: facility.operatingProcedures?.filter((item) => item.pageId !== page.pageId) })}>Remove</button></li>)}</ul>
    <form onSubmit={addProcedure} className="config-form"><label>Confluence page ID<input required pattern="[1-9][0-9]*" value={procedurePageId} onChange={(event) => setProcedurePageId(event.target.value)} /></label><button type="submit" disabled={busy}>Verify and add page</button></form>
    <h3>Equipment</h3><ul className="plain-list">{facility.equipment.map((item) => <li key={item.id}>{item.name} · {item.circuitId} · {item.runningKW} kW running · {item.startupKW} kW startup{facility.alwaysOnEquipmentIds.includes(item.id) ? ' · Mandatory continuous' : ''}
      <button type="button" className="text-button" onClick={() => setFacility({ ...facility, equipment: facility.equipment.filter((entry) => entry.id !== item.id),
        alwaysOnEquipmentIds: facility.alwaysOnEquipmentIds.filter((id) => id !== item.id) })}>Remove</button></li>)}</ul>
    <form onSubmit={addEquipment} className="config-form"><div className="field-grid">
      <label>Name<input required value={equipmentDraft.name} onChange={(event) => setEquipmentDraft({ ...equipmentDraft, name: event.target.value })} /></label>
      <label>Circuit ID<input required value={equipmentDraft.circuitId} onChange={(event) => setEquipmentDraft({ ...equipmentDraft, circuitId: event.target.value })} /></label>
      <label>Running power (kW)<input required type="number" min="0.001" step="any" value={equipmentDraft.runningKW} onChange={(event) => setEquipmentDraft({ ...equipmentDraft, runningKW: event.target.value })} /></label>
      <label>Startup power (kW)<input required type="number" min="0" step="any" value={equipmentDraft.startupKW} onChange={(event) => setEquipmentDraft({ ...equipmentDraft, startupKW: event.target.value })} /></label>
      <label className="check"><input type="checkbox" checked={equipmentDraft.mandatory} onChange={(event) => setEquipmentDraft({ ...equipmentDraft, mandatory: event.target.checked })} /> Mandatory continuous operation</label>
    </div><button type="submit">Add equipment</button></form>
    <h3>Energy sources</h3><ul className="plain-list">{facility.resources.map((item) => <li key={item.id}>{item.name} · {item.kind} · {item.capacityKW} kW · {item.availableEnergyKWh} kWh · observed {new Date(item.observedAt).toLocaleString()}
      <button type="button" className="text-button" onClick={() => setFacility({ ...facility, resources: facility.resources.filter((entry) => entry.id !== item.id) })}>Remove</button></li>)}</ul>
    <form onSubmit={addResource} className="config-form"><div className="field-grid">
      <label>Name<input required value={resourceDraft.name} onChange={(event) => setResourceDraft({ ...resourceDraft, name: event.target.value })} /></label>
      <label>Source type<select value={resourceDraft.kind} onChange={(event) => setResourceDraft({ ...resourceDraft, kind: event.target.value as ResourceKind })}>
        {(['grid', 'diesel', 'petrol', 'solar', 'battery', 'gas'] as ResourceKind[]).map((kind) => <option key={kind} value={kind}>{kind}</option>)}</select></label>
      <label>Compatible circuit IDs (comma separated)<input required value={resourceDraft.circuits} onChange={(event) => setResourceDraft({ ...resourceDraft, circuits: event.target.value })} /></label>
      <label>Power capacity (kW)<input required type="number" min="0" step="any" value={resourceDraft.capacityKW} onChange={(event) => setResourceDraft({ ...resourceDraft, capacityKW: event.target.value })} /></label>
      <label>Available energy (kWh)<input required type="number" min="0" step="any" value={resourceDraft.availableEnergyKWh} onChange={(event) => setResourceDraft({ ...resourceDraft, availableEnergyKWh: event.target.value })} /></label>
      <label>Operating cost ({facility.currency}/kWh)<input required type="number" min="0" step="any" value={resourceDraft.costPerKWh} onChange={(event) => setResourceDraft({ ...resourceDraft, costPerKWh: event.target.value })} /></label>
      {['diesel', 'petrol', 'gas'].includes(resourceDraft.kind) && <>
        <label>Fuel quantity ({resourceDraft.kind === 'gas' ? 'cubic metres' : 'litres'})<input required type="number" min="0" step="any" value={resourceDraft.fuelQuantity} onChange={(event) => setResourceDraft({ ...resourceDraft, fuelQuantity: event.target.value })} /></label>
        <label>Fuel consumption ({resourceDraft.kind === 'gas' ? 'cubic metres' : 'litres'}/kWh)<input required type="number" min="0.000001" step="any" value={resourceDraft.fuelUnitsPerKWh} onChange={(event) => setResourceDraft({ ...resourceDraft, fuelUnitsPerKWh: event.target.value })} /></label>
      </>}
      {resourceDraft.kind === 'battery' && <label>Minimum reserve (kWh)<input required type="number" min="0" step="any" value={resourceDraft.batteryReserveKWh} onChange={(event) => setResourceDraft({ ...resourceDraft, batteryReserveKWh: event.target.value })} /></label>}
      {resourceDraft.kind === 'solar' && <label className="wide">48 half-hour power forecasts (kW, comma separated)<textarea required rows={4} value={resourceDraft.solarForecast} onChange={(event) => setResourceDraft({ ...resourceDraft, solarForecast: event.target.value })} /></label>}
      <label className="check"><input type="checkbox" checked={resourceDraft.available} onChange={(event) => setResourceDraft({ ...resourceDraft, available: event.target.checked })} /> Available now</label>
    </div><button type="submit">Add source</button></form>
    <h3>Jira work and energy requirements</h3><p>Map each real issue to equipment and a 24-hour planning window. Shiftpow verifies the issue with your Jira permissions when you save.</p>
    <ul className="plain-list">{facility.activities.map((item) => <li key={item.id}>{item.jiraIssueKey} · {facility.equipment.find((equipment) => equipment.id === item.equipmentId)?.name ?? 'Missing equipment'} · {item.durationSlots / 2} hours · due at hour {item.deadlineSlot / 2}
      <button type="button" className="text-button" onClick={() => setFacility({ ...facility,
        activities: facility.activities.filter((entry) => entry.id !== item.id).map((entry) => ({ ...entry, dependencyIds: entry.dependencyIds.filter((id) => id !== item.id) })) })}>Remove</button></li>)}</ul>
    <form onSubmit={addActivity} className="config-form"><div className="field-grid">
      <label>Jira issue key<input required placeholder="PROJECT-123" value={activityDraft.jiraIssueKey} onChange={(event) => setActivityDraft({ ...activityDraft, jiraIssueKey: event.target.value })} /></label>
      <label>Customer order (optional)<input maxLength={120} value={activityDraft.customerOrder} onChange={(event) => setActivityDraft({ ...activityDraft, customerOrder: event.target.value })} /></label>
      <label>Responsible team (optional)<input maxLength={120} value={activityDraft.responsibleTeam} onChange={(event) => setActivityDraft({ ...activityDraft, responsibleTeam: event.target.value })} /></label>
      <label>Equipment<select required value={activityDraft.equipmentId} onChange={(event) => setActivityDraft({ ...activityDraft, equipmentId: event.target.value })}><option value="">Select equipment</option>{facility.equipment.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
      <label>Duration (hours, 0.5 increments)<input required type="number" min="0.5" max="24" step="0.5" value={activityDraft.durationHours} onChange={(event) => setActivityDraft({ ...activityDraft, durationHours: event.target.value })} /></label>
      <label>Earliest start (hour from now)<input required type="number" min="0" max="23.5" step="0.5" value={activityDraft.earliestHour} onChange={(event) => setActivityDraft({ ...activityDraft, earliestHour: event.target.value })} /></label>
      <label>Deadline (hour from now)<input required type="number" min="0.5" max="24" step="0.5" value={activityDraft.deadlineHour} onChange={(event) => setActivityDraft({ ...activityDraft, deadlineHour: event.target.value })} /></label>
      <label>Delay impact ({facility.currency})<input required type="number" min="0" step="any" value={activityDraft.impact} onChange={(event) => setActivityDraft({ ...activityDraft, impact: event.target.value })} /></label>
      <label>Depends on<select value={activityDraft.dependencyId} onChange={(event) => setActivityDraft({ ...activityDraft, dependencyId: event.target.value })}><option value="">No dependency</option>{facility.activities.map((item) => <option key={item.id} value={item.id}>{item.jiraIssueKey}</option>)}</select></label>
      <label className="check"><input type="checkbox" checked={activityDraft.mandatory} onChange={(event) => setActivityDraft({ ...activityDraft, mandatory: event.target.checked })} /> Mandatory operation</label>
    </div><button type="submit">Map Jira work</button></form>
    <h3>Recovery calculation</h3><p>The planner uses the saved facility revision and rejects energy snapshots older than four hours. It does not change Jira.</p>
    <div className="actions"><label htmlFor="facility-strategy">Objective</label><select id="facility-strategy" value={strategy} onChange={(event) => { setPlan(null); setStrategy(event.target.value as Strategy); }}>
      <option value="continuity">Production continuity</option><option value="deadline">Deadline protection</option><option value="cost">Minimum mandatory operating cost</option>
    </select><button type="button" disabled={busy || unsaved} onClick={calculatePlan}>Calculate saved facility</button></div>
    {unsaved && <p>Save your configuration before calculating.</p>}
    {plan && !unsaved && plan.facilityRevision === revision && <div className="status" role="status"><strong>{strategy} · {plan.result.status}</strong> · calculated {new Date(plan.calculatedAt).toLocaleString()}
      {optimal ? <><p>Estimated energy cost: {optimal.cost.toLocaleString('en-NG', { style: 'currency', currency: facility.currency })}. Scheduled {optimal.activities.length} of {facility.activities.length} mapped activities.</p>
        <ul>{optimal.activities.map((item) => <li key={item.activityId}>{facility.activities.find((activity) => activity.id === item.activityId)?.jiraIssueKey} · start hour {item.startSlot / 2}, finish hour {item.endSlot / 2}</li>)}</ul>
        <p>Deferred: {facility.activities.filter((item) => !optimal.activities.some((planned) => planned.activityId === item.id)).map((item) => item.jiraIssueKey).join(', ') || 'None'}.</p></>
      : <p>{plan.result.status !== 'OPTIMAL' ? plan.result.reason : ''}</p>}</div>}
    <h3>Disruption incidents</h3><p>Reporting freezes the saved facility revision, resource observations, and mapped Jira issue versions. It makes no Jira changes.</p>
    <form onSubmit={submitIncident} className="config-form"><div className="field-grid">
      <label>Disruption type<select value={incidentType} onChange={(event) => setIncidentType(event.target.value as z.infer<typeof incidentTypeSchema>)}>
        <option value="grid_outage">Grid outage</option><option value="generator_failure">Generator failure</option>
        <option value="fuel_shortage">Fuel shortage</option><option value="reduced_solar">Reduced solar</option>
        <option value="battery_depletion">Battery depletion</option><option value="maintenance">Maintenance</option>
        <option value="demand_increase">Demand increase</option><option value="other">Other</option></select></label>
      <label className="wide">What changed?<textarea required maxLength={1000} rows={3} value={incidentDescription} onChange={(event) => setIncidentDescription(event.target.value)} /></label>
    </div><button type="submit" disabled={busy || unsaved}>Report disruption</button></form>
    <ul className="plain-list">{incidents.map((incident) => <li key={incident.id}>{incident.snapshot.type.replaceAll('_', ' ')} · {new Date(incident.reportedAt).toLocaleString()} · {incident.status} · {incident.snapshot.issues.length} mapped Jira issues
      <button type="button" aria-pressed={selectedIncidentId === incident.id} className="text-button" onClick={() => void selectIncident(incident.id)}>View plans</button></li>)}</ul>
    {selectedIncident && <div key={selectedIncidentId} className="config-form"><h3>Recovery options · {selectedIncident.status}</h3>
      <p><strong>{selectedIncident.snapshot.description}</strong><br />{selectedIncidentId} · Revision {selectedIncident.snapshot.facilityRevision} · {selectedIncident.snapshot.issues.map(issue => issue.key).join(', ')}</p>
      {selectedIncident.status === 'OPEN' && <div className="actions"><button type="button" disabled={busy} onClick={calculateIncidentPlan}>Calculate and save {strategy} option</button></div>}
      <ul className="plain-list">{recoveryPlans.map((item) => <li key={item.id}><details><summary>{item.strategy} · {item.result.status} · {item.state}
        {item.result.status === 'OPTIMAL' ? ` · ${item.result.activities.length} activities · ${item.result.cost.toLocaleString('en-NG', { style: 'currency', currency: selectedIncident.snapshot.facility.currency })}` : ` · ${item.result.reason}`}</summary>
        {item.result.status === 'OPTIMAL' && <><p>Scheduled work:</p><ul>{item.result.activities.map((activity) => <li key={activity.activityId}>{selectedIncident?.snapshot.facility.activities.find((mapped) => mapped.id === activity.activityId)?.jiraIssueKey} · hour {activity.startSlot / 2}–{activity.endSlot / 2}</li>)}</ul>
          <p>Deferred: {deferredIssues(selectedIncident, item.result) || 'None'}.</p></>}
        {selectedIncident.status === 'OPEN' && item.state === 'DRAFT' && <div className="actions"><label htmlFor={`decision-${item.id}`}>Type APPROVED or REJECTED followed by this plan ID: {item.id}</label>
          <input id={`decision-${item.id}`} value={decisionText} onChange={(event) => setDecisionText(event.target.value)} />
          {item.result.status === 'OPTIMAL' && <button type="button" disabled={busy || decisionText !== `APPROVED ${item.id}`} onClick={() => void decidePlan(item, 'APPROVED')}>Approve plan</button>}
          <button type="button" disabled={busy || decisionText !== `REJECTED ${item.id}`} onClick={() => void decidePlan(item, 'REJECTED')}>Reject plan</button></div>}
        {selectedIncident.status === 'OPEN' && ['APPROVED', 'APPLYING'].includes(item.state) && <div><p>Applying writes a Shiftpow recovery property and adds a <strong>shiftpow-planned</strong> or <strong>shiftpow-deferred</strong> label to each mapped Jira issue. It preserves issue due dates and status. Up to three changed issues are processed per action; repeat the confirmed action while the plan is APPLYING. A partial failure can be retried.</p>
          <div className="actions"><label htmlFor={`apply-${item.id}`}>Type APPLY followed by this plan ID to update the mapped Jira issues: {item.id}</label>
          <input id={`apply-${item.id}`} value={decisionText} onChange={(event) => setDecisionText(event.target.value)} />
          <button type="button" disabled={busy || decisionText !== `APPLY ${item.id}`} onClick={() => void applyPlan(item)}>{item.state === 'APPLYING' ? 'Retry Jira updates' : 'Apply to Jira'}</button></div></div>}
      </details></li>)}</ul>
      {selectedIncident?.status === 'OPEN' && <form onSubmit={recordOutcome} className="config-form"><h3>Final outcome</h3><div className="field-grid">
        <label>Resolution<select value={outcome.resolution} onChange={(event) => setOutcome({ ...outcome, resolution: event.target.value as 'RECOVERED' | 'ESCALATED' })}><option value="RECOVERED">Recovered after an applied plan</option><option value="ESCALATED">Escalated or unresolved by Shiftpow</option></select></label>
        <label>Actual energy cost ({selectedIncident.snapshot.facility.currency}, optional)<input type="number" min="0" step="any" value={outcome.actualCost} onChange={(event) => setOutcome({ ...outcome, actualCost: event.target.value })} /></label>
        <label>Actual operating duration (hours, optional)<input type="number" min="0" step="any" value={outcome.actualHours} onChange={(event) => setOutcome({ ...outcome, actualHours: event.target.value })} /></label>
        <label className="wide">Operational lessons<textarea maxLength={2000} rows={3} value={outcome.lessons} onChange={(event) => setOutcome({ ...outcome, lessons: event.target.value })} /></label>
      </div><button type="submit" disabled={busy}>Record final outcome</button></form>}
      {selectedIncident?.status === 'CLOSED' && <form onSubmit={exportIncident} className="config-form"><h3>Confluence report</h3><p>Publish the frozen incident, mapped Jira work, recovery options, and recorded outcome to a Confluence space available to the installed app. The report is a historical record and contains no live energy readings.</p>
        <div className="field-grid"><label>Confluence space key<input required maxLength={50} pattern="[A-Za-z][A-Za-z0-9_-]*" value={confluenceSpaceKey} onChange={(event) => setConfluenceSpaceKey(event.target.value)} /></label>
        <label>Type EXPORT {selectedIncidentId}<input required value={exportConfirmation} onChange={(event) => setExportConfirmation(event.target.value)} /></label></div>
        <button type="submit" disabled={busy || exportConfirmation !== `EXPORT ${selectedIncidentId}`}>Export report</button>
        {exportedPage && <p>Confluence page ID: {exportedPage.pageId} in {exportedPage.spaceKey}.</p>}
      </form>}
      <h3>Audit trail</h3><ul className="plain-list">{audit.map((event, index) => <li key={`${event.at}-${index}`}><details><summary>{new Date(event.at).toLocaleString()} · {event.action} · actor {event.actorId}</summary><pre>{JSON.stringify(event.detail, null, 2)}</pre></details></li>)}</ul>
    </div>}
    </fieldset>
    {busy && <div role="status">Working…</div>}
    {error && <div className="status error">{error}</div>}{notice && <div role="status" className="status">{notice}</div>}
  </section>;
}
