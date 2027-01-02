export type ConditionLevel = 'secure' | 'warning' | 'critical'

/** When the physical condition of a player starts to worry, and when he should leave. */
export function conditionLevel(condition: number): ConditionLevel {
  if (condition >= 78) return 'secure'
  return condition >= 65 ? 'warning' : 'critical'
}
