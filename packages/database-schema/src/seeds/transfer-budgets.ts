type Currency = 'BRL' | 'EUR' | 'GBP' | 'USD'

interface ClubSpending {
  /** Millions paid for signings in one year. */
  millions: number
  currency: Currency
  /** No published total was found: worked out from wages, partial totals or similar clubs. */
  estimated?: true
}

const spent = (currency: Currency, millions: number): ClubSpending => ({ currency, millions })
const estimated = (currency: Currency, millions: number): ClubSpending => ({
  currency,
  millions,
  estimated: true,
})

/** Approximate rates, enough to compare clubs of different countries. */
const REAIS_PER_UNIT: Record<Currency, number> = { BRL: 1, EUR: 6.05, GBP: 7.2, USD: 5.65 }

/**
 * What each club really spends on signings.
 * - Série A: all of 2026 up to August (Torcedores.com, 14/08/2026).
 * - Série B: twice the monthly wages projected for 2026 (Cassio Zirpoli, 20/12/2025).
 * - England: summer of 2025 (Sky Sports). Italy: summer of 2025 (Panorama, Sky Sport).
 * - Germany: summer of 2025 (Tribuna). Spain: summer of 2025 (Libertad Digital), except
 *   Sevilla, summer of 2026 (El Desmarque).
 * - Argentina: 2026 (Ámbito); Racing and Independiente add up the published purchases (Perfil,
 *   El Economista).
 */
const CLUB_SPENDING: Record<string, ClubSpending> = {
  // Brazil - Série A
  flamengo: spent('BRL', 341.4),
  cruzeiro: spent('BRL', 299.2),
  palmeiras: spent('BRL', 212.2),
  vasco: spent('BRL', 181.3),
  'atletico-mineiro': spent('BRL', 165.8),
  fluminense: spent('BRL', 151.3),
  gremio: spent('BRL', 112.7),
  santos: spent('BRL', 93.5),
  bahia: spent('BRL', 86.1),
  'red-bull-bragantino': spent('BRL', 74.2),
  'sao-paulo': spent('BRL', 59.3),
  'athletico-paranaense': spent('BRL', 54.2),
  botafogo: spent('BRL', 49.6),
  internacional: spent('BRL', 37.8),
  vitoria: spent('BRL', 26.9),
  coritiba: spent('BRL', 21.2),
  remo: spent('BRL', 17.3),
  mirassol: spent('BRL', 16),
  corinthians: spent('BRL', 4.9),
  chapecoense: spent('BRL', 0.15),
  // Brazil - Série B
  fortaleza: estimated('BRL', 10),
  ceara: estimated('BRL', 9),
  'sport-recife': estimated('BRL', 7),
  goias: estimated('BRL', 7),
  'america-mineiro': estimated('BRL', 6),
  nautico: estimated('BRL', 5),
  criciuma: estimated('BRL', 4.8),
  cuiaba: estimated('BRL', 4.4),
  'atletico-goianiense': estimated('BRL', 4),
  'vila-nova': estimated('BRL', 3.2),
  crb: estimated('BRL', 3),
  juventude: estimated('BRL', 2.4),
  novorizontino: estimated('BRL', 2.4),
  avai: estimated('BRL', 2.4),
  'operario-ferroviario': estimated('BRL', 2),
  'ponte-preta': estimated('BRL', 2),
  'botafogo-sp': estimated('BRL', 2),
  'athletic-mg': estimated('BRL', 2),
  londrina: estimated('BRL', 2),
  'sao-bernardo': estimated('BRL', 2),
  paysandu: estimated('BRL', 2),
  guarani: estimated('BRL', 1),
  // England
  liverpool: spent('GBP', 446.5),
  chelsea: spent('GBP', 296.5),
  arsenal: spent('GBP', 267),
  newcastle: spent('GBP', 256.3),
  'man-utd': spent('GBP', 232.4),
  'man-city': spent('GBP', 185.8),
  tottenham: spent('GBP', 171.2),
  'aston-villa': spent('GBP', 28),
  // Spain
  'atletico-madrid': spent('EUR', 176),
  'real-madrid': spent('EUR', 167.5),
  villarreal: spent('EUR', 102),
  'real-betis': estimated('EUR', 49),
  barcelona: spent('EUR', 27.5),
  sevilla: spent('EUR', 15.5),
  'athletic-bilbao': estimated('EUR', 10),
  'real-sociedad': estimated('EUR', 9),
  // Italy
  milan: spent('EUR', 164),
  juventus: spent('EUR', 137.3),
  atalanta: spent('EUR', 125.8),
  napoli: spent('EUR', 115),
  inter: spent('EUR', 92.7),
  roma: spent('EUR', 63.6),
  fiorentina: estimated('EUR', 60),
  lazio: estimated('EUR', 5),
  // Germany
  leverkusen: spent('EUR', 198.15),
  'rb-leipzig': spent('EUR', 136),
  dortmund: spent('EUR', 99.7),
  bayern: spent('EUR', 88.8),
  frankfurt: spent('EUR', 57.6),
  stuttgart: spent('EUR', 49),
  // France
  psg: estimated('EUR', 100),
  marseille: estimated('EUR', 80),
  monaco: estimated('EUR', 30),
  lyon: estimated('EUR', 31.58),
  lille: estimated('EUR', 25),
  nice: estimated('EUR', 30),
  // Argentina
  'river-plate': spent('USD', 67.7),
  'boca-juniors': spent('USD', 14),
  racing: estimated('USD', 4.5),
  independiente: estimated('USD', 3.1),
  estudiantes: estimated('USD', 2),
  'san-lorenzo': estimated('USD', 1),
}

