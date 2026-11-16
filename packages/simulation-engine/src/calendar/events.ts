import type { Player, InboxMessage } from '@eleven/shared-types'
import { hashSeed } from '../transfer/dates'
import { SeededRandom } from '../utils/rng'

/**
 * Generates an optional weekly dilemma (Press Conference or Locker Room meeting)
 * using independent salted seeds to ensure a true ~30% trigger rate and an unbiased
 * 50/50 split between Press Conference and Locker Room events.
 */
export function generateWeeklyDilemma(
  saveId: string,
  playerClubId: string,
  dateIso: string,
  squadPlayers: Player[],
): InboxMessage | null {
  if (squadPlayers.length === 0) return null
  const dateKey = dateIso.slice(0, 10)

  // Use separate, salted seeds so trigger and type are completely uncorrelated
  const triggerSeed = hashSeed(`${saveId}:${playerClubId}:event-trigger:${dateKey}`)
  const typeSeed = hashSeed(`${saveId}:${playerClubId}:event-type:${dateKey}`)

  const triggerRng = new SeededRandom(triggerSeed)
  // ~30% chance per week
  if (triggerRng.next() >= 0.3) return null

  // Uncorrelated 50/50 lottery utilizing full avalanche entropy
  const typeRng = new SeededRandom(typeSeed)
  const isPressConference = typeRng.next() < 0.5

  if (isPressConference) {
    return {
      id: `press_${dateKey}`,
      clubId: playerClubId,
      date: dateIso,
      category: 'press',
      title: 'Coletiva de Imprensa: Expectativas para a rodada',
      subtitle: 'Jornalistas questionam sobre a ambição da equipe',
      body: 'Os repórteres querem saber qual é o plano de jogo e o objetivo da equipe na sequência da competição.',
      read: false,
      options: [
        {
          id: 'opt_1',
          label: '🔥 "Jogaremos sempre para vencer com postura ofensiva!"',
          responseMessage: 'Declaração entusiasmou o elenco (+4 de moral) e a torcida aplaudiu.',
          moraleDelta: 4,
        },
        {
          id: 'opt_2',
          label: '🛡️ "O foco é na consistência defensiva e humildade."',
          responseMessage: 'O elenco compreendeu a estratégia e manteve a serenidade (+2 de moral).',
          moraleDelta: 2,
        },
        {
          id: 'opt_3',
          label: '🤐 "Prefiro não comentar sobre táticas publicamente."',
          responseMessage: 'Entrevista curta e sem repercussões no vestiário.',
          moraleDelta: 0,
        },
      ],
    }
  } else {
    const playerSeed = hashSeed(`${saveId}:${playerClubId}:event-player:${dateKey}`)
    const unhappyPlayer =
      squadPlayers.find((p) => (p.morale ?? 70) < 65) ||
      squadPlayers[playerSeed % squadPlayers.length]
    const pName = unhappyPlayer?.displayName || unhappyPlayer?.name || 'Jogador'

    return {
      id: `locker_${unhappyPlayer?.id ?? 'p'}_${dateKey}`,
      clubId: playerClubId,
      date: dateIso,
      category: 'locker_room',
      title: `Conversa com ${pName}`,
      subtitle: 'Atleta solicitou uma reunião com o treinador',
      body: `${pName} procurou a comissão técnica para conversar sobre o seu momento na equipe e seus objetivos na temporada.`,
      read: false,
      options: [
        {
          id: 'opt_1',
          label: '🤝 "Conto com você, terá mais oportunidades em breve!"',
          responseMessage: `${pName} ficou motivado com a promessa (+10 de moral).`,
          moraleDelta: 10,
          ...(unhappyPlayer ? { playerId: unhappyPlayer.id } : {}),
        },
        {
          id: 'opt_2',
          label: '🏋️ "Precisa demonstrar mais dedicação nos treinos."',
          responseMessage: `${pName} aceitou a cobrança mas sentiu a pressão (-4 de moral).`,
          moraleDelta: -4,
          ...(unhappyPlayer ? { playerId: unhappyPlayer.id } : {}),
        },
        {
          id: 'opt_3',
          label: '📦 "Se não estiver satisfeito, avaliaremos propostas."',
          responseMessage: `${pName} foi avisado de que poderá ser negociado caso cheguem ofertas.`,
          moraleDelta: 0,
          ...(unhappyPlayer ? { playerId: unhappyPlayer.id } : {}),
        },
      ],
    }
  }
}
