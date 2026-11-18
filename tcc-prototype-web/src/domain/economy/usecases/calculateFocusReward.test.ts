import { describe, expect, it } from 'vitest';
import { calculateFocusReward } from './calculateFocusReward';

describe('calculateFocusReward', () => {
  it('returns 5 coins for a short completed focus session', () => {
    expect(calculateFocusReward({ plannedDurationSeconds: 1 })).toBe(5);
  });

  it('returns 5 coins for exactly 5 minutes', () => {
    expect(calculateFocusReward({ plannedDurationSeconds: 300 })).toBe(5);
  });

  it('does not make the reward proportional to duration', () => {
    expect(calculateFocusReward({ plannedDurationSeconds: 7200 })).toBe(5);
  });

  it('does not reward an invalid zero-duration session', () => {
    expect(calculateFocusReward({ plannedDurationSeconds: 0 })).toBe(0);
  });
});