/** The seed lists and the imported databases name some clubs differently. */
const OTHER_IDS: Record<string, string> = {
  'atletico-mg': 'atletico-mineiro',
  'athletico-pr': 'athletico-paranaense',
  bragantino: 'red-bull-bragantino',
  'atletico-go': 'atletico-goianiense',
  'america-mg': 'america-mineiro',
  sport: 'sport-recife',
  'operario-pr': 'operario-ferroviario',
}

const REAIS_PER_EURO = REAIS_PER_UNIT.EUR
const ROUND_TO = 100_000
/** Millions of reais. Who only signed free agents lately still has room for a modest purchase. */
const MIN_SPENDING = 6
/** The minimum of the older budgets. */
const OLD_MIN_SPENDING = 2

/** Budgets of careers from before the game had real prices, which followed a curve. */
const OLD_REFERENCE_SPENDING = 341.4
const OLD_REFERENCE_BUDGETS = [5_700_000, 20_000_000]
const OLD_CURVE = 0.4
const OLD_ROUND_TO = 10_000

function realSpending(clubId: string): number | undefined {
  const spending = CLUB_SPENDING[OTHER_IDS[clubId] ?? clubId]
  return spending && spending.millions * REAIS_PER_UNIT[spending.currency]
}

function oldBudgetFor(reais: number, reference: number): number {
  const budget = reference * (reais / OLD_REFERENCE_SPENDING) ** OLD_CURVE
  return Math.round(budget / OLD_ROUND_TO) * OLD_ROUND_TO
}

/** What the club may spend on signings each year, in euros, or nothing when it is unknown. */
export function getRealTransferBudget(clubId: string): number | undefined {
  const reais = realSpending(clubId)
  if (!reais) return undefined
  const euros = (Math.max(MIN_SPENDING, reais) / REAIS_PER_EURO) * 1_000_000
  return Math.round(euros / ROUND_TO) * ROUND_TO
}

/** Reais per reputation point in every budget given before clubs had their own. */
const OLD_BUDGET_RATES = [10_000, 15_000, 25_000]

function isOldDefault(club: { id: string; reputation: number }, budget: number): boolean {
  const reais = realSpending(club.id)
  return (
    OLD_BUDGET_RATES.some((rate) => budget === club.reputation * rate) ||
    (reais !== undefined &&
      OLD_REFERENCE_BUDGETS.some(
        (reference) =>
          budget === oldBudgetFor(reais, reference) ||
          budget === oldBudgetFor(Math.max(OLD_MIN_SPENDING, reais), reference),
      ))
  )
}

/**
 * Replaces a budget that the game had given by an older rule, and adds the difference to the
 * balance so that the club has the money to use it. A budget that somebody edited is kept.
 */
export function withRealTransferBudget<
  T extends {
    id: string
    reputation: number
    finances: { balance: number; transferBudget: number }
  },
>(club: T): T {
  const { balance, transferBudget } = club.finances
  const budget = getRealTransferBudget(club.id)
  if (budget === undefined || budget === transferBudget || !isOldDefault(club, transferBudget)) {
    return club
  }
  return {
    ...club,
    finances: {
      ...club.finances,
      transferBudget: budget,
      balance: balance + Math.max(0, budget - transferBudget),
    },
  }
}
