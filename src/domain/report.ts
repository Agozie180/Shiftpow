import type { IncidentRecord, IncidentOutcome } from '../storage/incidents';
import type { RecoveryPlanRecord } from '../storage/plans';

const escape = (value: unknown): string => String(value ?? '').replace(/[&<>"']/g, (char) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);

export function incidentReportTitle(incident: IncidentRecord): string {
  return `Shiftpow incident ${incident.id}`;
}

export function incidentReportStorage(incident: IncidentRecord, outcome: IncidentOutcome,
  plans: RecoveryPlanRecord[]): string {
  const lines = [
    `<h1>${escape(incidentReportTitle(incident))}</h1>`,
    '<p>Shiftpow coordination record. Energy figures and production results are estimates unless marked actual.</p>',
    `<p><strong>Facility:</strong> ${escape(incident.snapshot.facility.name)}<br /><strong>Reported:</strong> ${escape(incident.reportedAt)}<br /><strong>Disruption:</strong> ${escape(incident.snapshot.type)}<br /><strong>Description:</strong> ${escape(incident.snapshot.description)}</p>`,
    `<h2>Frozen energy observations</h2><ul>${incident.snapshot.facility.resources.map((resource) => `<li>${escape(resource.name)} — ${escape(resource.kind)}; ${escape(resource.capacityKW)} kW capacity; ${escape(resource.availableEnergyKWh)} kWh available; observed ${escape(resource.observedAt)}</li>`).join('')}</ul>`,
    `<h2>Mapped Jira work</h2><ul>${incident.snapshot.issues.map((issue) => `<li>${escape(issue.key)} — ${escape(issue.status)}; due ${escape(issue.dueDate ?? 'not recorded')}</li>`).join('')}</ul>`,
    `<h2>Operating procedures at incident time</h2><ul>${(incident.snapshot.facility.operatingProcedures ?? []).map((page) => `<li>${escape(page.title)} — Confluence page ID ${escape(page.pageId)}</li>`).join('')}</ul>`,
    '<h2>Recovery plans</h2>',
    ...plans.map((plan) => `<h3>${escape(plan.strategy)} — ${escape(plan.state)}</h3><p>Solver status: ${escape(plan.result.status)}${plan.result.status === 'OPTIMAL' ? `; estimated energy cost: ${escape(plan.result.cost)} ${escape(incident.snapshot.facility.currency)}; scheduled activities: ${escape(plan.result.activities.length)}` : `; reason: ${escape(plan.result.reason)}`}</p>`),
    `<h2>Recorded outcome</h2><p>Resolution: ${escape(outcome.resolution)}<br />Actual energy cost: ${escape(outcome.actualCost ?? 'not recorded')} ${escape(incident.snapshot.facility.currency)}<br />Actual operating duration: ${escape(outcome.actualHours ?? 'not recorded')} hours</p>`,
    `<p><strong>Lessons:</strong> ${escape(outcome.lessons)}</p>`,
  ];
  return lines.join('');
}
