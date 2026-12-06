// ────────────────────────────────────────────────────────────────────────────
// 적금/예금 만기 이자 계산기 + ISA 절세 비교
// 근거: 소득세법 §129 (이자소득 원천징수 14% + 지방소득세 1.4%)
//      조세특례제한법 §91의18 (ISA 비과세 일반형 200만원/서민형 400만원 + 초과분 9.9% 분리과세)
// ────────────────────────────────────────────────────────────────────────────

import { inRange, MAX_RATE } from './input-validation'

// ISA 일반형 비과세 한도 (조특법 §91의18 현행)
// 일반형 200만원 / 서민형·농어민형 400만원 — 여기서는 일반형 기준
// 일반형 비과세 한도. 가입·납입·해지 요건과 다른 계좌 손익은 이 단순 비교에서 검증하지 않는다.
const ISA_TAX_EXEMPT_LIMIT = 2_000_000

export type SavingsType = 'deposit' | 'savings'        // 예금 / 적금
export type InterestType = 'simple' | 'compound'       // 단리 / 복리

export interface SavingsInput {
  type: SavingsType
  amount: number          // 예금: 원금 / 적금: 월 납입액 (원)
  annualRate: number      // 연이율 (%)
  months: number          // 기간 (개월)
  interestType: InterestType
}

export interface IsaComparison {
  normalTax: number       // 일반계좌 세금
  normalNet: number       // 일반계좌 세후 이자
  normalMaturity: number  // 일반계좌 세후 수령액
  isaTax: number          // ISA 세금
  isaNet: number          // ISA 세후 이자
  isaMaturity: number     // ISA 세후 수령액
  savedAmount: number     // ISA 절세액 (= normalTax - isaTax)
}

export interface SavingsResult {
  error?: string
  principal: number       // 원금 합계
  grossInterest: number   // 세전 이자
  taxAmount: number       // 이자소득세 (일반계좌 기준)
  netInterest: number     // 세후 이자 (일반계좌 기준)
  maturityAmount: number  // 만기 수령액 (일반계좌 기준)
  effectiveRate: number   // 실효 수익률 (%)
  isa: IsaComparison      // ISA 절세 비교
}

// 입력한 십진 금리를 분수로 유지해 정수 경계에서 이자가 1원 잘리는 오차를 막는다.
function grossInterestInWon({ type, amount, annualRate, months, interestType }: SavingsInput): bigint {
  if (amount === 0 || annualRate <= Number.EPSILON) return BigInt(0) // 지원 금액·기간에서는 1원 미만
  const [mantissa, exponent = '0'] = String(annualRate).split('e')
  const [whole, fraction = ''] = mantissa.split('.')
  const numerator = BigInt(whole + fraction)
  const denominator = BigInt(1200) * BigInt(10) ** BigInt(fraction.length - Number(exponent))
  const payment = BigInt(amount)
  if (interestType === 'simple') {
    const interestMonths = type === 'deposit' ? months : months * (months + 1) / 2
    return payment * numerator * BigInt(interestMonths) / denominator
  }
  // 월복리 예금은 (1+r)^n, 매월 초 적금은 (1+r)·((1+r)^n−1)/r의 만기가치를 쓴다.
  const scale = denominator ** BigInt(months)
  const gain = (denominator + numerator) ** BigInt(months) - scale
  if (type === 'deposit') return payment * gain / scale
  return payment * (denominator + numerator) * gain / (numerator * scale) - payment * BigInt(months)
}

function interestTax(interest: number, nationalRate: number): number {
  const national = BigInt(interest) * BigInt(nationalRate) / BigInt(1000) * BigInt(10)
  const local = national / BigInt(100) * BigInt(10)
  return Number(national + local)
}

export function calcSavings(input: SavingsInput): SavingsResult {
  const { type, amount, annualRate, months, interestType } = input
  if (!inRange(amount) || !Number.isInteger(amount) || !inRange(annualRate, 0, MAX_RATE) || !inRange(months, 1, 600) || !Number.isInteger(months) || !['deposit', 'savings'].includes(type) || !['simple', 'compound'].includes(interestType)) {
    return emptySavings('금액·금리(0~100%)·기간(1~600개월)을 확인해주세요.')
  }
  const principal = type === 'deposit' ? amount : amount * months
  const gross = grossInterestInWon(input)
  if (BigInt(principal) + gross > BigInt(Number.MAX_SAFE_INTEGER)) return emptySavings('계산 결과가 지원 범위를 넘습니다. 금액·금리·기간을 줄여주세요.')
  const grossInterest = Number(gross)
  const taxAmount = interestTax(grossInterest, 14)
  const netInterest = grossInterest - taxAmount
  const maturityAmount = principal + netInterest
  const effectiveRate = principal > 0 && months > 0
    ? (netInterest / principal) * (12 / months) * 100
    : 0

  // ── ISA 절세 비교 ──
  // 예·적금 단순 비교: 순손익≈이자로 가정. ISA 비과세 200만(일반형) → 초과분 9.9% 분리과세
  const isaTaxable = Math.max(0, grossInterest - ISA_TAX_EXEMPT_LIMIT)
  const isaTax = interestTax(isaTaxable, 9)
  const isaNet = grossInterest - isaTax
  const isaMaturity = principal + isaNet

  const isa: IsaComparison = {
    normalTax: taxAmount,
    normalNet: netInterest,
    normalMaturity: maturityAmount,
    isaTax,
    isaNet,
    isaMaturity,
    savedAmount: taxAmount - isaTax,
  }

  return { principal, grossInterest, taxAmount, netInterest, maturityAmount, effectiveRate, isa }
}

function emptySavings(error: string): SavingsResult {
  return { error, principal: 0, grossInterest: 0, taxAmount: 0, netInterest: 0, maturityAmount: 0, effectiveRate: 0,
    isa: { normalTax: 0, normalNet: 0, normalMaturity: 0, isaTax: 0, isaNet: 0, isaMaturity: 0, savedAmount: 0 } }
}
