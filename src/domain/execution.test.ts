import { describe, expect, it } from 'vitest';
import { decideIssueUpdate } from './execution';

const base = { baselineUpdated: '2026-12-18T06:00:00Z', currentUpdated: '2026-12-18T06:00:00Z',
  labels: [] as string[], property: null, planId: 'plan-1', inputHash: 'hash-1', action: 'PLANNED' as const,
  startSlot: 2, endSlot: 4, slotHours: 0.5 };
const receipt = { planId: 'plan-1', incidentId: 'incident-1', inputHash: 'hash-1', action: 'PLANNED' as const,
  startSlot: 2, endSlot: 4, slotHours: 0.5 };
const priorReceipt = { ...receipt, planId: 'older-plan', incidentId: 'older-incident', action: 'DEFERRED' as const,
  startSlot: null, endSlot: null };

describe('Jira execution retry guard', () => {
  it('requests a receipt and visible label on the first application', () => {
    expect(decideIssueUpdate(base)).toEqual({ writeProperty: true, addLabel: true, removeLabel: null, label: 'shiftpow-planned' });
  });
  it('resumes a partial write without repeating the property', () => {
    expect(decideIssueUpdate({ ...base, currentUpdated: 'later', property: receipt }))
      .toEqual({ writeProperty: false, addLabel: true, removeLabel: null, label: 'shiftpow-planned' });
  });
  it('stops if Jira changed before the first write', () => {
    expect(() => decideIssueUpdate({ ...base, currentUpdated: 'later' })).toThrow(/changed/);
  });
  it('stops if a different plan already owns the receipt', () => {
    expect(() => decideIssueUpdate({ ...base, property: { ...receipt, planId: 'plan-2' } })).toThrow(/another/);
  });
  it('skips writes already completed on retry', () => {
    expect(decideIssueUpdate({ ...base, labels: ['shiftpow-planned'], property: receipt }))
      .toEqual({ writeProperty: false, addLabel: false, removeLabel: null, label: 'shiftpow-planned' });
  });
  it('rejects a mismatched action on a matching plan receipt', () => {
    expect(() => decideIssueUpdate({ ...base, property: { ...receipt, action: 'DEFERRED' } })).toThrow(/another/);
  });
  it('rejects a receipt with a different allocation even when its plan and action match', () => {
    expect(() => decideIssueUpdate({ ...base, property: { ...receipt, startSlot: 3 } })).toThrow(/another/);
    expect(() => decideIssueUpdate({ ...base, property: { ...receipt, slotHours: 1 } })).toThrow(/another/);
  });
  it('permits a later plan when the prior receipt was frozen at incident reporting', () => {
    expect(decideIssueUpdate({ ...base, property: priorReceipt, baselineReceipt: priorReceipt,
      labels: ['shiftpow-deferred'] })).toEqual({ writeProperty: true, addLabel: true,
      removeLabel: 'shiftpow-deferred', label: 'shiftpow-planned' });
  });
  it('rejects a receipt changed after incident reporting', () => {
    expect(() => decideIssueUpdate({ ...base, baselineReceipt: priorReceipt,
      property: { ...priorReceipt, planId: 'intervening-plan' } })).toThrow(/another/);
  });
  it('resumes after a new property was written but the old visible label remains', () => {
    const initial = decideIssueUpdate({ ...base, baselineReceipt: priorReceipt, property: priorReceipt,
      labels: ['shiftpow-deferred'] });
    expect(initial).toEqual({ writeProperty: true, addLabel: true,
      removeLabel: 'shiftpow-deferred', label: 'shiftpow-planned' });
    const afterProperty = decideIssueUpdate({ ...base, baselineReceipt: priorReceipt, property: receipt,
      currentUpdated: 'later', labels: ['shiftpow-deferred'] });
    expect(afterProperty).toEqual({ writeProperty: false, addLabel: true,
      removeLabel: 'shiftpow-deferred', label: 'shiftpow-planned' });
    const afterLabels = decideIssueUpdate({ ...base, baselineReceipt: priorReceipt, property: receipt,
      currentUpdated: 'later', labels: ['shiftpow-planned'] });
    expect(afterLabels).toEqual({ writeProperty: false, addLabel: false,
      removeLabel: null, label: 'shiftpow-planned' });
  });
});
