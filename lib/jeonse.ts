// ────────────────────────────────────────────────────────────────────────────
// 전세↔월세 전환 계산기 + 깡통전세 위험도 진단
// 근거: 주택임대차보호법 §7의2 (전월세 전환율 = 기준금리 + 2%)
// 모든 수치는 최근 고시 기준이며 한국은행·시장 동향에 따라 변동됩니다.
// ────────────────────────────────────────────────────────────────────────────

import { inRange, MAX_RATE } from './input-validation'
import { monthlyRateRatio, roundRatio } from './money-math'

export const BASE_RATE_EFFECTIVE_DATE = '2026년 11월 26일'
export const DEFAULT_BASE_RATE = 3.25
// 주택임대차보호법 §7의2 법정 가산
export const LEGAL_PREMIUM = 2.0
// 주택임대차보호법 시행령 제9조: 연 10%와 기준금리 + 2%p 중 낮은 값.
export const DEFAULT_CONVERSION_RATE = Math.min(10, DEFAULT_BASE_RATE + LEGAL_PREMIUM)

// 기회비용 비교용 고정 가정. 시장 평균 또는 사용자 실제 조달금리가 아니다.
const OPPORTUNITY_RATE = 3.0  // %

export type ConversionDirection = 'jeonse-to-wolse' | 'wolse-to-jeonse'

export interface JeonseInput {
  direction: ConversionDirection
  // 전세→월세
  jeonsDeposit?: number       // 전세 보증금 (원)
  wolseDeposit?: number       // 월세 보증금 (원, 전세→월세 시 목표 보증금)
  // 월세→전세
  currentWolse?: number       // 현재 월세 (원)
  currentWolseDeposit?: number // 현재 월세 보증금 (원)
  // 공통
  conversionRate: number      // 전환율 (%)
  // 깡통전세 진단 (선택)
  marketPrice?: number        // 매매 시세 (원)
}

export type JeonseRiskLevel = 'safe' | 'caution' | 'danger'

export interface JeonseRisk {
  ratio: number               // 전세가율 (%)
  level: JeonseRiskLevel
  label: string
  message: string
}

export interface JeonseResult {
  error?: string
  // 전세→월세
  legalMonthlyCap?: number    // 기존 보증금의 월세 전환에 적용되는 원 단위 상한
  monthlyRent?: number        // 전환 후 월세 (원)
  // 월세→전세
  jeonseDeposit?: number      // 전환 후 전세 보증금 (원)
  // 비교 분석
  annualCost: number          // 연간 주거비용 (원)
  breakEvenRate: number       // 손익분기 기준 전환율 (%)
  suggestion: string          // 유리한 방향 설명
  // 깡통전세 위험도 (시세 입력 시에만)
  risk?: JeonseRisk
}

function buildRisk(deposit: number, marketPrice?: number): JeonseRisk | undefined {
  if (!marketPrice || marketPrice <= 0 || deposit <= 0) return undefined
  const ratio = (deposit / marketPrice) * 100
  if (ratio >= 90) {
    return {
      ratio,
      level: 'danger',
      label: '전세가율 90% 이상',
      message: '보증금이 입력 시세에 근접하거나 초과합니다. 시세 하락·선순위 권리에 따른 회수 위험을 확인하세요. 이 비율은 보증기관의 인정 주택가격이나 가입 심사 결과가 아닙니다.',
    }
  }
  if (ratio >= 80) {
    return {
      ratio,
      level: 'caution',
      label: '전세가율 80~90%',
      message: '전세가율 80~90%는 시세 하락 시 보증금 회수 위험이 있습니다. HUG 반환보증 한도와 선순위 채권을 반드시 확인하세요.',
    }
  }
  return {
    ratio,
    level: 'safe',
    label: '전세가율 80% 미만',
    message: '전세가율만으로 보증금 회수를 보장할 수 없습니다. 선순위 채권·임대인 세금 체납·주택가격 산정과 반환보증 가입 가능 여부를 함께 확인하세요.',
  }
}

