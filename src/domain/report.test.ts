import { describe, expect, it } from 'vitest';
import { fictionalFoodFacility } from './demo';
import { incidentReportStorage, incidentReportTitle } from './report';
import type { IncidentRecord } from '../storage/incidents';

describe('Confluence incident report', () => {
  it('escapes untrusted Jira-adjacent and incident text and labels estimates', () => {
    const example = fictionalFoodFacility();
    const incident: IncidentRecord = {
      id: '589ecc52-4091-4691-8abb-b7cc38925664', facilityId: example.facilityId,
      reportedBy: 'manager', reportedAt: '2026-12-18T00:00:00.000Z', status: 'CLOSED',
      snapshot: { facility: { id: example.facilityId, name: '<script>alert(1)</script>', currency: 'NGN',
        resources: example.resources, equipment: example.equipment, activities: example.activities,
        alwaysOnEquipmentIds: example.alwaysOnEquipmentIds,
        operatingProcedures: [{ pageId: '3375105', title: '<script>procedure</script>' }] }, facilityRevision: 1,
        type: 'grid_outage', description: '<b>untrusted</b>',
        issues: [{ id: '1', key: 'SPOW-1', updatedAt: '2026-12-18', dueDate: null,
          status: '<img src=x>', priorRecoveryReceipt: null }] },
    };
    const report = incidentReportStorage(incident, { resolution: 'ESCALATED', actualCost: null,
      actualHours: null, lessons: '<unsafe>' }, []);
    expect(incidentReportTitle(incident)).toContain(incident.id);
    expect(report).toContain('&lt;script&gt;');
    expect(report).toContain('&lt;img src=x&gt;');
    expect(report).toContain('&lt;unsafe&gt;');
    expect(report).toContain('Confluence page ID 3375105');
    expect(report).toContain('&lt;script&gt;procedure&lt;/script&gt;');
    expect(report).not.toContain('<script>');
    expect(report).toContain('Actual energy cost: not recorded');
    expect(report).toContain('estimates unless marked actual');
  });
});
