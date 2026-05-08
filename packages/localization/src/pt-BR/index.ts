/**
 * Português Brasileiro (pt-BR)
 * Primary locale for eleven-simulation.
 * All keys must be present here before adding to other locales.
 */

const ptBR = {
  // ── Navigation ─────────────────────────────────────────────────
  nav: {
    inbox: 'Caixa de Entrada',
    squad: 'Elenco',
    tactics: 'Táticas',
    transfers: 'Transferências',
    finances: 'Finanças',
    competitions: 'Competições',
    staff: 'Staff',
    history: 'Histórico',
    settings: 'Configurações',
    training: 'Treinamento',
    scout: 'Scout',
    youth: 'Base',
  },

  // ── Common actions ──────────────────────────────────────────────
  common: {
    save: 'Salvar',
    cancel: 'Cancelar',
    confirm: 'Confirmar',
    delete: 'Excluir',
    edit: 'Editar',
    close: 'Fechar',
    back: 'Voltar',
    next: 'Próximo',
    finish: 'Finalizar',
    loading: 'Carregando...',
    saving: 'Salvando...',
    saved: 'Salvo',
    error: 'Ocorreu um erro',
    empty: 'Nenhum item encontrado',
    search: 'Buscar...',
    filter: 'Filtrar',
    sort: 'Ordenar',
    all: 'Todos',
    yes: 'Sim',
    no: 'Não',
  },

  // ── Save management ─────────────────────────────────────────────
  saves: {
    title: 'Saves',
    new: 'Novo Save',
    load: 'Carregar',
    export: 'Exportar',
    delete: 'Excluir Save',
    deleteConfirm: 'Tem certeza que deseja excluir este save? Esta ação não pode ser desfeita.',
    empty: 'Nenhum save encontrado. Crie um novo jogo!',
    lastPlayed: 'Última jogada: {date}',
    currentDate: 'Data: {date}',
  },

  // ── New save wizard ─────────────────────────────────────────────
  newSave: {
    title: 'Novo Jogo',
    stepCareer: 'Modo de Carreira',
    stepGender: 'Gênero',
    stepLeague: 'Liga',
    stepClub: 'Clube',
    careerManager: 'Manager',
    careerManagerDesc: 'Controle total do clube: escalação, finanças, transferências.',
    careerCoach: 'Técnico',
    careerCoachDesc: 'Foco em escalação, táticas e treinamentos.',
    careerDirector: 'Diretor de Futebol',
    careerDirectorDesc: 'Foco em contratações, vendas e planejamento esportivo.',
    genderMale: 'Masculino',
    genderFemale: 'Feminino',
    genderMixed: 'Misto',
    selectLeague: 'Selecione uma liga',
    selectClub: 'Selecione um clube',
    start: 'Iniciar',
  },

  // ── Inbox ───────────────────────────────────────────────────────
  inbox: {
    title: 'Caixa de Entrada',
    advanceWeek: 'Avançar Semana',
    noMessages: 'Nenhuma mensagem no momento.',
    categories: {
      result: 'Resultado',
      news: 'Notícia',
      proposal: 'Proposta',
      injury: 'Lesão',
      report: 'Relatório',
      board: 'Diretoria',
      contract: 'Contrato',
    },
  },

  // ── Calendar ────────────────────────────────────────────────────
  calendar: {
    title: 'Calendário',
    round: 'Rodada {n}',
    nextMatch: 'Próxima Partida',
    vs: 'x',
    home: 'Casa',
    away: 'Fora',
  },

  // ── Squad ───────────────────────────────────────────────────────
  squad: {
    title: 'Elenco',
    columns: {
      name: 'Nome',
      position: 'Posição',
      age: 'Idade',
      nationality: 'Nac.',
      finishing: 'FIN',
      passing: 'PAS',
      defending: 'DEF',
      speed: 'VEL',
      physical: 'FIS',
      technique: 'TEC',
      reflexes: 'REF',
      morale: 'Moral',
      fitness: 'Cond.',
      contract: 'Contrato',
      value: 'Valor',
    },
    injured: 'Lesionado',
    morale: {
      excellent: 'Excelente',
      good: 'Bom',
      average: 'Regular',
      poor: 'Ruim',
      terrible: 'Péssimo',
    },
  },

  // ── Standings ───────────────────────────────────────────────────
  standings: {
    title: 'Classificação',
    columns: {
      position: 'Pos',
      club: 'Clube',
      played: 'J',
      won: 'V',
      drawn: 'E',
      lost: 'D',
      goalsFor: 'GP',
      goalsAgainst: 'GC',
      goalDiff: 'SG',
      points: 'Pts',
    },
  },

  // ── Match ───────────────────────────────────────────────────────
  match: {
    title: 'Partida',
    halftime: 'Intervalo',
    fulltime: 'Fim de Jogo',
    possession: 'Posse de Bola',
    shots: 'Finalizações',
    shotsOnTarget: 'No Gol',
    cards: {
      yellow: 'Cartão Amarelo',
      red: 'Cartão Vermelho',
    },
    events: {
      goal: '{player} marca para {club}!',
      ownGoal: '{player} marca contra para {club}.',
      yellowCard: 'Cartão amarelo para {player}.',
      redCard: 'Cartão vermelho! {player} está expulso.',
      substitution: '{out} sai, {in} entra no {minute}°.',
      injury: '{player} se machucou e precisou sair.',
    },
    highlights: {
      highPressWorking: 'Sua pressão alta está funcionando.',
      highPressExposed: 'Sua pressão alta está deixando espaços na defesa.',
      flanksDominated: 'Seu time domina as laterais.',
      flanksExposed: 'As laterais estão sendo exploradas pelo adversário.',
      possessionControl: 'Você controla a posse de bola.',
      defensiveLineExposed: 'Sua linha defensiva está exposta.',
      counterAttackThreat: 'O adversário é perigoso no contra-ataque.',
    },
  },

  // ── Tactics ─────────────────────────────────────────────────────
  tactics: {
    title: 'Táticas',
    formation: 'Formação',
    style: 'Estilo',
    instructions: 'Instruções',
    lineup: 'Escalação',
    substitutes: 'Banco',
    styles: {
      offensive: 'Ofensivo',
      balanced: 'Equilibrado',
      defensive: 'Defensivo',
    },
    instructionsList: {
      high_press: 'Pressão Alta',
      long_ball: 'Bola Longa',
      possession: 'Posse de Bola',
      counter_attack: 'Contra-Ataque',
      high_defensive_line: 'Linha Alta',
      low_defensive_line: 'Linha Baixa',
    },
    instructionDesc: {
      high_press: 'Pressionar o adversário no campo deles. Aumenta recuperações mas cansa mais.',
      long_ball: 'Jogar bolas longas para os atacantes. Útil contra defesas altas.',
      possession: 'Priorizar a posse de bola. Reduz riscos mas pode ser lento.',
      counter_attack: 'Defender e contra-atacar rapidamente. Eficaz contra times ofensivos.',
      high_defensive_line: 'Linha defensiva avançada. Pega adversários no impedimento.',
      low_defensive_line: 'Linha defensiva recuada. Mais segura contra ataques rápidos.',
    },
    positionFamiliarity: 'Familiaridade: {value}%',
    penaltyWarning: 'Jogador fora de posição — penalidade nos atributos.',
  },

  // ── Transfers ───────────────────────────────────────────────────
  transfers: {
    title: 'Transferências',
    tabs: {
      squad: 'Meu Elenco',
      market: 'Mercado',
      incoming: 'Propostas Recebidas',
      outgoing: 'Propostas Enviadas',
      history: 'Histórico',
    },
    makeOffer: 'Fazer Proposta',
    offerAmount: 'Valor da Oferta',
    salary: 'Salário Oferecido',
    status: {
      pending: 'Aguardando',
      accepted: 'Aceita',
      rejected: 'Recusada',
      countered: 'Contraproposta',
    },
    types: {
      buy: 'Compra',
      sell: 'Venda',
      loan: 'Empréstimo',
      loanReturn: 'Retorno de Empréstimo',
    },
    accept: 'Aceitar',
    reject: 'Recusar',
    counter: 'Contrapropor',
    marketValue: 'Valor de mercado: {value}',
  },

  // ── Finances ─────────────────────────────────────────────────────
  finances: {
    title: 'Finanças',
    balance: 'Saldo',
    transferBudget: 'Orçamento de Transferências',
    weeklyWage: 'Folha Salarial Semanal',
    revenues: 'Receitas',
    expenses: 'Despesas',
    sponsors: 'Patrocínios',
    revenueCategories: {
      matchday: 'Bilheteria',
      television: 'Direitos de TV',
      prize: 'Premiações',
      sponsor: 'Patrocinadores',
      transfer: 'Transferências',
    },
    expenseCategories: {
      wages: 'Salários',
      bonus: 'Bônus',
      signing: 'Luvas',
      maintenance: 'Manutenção',
      debt: 'Dívidas',
    },
  },

  // ── Sync / Auth ──────────────────────────────────────────────────
  auth: {
    login: 'Entrar',
    register: 'Criar Conta',
    logout: 'Sair',
    email: 'E-mail',
    password: 'Senha',
    name: 'Nome',
    invalidCredentials: 'E-mail ou senha inválidos.',
    syncStatus: {
      synced: 'Sincronizado',
      syncing: 'Sincronizando...',
      offline: 'Offline',
      conflict: 'Conflito de Save',
    },
  },
} as const

export type TranslationSchema = typeof ptBR
export default ptBR
