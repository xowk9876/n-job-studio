// ────────────────────────────────────────────────────────────────────────────
// 주택담보대출 이자 계산기
// ────────────────────────────────────────────────────────────────────────────

import { annuityFactor, inRange, MAX_RATE } from './input-validation'
import { addRates, monthlyRateRatio, roundRatio } from './money-math'

export type RepaymentType = 'equal-payment' | 'equal-principal' | 'bullet'

export interface MortgageInput {
  principal: number       // 대출금액 (원)
  annualRate: number      // 연이율 (%)
  years: number           // 대출기간 (년)
  type: RepaymentType     // 상환방식
}

export interface MonthlySchedule {
  month: number
  payment: number         // 월 납입액
  principal: number       // 원금
  interest: number        // 이자
  remaining: number       // 잔여 원금
}

export interface MortgageResult {
  error?: string
  monthlyPayment: number       // 월 납입액 (원리금균등 기준, 또는 첫 달)
  totalPayment: number         // 총 납입액
  totalInterest: number        // 총 이자
  interestRatio: number        // 이자 비율 (%)
  schedule: MonthlySchedule[]  // 월별 상환 스케줄
}

export function calcMortgage(input: MortgageInput): MortgageResult {
  const { principal, annualRate, years, type } = input
  const monthlyRate = annualRate / 1200
  const totalMonths = years * 12
  const schedule: MonthlySchedule[] = []

  // 입력 가드: 대출금·기간이 0 이하이면 빈 결과 반환 (NaN/Infinity 방지)
  if (!inRange(principal) || !Number.isInteger(principal) || !inRange(annualRate, 0, MAX_RATE) || !inRange(years, 1, 50) || !Number.isInteger(years) || !['equal-payment', 'equal-principal', 'bullet'].includes(type)) {
    return { error: '금액·금리(0~100%)·기간(1~50년)을 확인해주세요.', monthlyPayment: 0, totalPayment: 0, totalInterest: 0, interestRatio: 0, schedule }
  }
  if (principal === 0) {
    return { monthlyPayment: 0, totalPayment: 0, totalInterest: 0, interestRatio: 0, schedule }
  }

  const { numerator, denominator } = monthlyRateRatio(annualRate)
  const interestInWon = (balance: number) => Number(roundRatio(BigInt(balance) * numerator, denominator))
  if (type === 'bullet') {
    // 만기일시상환
    const monthlyInterest = interestInWon(principal)
    let totalInterest = 0
    for (let m = 1; m <= totalMonths; m++) {
      const interest = monthlyInterest
      const pmt = m === totalMonths ? principal + interest : interest
      totalInterest += interest
      schedule.push({
        month: m,
        payment: pmt,
        principal: m === totalMonths ? principal : 0,
        interest,
        remaining: m === totalMonths ? 0 : principal,
      })
    }
    return {
      monthlyPayment: monthlyInterest,
      totalPayment: principal + totalInterest,
      totalInterest,
      interestRatio: (totalInterest / principal) * 100,
      schedule,
    }
  }

  // 월별로 반올림한 납입액을 이월하면 만기에 오차가 쌓인다. 약정상 잔액을
  // 먼저 원 단위로 정하고, 두 달 잔액의 차이를 해당 월 원금 상환액으로 쓴다.
  const balanceRate = type === 'equal-payment' ? monthlyRate : 0
  const fullFactor = annuityFactor(balanceRate, totalMonths)
  let remaining = principal
  let totalInterest = 0
  for (let month = 1; month <= totalMonths; month++) {
    const interest = interestInWon(remaining)
    const nextBalance = Math.round(principal * annuityFactor(balanceRate, totalMonths - month) / fullFactor)
    const principalPaid = remaining - nextBalance
    schedule.push({ month, payment: principalPaid + interest, principal: principalPaid, interest, remaining: nextBalance })
    totalInterest += interest
    remaining = nextBalance
  }
  return {
    monthlyPayment: schedule[0].payment,
    totalPayment: principal + totalInterest,
    totalInterest,
    interestRatio: (totalInterest / principal) * 100,
    schedule,
  }
}

