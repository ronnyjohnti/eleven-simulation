export type CompanyType =
  | 'brand' // Patrocina clubes e competições
  | 'supplier' // Material esportivo
  | 'tv' // Transmissão, na TV ou na internet
  | 'investor' // Empresa ou empresário dono de estádio

export interface Company {
  id: string
  name: string
  type: CompanyType
  /** Without a country it does business anywhere. */
  countryCode?: string
}

/** Money that a company puts in a competition, shared by its clubs when it ends. */
export interface CompetitionDeal {
  role: 'title' | 'partner' | 'tv'
  companyId: string
  companyName?: string // Copiado para a carreira
  value: number // Por edição, na moeda da competição
}