function compareCosts(direction: ConversionDirection, difference: number, annualRent: number, rate: number): string {
  if (difference === 0 && annualRent === 0) {
    return direction === 'jeonse-to-wolse'
      ? '두 보증금이 같아 추가 월세와 보증금 차액의 기회비용은 모두 0원입니다.'
      : '현재 월세가 0원이므로 전세로 바꿀 때 추가할 보증금과 절감할 월세는 모두 0원입니다.'
  }
  if (rate === OPPORTUNITY_RATE) return '입력한 전환율과 비교 금리가 같아 반올림 전 월세와 보증금 차액의 기회비용이 같습니다.'
  const opportunityCost = Math.round(difference * OPPORTUNITY_RATE / 100)
  if (annualRent === opportunityCost) return `연간 월세와 보증금 차액의 기회비용이 모두 ${annualRent.toLocaleString('ko-KR')}원입니다.`
  const cheaper = annualRent < opportunityCost ? '월세' : '전세'
  return `연간 월세는 ${annualRent.toLocaleString('ko-KR')}원, 보증금 차액의 기회비용은 연 ${opportunityCost.toLocaleString('ko-KR')}원(연 ${OPPORTUNITY_RATE}% 가정)입니다. 이 조건에서는 ${cheaper}의 예상 비용이 더 낮습니다.`
}

export function calcJeonse(input: JeonseInput): JeonseResult {
  const { direction, conversionRate, marketPrice } = input

  // 0 또는 음수 전환율 가드 (Division by Zero 방지)
  if (!inRange(conversionRate, 0.001, MAX_RATE) || !['jeonse-to-wolse', 'wolse-to-jeonse'].includes(direction) ||
      ![input.jeonsDeposit ?? 0, input.wolseDeposit ?? 0, input.currentWolse ?? 0, input.currentWolseDeposit ?? 0, marketPrice ?? 0].every(v => inRange(v) && Number.isInteger(v))) {
    return {
      error: '금액은 0~1조원, 전환율은 0.001~100% 범위로 입력해주세요.',
      monthlyRent: direction === 'jeonse-to-wolse' ? 0 : undefined,
      jeonseDeposit: direction === 'wolse-to-jeonse' ? 0 : undefined,
      annualCost: 0,
      breakEvenRate: OPPORTUNITY_RATE,
      suggestion: '전환율은 0%보다 커야 합니다. 보증금을 월세로 전환할 때의 법정 상한과 적용 범위를 확인해주세요.',
    }
  }

  const { numerator, denominator } = monthlyRateRatio(conversionRate)
  if (direction === 'jeonse-to-wolse') {
    const jeonseDeposit = input.jeonsDeposit ?? 0
    const wolseDeposit = input.wolseDeposit ?? 0
    if (wolseDeposit > jeonseDeposit) {
      return { error: '전환 후 월세 보증금은 현재 전세 보증금 이하여야 합니다.', annualCost: 0, breakEvenRate: OPPORTUNITY_RATE, suggestion: '' }
    }
    const diff = jeonseDeposit - wolseDeposit

    // 월세 = (전세 보증금 - 월세 보증금) × 전환율 / 12
    const legalRate = monthlyRateRatio(DEFAULT_CONVERSION_RATE)
    const legalMonthlyCap = Number(BigInt(diff) * legalRate.numerator / legalRate.denominator)
    const estimatedRent = Number(roundRatio(BigInt(diff) * numerator, denominator))
    const monthlyRent = conversionRate <= DEFAULT_CONVERSION_RATE ? Math.min(estimatedRent, legalMonthlyCap) : estimatedRent
    const annualCost = monthlyRent * 12
    return {
      monthlyRent,
      legalMonthlyCap,
      annualCost,
      breakEvenRate: OPPORTUNITY_RATE,
      suggestion: compareCosts(direction, diff, annualCost, conversionRate),
      risk: buildRisk(jeonseDeposit, marketPrice),
    }
  }

  // 월세→전세
  const currentWolse = input.currentWolse ?? 0
  const currentWolseDeposit = input.currentWolseDeposit ?? 0

  // 전세 보증금 = 월세 보증금 + (월세 × 12 / 전환율)
  const additionalDeposit = Number(roundRatio(BigInt(currentWolse) * denominator, numerator))
  const jeonseDeposit = currentWolseDeposit + additionalDeposit
  if (!Number.isSafeInteger(jeonseDeposit)) {
    return { error: '계산 결과가 지원 범위를 넘습니다. 금액·전환율을 확인해주세요.', jeonseDeposit: 0, annualCost: 0, breakEvenRate: OPPORTUNITY_RATE, suggestion: '입력을 확인해주세요.' }
  }
  const annualCost = currentWolse * 12

  return {
    jeonseDeposit,
    annualCost,
    breakEvenRate: OPPORTUNITY_RATE,
    suggestion: compareCosts(direction, additionalDeposit, annualCost, conversionRate),
    risk: buildRisk(jeonseDeposit, marketPrice),
  }
}
