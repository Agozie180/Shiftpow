export type IssueReceipt = { planId?: string; inputHash?: string; action?: string } | null;

/** Pure retry guard for Jira writes. An existing matching property is the durable remote receipt. */
export function decideIssueUpdate(input: {
  baselineUpdated: string;
  currentUpdated: string;
  labels: string[];
  property: IssueReceipt;
  planId: string;
  inputHash: string;
  action: 'PLANNED' | 'DEFERRED';
}): { writeProperty: boolean; addLabel: boolean; label: string } {
  const { baselineUpdated, currentUpdated, labels, property, planId, inputHash, action } = input;
  if (property && (property.planId !== planId || property.inputHash !== inputHash || property.action !== action)) {
    throw new Error('Jira issue has another Shiftpow recovery receipt.');
  }
  if (!property && currentUpdated !== baselineUpdated) {
    throw new Error('Jira issue changed since the incident report.');
  }
  const label = action === 'PLANNED' ? 'shiftpow-planned' : 'shiftpow-deferred';
  return { writeProperty: !property, addLabel: !labels.includes(label), label };
}
