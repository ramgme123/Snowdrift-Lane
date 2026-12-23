export type UpgradeField =
  | 'bladeLevel'
  | 'speedLevel'
  | 'comboLevel'
  | 'magnetLevel'
  | 'crewLevel'
  | 'buddyLevel';

export function getUpgradeCost(field: UpgradeField, level: number): number {
  const base: Record<UpgradeField, number> = {
    bladeLevel: 30,
    speedLevel: 25,
    comboLevel: 35,
    magnetLevel: 30,
    crewLevel: 40,
    buddyLevel: 50,
  };
  return Math.round(base[field] * Math.pow(1.45, Math.max(0, level)));
}
