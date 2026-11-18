export type CalculateFocusRewardInput = {
  plannedDurationSeconds: number;
};

export const COINS_PER_COMPLETED_SESSION = 5;

export function calculateFocusReward(input: CalculateFocusRewardInput): number {
  const safeDuration = Math.max(0, Math.floor(input.plannedDurationSeconds));
  return safeDuration > 0 ? COINS_PER_COMPLETED_SESSION : 0;
}
