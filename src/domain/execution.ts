import type { RecoveryReceipt } from './incident';

export type IssueReceipt = RecoveryReceipt | null;

/** Pure retry guard for Jira writes. An existing matching property is the durable remote receipt. */
export function decideIssueUpdate(input: {
  baselineUpdated: string;
  currentUpdated: string;
  labels: string[];
  property: IssueReceipt;
  baselineReceipt?: IssueReceipt;
  planId: string;
  inputHash: string;
  action: 'PLANNED' | 'DEFERRED';
  startSlot: number | null;
  endSlot: number | null;
  slotHours: number;
}): { writeProperty: boolean; addLabel: boolean; removeLabel: string | null; label: string } {
  const { baselineUpdated, currentUpdated, labels, property, baselineReceipt = null, planId, inputHash, action, startSlot, endSlot, slotHours } = input;
  const matchesPlan = property?.planId === planId && property.inputHash === inputHash && property.action === action &&
    property.startSlot === startSlot && property.endSlot === endSlot && property.slotHours === slotHours;
  if (!matchesPlan && currentUpdated !== baselineUpdated) {
    throw new Error('Jira issue changed since the incident report.');
  }
  if (!matchesPlan && JSON.stringify(property) !== JSON.stringify(baselineReceipt)) {
    throw new Error('Jira issue has another Shiftpow recovery receipt.');
  }
  const label = action === 'PLANNED' ? 'shiftpow-planned' : 'shiftpow-deferred';
  const opposite = action === 'PLANNED' ? 'shiftpow-deferred' : 'shiftpow-planned';
  return { writeProperty: !matchesPlan, addLabel: !labels.includes(label),
    removeLabel: labels.includes(opposite) ? opposite : null, label };
}
