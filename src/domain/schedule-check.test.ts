import { describe, expect, it } from 'vitest';
import { checkSchedule } from './schedule-check';
import type { Activity } from './activity';

const activities: Activity[] = [
  { id: 'a', equipmentId: 'oven', durationSlots: 2, earliestSlot: 0, deadlineSlot: 4,
    mandatory: true, value: 100, dependencyIds: [] },
  { id: 'b', equipmentId: 'oven', durationSlots: 2, earliestSlot: 0, deadlineSlot: 8,
    mandatory: false, value: 50, dependencyIds: ['a'] },
];

describe('independent schedule check', () => {
  it('accepts sequential dependent work', () => {
    expect(checkSchedule(activities, [{ activityId: 'a', startSlot: 0, endSlot: 2 },
      { activityId: 'b', startSlot: 2, endSlot: 4 }], 8, [])).toEqual([]);
  });
  it('rejects omitted mandatory work', () => {
    expect(checkSchedule(activities, [], 8, [])).toContain('Mandatory activity a was omitted.');
  });
  it('rejects an unmet dependency and equipment overlap', () => {
    const errors = checkSchedule(activities, [{ activityId: 'a', startSlot: 0, endSlot: 2 },
      { activityId: 'b', startSlot: 1, endSlot: 3 }], 8, []);
    expect(errors.some((error) => error.includes('Dependency'))).toBe(true);
    expect(errors.some((error) => error.includes('overlap'))).toBe(true);
  });
  it('rejects work outside its deadline', () => {
    expect(checkSchedule(activities, [{ activityId: 'a', startSlot: 3, endSlot: 5 }], 8, [])
      .some((error) => error.includes('timing'))).toBe(true);
  });
});
