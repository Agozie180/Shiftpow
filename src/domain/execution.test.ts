import { describe, expect, it } from 'vitest';
import { decideIssueUpdate } from './execution';

const base = { baselineUpdated: '2026-12-18T06:00:00Z', currentUpdated: '2026-12-18T06:00:00Z',
  labels: [] as string[], property: null, planId: 'plan-1', inputHash: 'hash-1', action: 'PLANNED' as const };

describe('Jira execution retry guard', () => {
  it('requests a receipt and visible label on the first application', () => {
    expect(decideIssueUpdate(base)).toEqual({ writeProperty: true, addLabel: true, label: 'shiftpow-planned' });
  });
  it('resumes a partial write without repeating the property', () => {
    expect(decideIssueUpdate({ ...base, currentUpdated: 'later', property: { planId: 'plan-1', inputHash: 'hash-1', action: 'PLANNED' } }))
      .toEqual({ writeProperty: false, addLabel: true, label: 'shiftpow-planned' });
  });
  it('stops if Jira changed before the first write', () => {
    expect(() => decideIssueUpdate({ ...base, currentUpdated: 'later' })).toThrow(/changed/);
  });
  it('stops if a different plan already owns the receipt', () => {
    expect(() => decideIssueUpdate({ ...base, property: { planId: 'plan-2', inputHash: 'hash-1' } })).toThrow(/another/);
  });
  it('skips writes already completed on retry', () => {
    expect(decideIssueUpdate({ ...base, labels: ['shiftpow-planned'], property: { planId: 'plan-1', inputHash: 'hash-1', action: 'PLANNED' } }))
      .toEqual({ writeProperty: false, addLabel: false, label: 'shiftpow-planned' });
  });
  it('rejects a mismatched action on a matching plan receipt', () => {
    expect(() => decideIssueUpdate({ ...base, property: { planId: 'plan-1', inputHash: 'hash-1', action: 'DEFERRED' } })).toThrow(/another/);
  });
});
