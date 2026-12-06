// ────────────────────────────────────────────────────────────────────────────
// 퇴직금 계산기
// 근거: 근로기준법 §2(평균임금·통상임금), §34 / 근로자퇴직급여보장법 §8
// 평균임금이 통상임금보다 적으면 통상임금을 평균임금으로 한다 (근기법 §2②)
// ────────────────────────────────────────────────────────────────────────────

import { inRange, parseCalendarDate } from './input-validation'

export interface SeveranceInput {
  avgMonthly3: number     // 최근 3개월 평균 월 급여 (원)
  annualBonus: number     // 직전 1년 연간 상여금 (원, 0이면 미포함)
  annualLeavePay?: number  // 직전 1년 산입 대상 미사용 연차수당 (원)
  startDate: string       // 입사일 (YYYY-MM-DD)
  endDate: string         // 퇴직일 (YYYY-MM-DD)
  regularHourlyWage?: number  // 통상시급 (원, 선택 — 입력 시 통상임금 1일분과 비교)
}

export type SeveranceBasis = 'average' | 'regular'

export interface SeveranceResult {
  error?: string
  workDays: number          // 총 재직일수
  workYears: number         // 근속연수 (소수점)
  dailyWage: number         // 1일 평균임금(또는 통상임금) — 실제 채택값
  averageDailyWage: number  // 1일 평균임금 (산정값)
  regularDailyWage: number  // 1일 통상임금 (산정값, 미입력 시 0)
  basis: SeveranceBasis     // 채택 기준
  severancePay: number      // 세전 퇴직금 (원)
  isEligible: boolean       // 퇴직금 수급 자격 (1년 이상)
}

// 고용노동부 퇴직금 계산기의 평균임금 기간과 맞춘다. 5월의 퇴직일과 같은
// 날짜가 2월에 없으면 3월 1일부터, 그 밖에는 3개월 전 같은 날 또는 말일부터 센다.
function averageWagePeriodStart(retirement: Date): Date {
  const year = retirement.getUTCFullYear()
  const targetMonth = retirement.getUTCMonth() - 3
  const day = retirement.getUTCDate()
  const lastDay = new Date(Date.UTC(year, targetMonth + 1, 0)).getUTCDate()
  const startDay = targetMonth === 1 && day > lastDay ? lastDay + 1 : Math.min(day, lastDay)
  return new Date(Date.UTC(year, targetMonth, startDay))
}

export function calcSeverance(input: SeveranceInput): SeveranceResult {
  const { avgMonthly3, annualBonus, annualLeavePay = 0, startDate, endDate, regularHourlyWage = 0 } = input

  const start = parseCalendarDate(startDate)
  const end = parseCalendarDate(endDate)
  const startMs = start?.getTime() ?? NaN
  const endMs = end?.getTime() ?? NaN

  // 입력 가드: 빈 문자열·Invalid Date·역순(end < start) 케이스 방어 (NaN 캐스케이드 차단)
  if (!start || !end || endMs < startMs || ![avgMonthly3, annualBonus, annualLeavePay, regularHourlyWage].every(v => inRange(v) && Number.isInteger(v))) {
    return {
      error: '입사일·마지막 근무일과 급여 입력 범위를 확인해주세요.',
      workDays: 0,
      workYears: 0,
      dailyWage: 0,
      averageDailyWage: 0,
      regularDailyWage: 0,
      basis: 'average',
      severancePay: 0,
      isEligible: false,
    }
  }

  // 입사일·퇴직일(마지막 근무일) 양일 포함. 고용노동부 계산기는 퇴직일자를
  // 마지막 근무일 다음날로 넣으라고 안내하므로 exclusive 일수와 맞춘다.
  // 평균임금도 같은 법적 퇴직일(마지막 근무일 다음 날)을 기준으로 역산한다.
  const workDays = Math.floor((endMs - startMs) / (1000 * 60 * 60 * 24)) + 1
  const workYears = workDays / 365

  // 1년 미만은 퇴직금 없음
  const retirementDate = new Date(endMs + 86_400_000)
  const anniversary = new Date(startMs)
  anniversary.setUTCFullYear(anniversary.getUTCFullYear() + 1)
  if (retirementDate < anniversary) {
    return {
      workDays,
      workYears,
      dailyWage: 0,
      averageDailyWage: 0,
      regularDailyWage: 0,
      basis: 'average',
      severancePay: 0,
      isEligible: false,
    }
  }

  // ── 평균임금 (근기법 §2①) ──
  // 월급에 중복 산입하지 않은 연간 상여금·대상 연차수당의 3/12을 임금총액에 더한다.
  const threeMonthWage = avgMonthly3 * 3 + (annualBonus + annualLeavePay) / 4
  const threeMonthStart = averageWagePeriodStart(retirementDate)
  const threeMonthDays = Math.max(
    1,
    Math.round((retirementDate.getTime() - threeMonthStart.getTime()) / (1000 * 60 * 60 * 24))
  )
  const averageDailyWage = threeMonthWage / threeMonthDays

  // ── 통상임금 1일분 (근기법 시행령 §6 — 1일 소정근로 8시간 기준) ──
  const regularDailyWage = regularHourlyWage > 0
    ? regularHourlyWage * 8
    : 0

  // ── 큰 값 채택 (근기법 §2②) ──
  const basis: SeveranceBasis = regularDailyWage > averageDailyWage ? 'regular' : 'average'
  const dailyWage = basis === 'regular' ? regularDailyWage : averageDailyWage

  // 퇴직금 = 1일 평균임금 × 30일 × (재직일수 / 365)
  // 3개월 산입 임금의 4배를 써서 연간 수당의 1/4과 일급의 정밀도를 마지막 원까지 보존한다.
  const wageNumerator = basis === 'regular' ? regularDailyWage : avgMonthly3 * 12 + annualBonus + annualLeavePay
  const wageDenominator = basis === 'regular' ? 1 : threeMonthDays * 4
  const numerator = BigInt(wageNumerator) * BigInt(30 * workDays)
  const denominator = BigInt(365 * wageDenominator)
  const severancePay = Number((numerator * BigInt(2) + denominator) / (denominator * BigInt(2)))
  const overflow = !Number.isSafeInteger(severancePay)

  return {
    workDays,
    workYears,
    dailyWage,
    averageDailyWage,
    regularDailyWage,
    basis,
    severancePay: overflow ? 0 : severancePay,
    isEligible: true,
    ...(overflow && { error: '퇴직금이 원 단위로 표시할 수 있는 범위를 넘습니다. 급여와 재직기간을 확인해주세요.' }),
  }
}
