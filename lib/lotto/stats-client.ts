import { matchesDrawDate } from './schedule'
import { isValidNumberSet } from './pattern'
import { combinationRank, TOTAL_COMBINATIONS } from './stats'
import type { LottoDraw, LottoRoundResult, LottoStats } from './types'

function isDraw(value: unknown): value is LottoDraw {
  if (!value || typeof value !== 'object') return false
  const draw = value as Partial<LottoDraw>
  return typeof draw.round === 'number' && typeof draw.drawDate === 'string'
    && matchesDrawDate(draw.round, draw.drawDate)
    && Array.isArray(draw.numbers) && isValidNumberSet(draw.numbers)
    && typeof draw.bonusNumber === 'number' && Number.isInteger(draw.bonusNumber)
    && draw.bonusNumber >= 1 && draw.bonusNumber <= 45 && !draw.numbers.includes(draw.bonusNumber)
}

export function isLottoRoundResult(value: unknown): value is LottoRoundResult {
  if (!isDraw(value)) return false
  const draw = value as Partial<LottoRoundResult>
  return (draw.origin === 'live' || draw.origin === 'snapshot')
    && [draw.firstWinnerCount, draw.firstPrizeAmount, draw.totalSalesAmount].every(n =>
      typeof n === 'number' && Number.isSafeInteger(n) && n >= 0)
    && (draw.firstWinnerCount === 0) === (draw.firstPrizeAmount === 0)
}

/** 생성기에 필요한 API 필드를 검증한다. 잘못된 응답으로 생성 버튼이 멈추지 않게 한다. */
export function isLottoStats(value: unknown): value is LottoStats {
  if (!value || typeof value !== 'object') return false
  const stats = value as LottoStats
  return Number.isSafeInteger(stats.dataThrough) && stats.dataThrough > 0
    && stats.totalDraws === stats.dataThrough
    && typeof stats.latestDrawDate === 'string' && matchesDrawDate(stats.dataThrough, stats.latestDrawDate)
    && (stats.origin === 'live' || stats.origin === 'snapshot')
    && Array.isArray(stats.pastCombinationRanks)
    && stats.pastCombinationRanks.length === stats.totalDraws
    && stats.pastCombinationRanks.every(rank => Number.isInteger(rank) && rank >= 0 && rank < TOTAL_COMBINATIONS)
    && Array.isArray(stats.recentDraws) && stats.recentDraws.length > 0
    && stats.recentDraws[0]?.round === stats.dataThrough
    && stats.recentDraws[0]?.drawDate === stats.latestDrawDate
    // 최근 회차는 최신순이다. 과거 조합 제외 목록은 1회부터 저장하므로 같은 회차끼리 대조한다.
    && stats.recentDraws.every((draw, index) => isDraw(draw) && draw.round === stats.dataThrough - index
      && stats.pastCombinationRanks[draw.round - 1] === combinationRank(draw.numbers))
    && Array.isArray(stats.numbers) && stats.numbers.length === 45
    && stats.numbers.every((stat, i) => stat && stat.number === i + 1
      && [stat.count, stat.recentCount, stat.gap].every(n => Number.isSafeInteger(n) && n >= 0))
}

export async function fetchLottoStats(signal: AbortSignal, force = false): Promise<LottoStats> {
  const response = await fetch(force ? '/api/lotto/stats?refresh=1' : '/api/lotto/stats', {
    cache: 'no-store', signal,
  })
  if (!response.ok) throw new Error('당첨 데이터 조회에 실패했습니다.')
  const payload: unknown = await response.json()
  if (!isLottoStats(payload)) throw new Error('당첨 데이터 응답을 확인할 수 없습니다.')
  return payload
}

/** 장애 시 더 오래된 스냅샷이 이미 확인한 최신 회차를 덮어쓰지 않도록 한다. */
export function preserveNewerStats(current: LottoStats | null, incoming: LottoStats): LottoStats {
  return current && current.dataThrough > incoming.dataThrough ? current : incoming
}
