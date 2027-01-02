import type { PositionCode } from '@eleven/shared-types'

/** Parts of the squad, with how many play in each one and how many a club wants to have. */
export const SQUAD_GROUPS: { positions: PositionCode[]; starters: number; wanted: number }[] = [
  { positions: ['GK'], starters: 1, wanted: 3 },
  { positions: ['CB'], starters: 2, wanted: 4 },
  { positions: ['LB', 'LWB'], starters: 1, wanted: 2 },
  { positions: ['RB', 'RWB'], starters: 1, wanted: 2 },
  { positions: ['CDM', 'CM'], starters: 2, wanted: 5 },
  { positions: ['CAM', 'LM', 'RM', 'LW', 'RW'], starters: 3, wanted: 6 },
  { positions: ['CF', 'ST'], starters: 1, wanted: 3 },
]
const GROUP_OF = new Map(
  SQUAD_GROUPS.flatMap(({ positions }, index) => positions.map((position) => [position, index])),
)

/** Index in `SQUAD_GROUPS` of the part that plays in the position. */
export const squadGroupOf = (position: PositionCode): number => GROUP_OF.get(position) ?? 4
