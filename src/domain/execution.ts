export type IssueReceipt = { planId?: string; inputHash?: string; action?: string;
  startSlot?: number | null; endSlot?: number | null; slotHours?: number } | null;

/** Pure retry guard for Jira writes. An existing matching property is the durable remote receipt. */
export function decideIssueUpdate(input: {
  baselineUpdated: string;
  currentUpdated: string;
  labels: string[];
  property: IssueReceipt;
  planId: string;
  inputHash: string;
  action: 'PLANNED' | 'DEFERRED';
  startSlot: number | null;
  endSlot: number | null;
  slotHours: number;
}): { writeProperty: boolean; addLabel: boolean; label: string } {
  const { baselineUpdated, currentUpdated, labels, property, planId, inputHash, action, startSlot, endSlot, slotHours } = input;
  if (property && (property.planId !== planId || property.inputHash !== inputHash || property.action !== action ||
      property.startSlot !== startSlot || property.endSlot !== endSlot || property.slotHours !== slotHours)) {
    throw new Error('Jira issue has another Shiftpow recovery receipt.');
  }
  if (!property && currentUpdated !== baselineUpdated) {
    throw new Error('Jira issue changed since the incident report.');
  }
  const label = action === 'PLANNED' ? 'shiftpow-planned' : 'shiftpow-deferred';
  return { writeProperty: !property, addLabel: !labels.includes(label), label };
}