// ────────────────────────────────────────────────────────────────────────────
// DSR / 스트레스 DSR 한도 산출
// 근거: 금융위 「DSR 산정·운용 모범규준」 (총부채원리금상환비율)
//      DSR 한도: 은행권 40% / 제2금융권 50% — 차주 단위 적용
// ────────────────────────────────────────────────────────────────────────────

/**
 * 은행연합회 2026.6.30 및 12.31 공시. 2026.7.1~2027.6.30 변동형 기준(%p).
 * 혼합형·주기형은 고정 기간과 금리 변동 주기에 따라 별도 적용한다.
 */
export const STRESS_DSR_RATES = {
  /** 수도권·규제지역 주담대: 스트레스 금리 3.0%(10·15 부동산 대책) × 3단계 100% */
  metroMortgage: 3.0,
  /** 지방 비규제지역 주담대: 1.5% × 2단계 50% */
  localMortgage: 0.75,
  /** 신용대출·기타대출: 1.5% × 3단계 100% (신용대출은 총 대출잔액 1억원 초과 시만 대상) */
  creditLoan: 1.5,
} as const

export interface DsrInput {
  annualIncome: number        // 연 소득 (원, 세전)
  existingDebtMonthlyPmt: number  // 기존 부채 월 상환액 (원)
  annualRate: number          // 신규 대출 금리 (%)
  years: number               // 만기 (년)
  stressBps: number           // 스트레스 가산금리 (%, 0~3.0 사용자 입력)
  dsrCap: number              // DSR 한도 (%, 보통 40 또는 50)
}

export interface DsrResult {
  error?: string
  stressedRate: number        // 가산 적용 금리 (%)
  maxMonthlyPmt: number       // 신규 대출 월 한도 (= 소득 × cap/12 − 기존부채)
  maxPrincipal: number        // 신규 대출 원금 한도 (원)
  monthlyIncome: number       // 월 소득 (원)
  utilization: number         // 기존 부채만으로 차지하는 DSR (%)
}

export function calcDsrLimit(input: DsrInput): DsrResult {
  const { annualIncome, existingDebtMonthlyPmt, annualRate, years, stressBps, dsrCap } = input

  if (!inRange(annualIncome, 1) || !Number.isInteger(annualIncome) ||
      !inRange(existingDebtMonthlyPmt) || !Number.isInteger(existingDebtMonthlyPmt) ||
      !inRange(annualRate, 0, MAX_RATE) || !inRange(stressBps, 0, 3) ||
      !inRange(years, 1, 50) || !Number.isInteger(years) || !inRange(dsrCap, 1, 100)) {
    return {
      error: '소득·기존 상환액·금리·대출기간 입력을 확인해주세요.',
      stressedRate: 0,
      maxMonthlyPmt: 0,
      maxPrincipal: 0,
      monthlyIncome: 0,
      utilization: 0,
    }
  }

  const monthlyIncome = annualIncome / 12
  // 연 소득 × DSR(%) ÷ 12개월. 소수 비율도 정수 원 경계에서 1원 적게 잘리지 않도록 한다.
  const { numerator, denominator } = monthlyRateRatio(dsrCap)
  const monthlyCap = Number(BigInt(annualIncome) * numerator / denominator)
  const maxMonthlyPmt = Math.max(0, monthlyCap - existingDebtMonthlyPmt)

  // 스트레스 가산금리 적용한 원리금균등 역산
  const stressedRate = addRates(annualRate, stressBps)
  const monthlyRate = stressedRate / 1200
  const n = years * 12

  let maxPrincipal = 0
  if (maxMonthlyPmt > 0) {
    if (monthlyRate === 0) {
      maxPrincipal = maxMonthlyPmt * n
    } else {
      // 원리금균등 공식 역산: P = PMT × [(1+r)^n − 1] / [r × (1+r)^n]
      const factor = annuityFactor(monthlyRate, n)
      maxPrincipal = Math.floor(maxMonthlyPmt * factor)
    }
  }

  const utilization = (existingDebtMonthlyPmt / monthlyIncome) * 100

  return {
    stressedRate,
    maxMonthlyPmt,
    maxPrincipal,
    monthlyIncome: Math.round(monthlyIncome),
    utilization,
  }
}
