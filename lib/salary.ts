// ────────────────────────────────────────────────────────────────────────────
// 연봉 실수령액 계산기 — 공식 간이세액표 조회
// 근거: 소득세법 §47/§55/§59, 시행령 별표2 (간이세액표)
// 2026년 하반기와 2027년 상반기 직장가입자 기준
// ────────────────────────────────────────────────────────────────────────────

import { monthlyWithholding } from './withholding-tax'
import { decimalParts, roundRatio } from './money-math'
import { inRange, MAX_NIGHT_HOURS } from './input-validation'
import { HEALTH_BPS, SALARY_RULES, salaryYearAt, type SalaryYear } from './salary-year'

export { SALARY_RULES, salaryYearAt, type SalaryYear } from './salary-year'

// 국민연금 기준소득월액과 건강보험료율은 두 반기에 동일하다.
const PENSION_INCOME_CAP = 6_590_000 // 2026.7~2027.6
const PENSION_INCOME_MIN = 410_000
const HEALTH_MONTHLY_MIN = 20_160 / 2

// 근로자 부담분의 10원 미만 절사. 요율을 정수비로 적용해 경계값에서의 이진 소수 오차를 피한다.
function premiumInTens(base: number, numerator: number, denominator: number): number {
  return Math.floor(base * numerator / (denominator * 10)) * 10
}

// 수당 관련 상수
const MONTHLY_WORK_HOURS = 209      // 월 소정근로시간 (주40h + 주휴 포함)
const OVERTIME_RATE = 1.5           // 연장근로 가산율 (근로기준법 §56①)
const NIGHT_RATE = 0.5              // 야간근로 가산율 (22:00~06:00, §56③)
const HOLIDAY_RATE = 1.5            // 휴일근로 가산율 8h 이내 (§56②)
const HOLIDAY_OVER8_RATE = 2.0      // 휴일근로 가산율 8h 초과

// 비과세 한도
const MEAL_EXEMPT_LIMIT = 200_000       // 식대 비과세 월 20만원 (소득세법 §12)
const TRANSPORT_EXEMPT_LIMIT = 200_000  // 차량유지비 비과세 월 20만원

// ═══ 인터페이스 ═══

export interface SalaryInput {
  annualSalary: number        // 연봉 (원)
  dependents: number          // 부양가족 수 (본인 포함)
  children: number            // 간이세액표상 8~20세 공제 대상 자녀 수
  overtimeHours: number       // 월 연장근로 시간
  nightHours: number          // 월 야간근로 시간
  holidayHours: number        // 각 휴일의 8시간 이내 시간 월 합계
  holidayOver8Hours?: number  // 각 휴일의 8시간 초과 시간 월 합계
  mealAllowance: number       // 월 식대
  transportAllowance: number  // 월 차량유지비
}

export interface SalaryResult {
  error?: string
  monthlyGross: number
  monthlyNet: number
  annualNet: number
  hourlyWage: number
  overtimePay: number
  nightPay: number
  holidayBasePay: number
  holidayExtraPay: number
  holidayPay: number
  totalAllowance: number
  taxExempt: number
  taxableMonthly: number
  pension: number
  health: number
  care: number
  employment: number
  incomeTax: number
  localTax: number
  totalDeduction: number
}

// ═══ 메인 계산 함수 ═══

// 기간을 지정하지 않으면 홈과 같은 한국 시간 기준의 요율을 사용한다.
export function calcSalary(input: SalaryInput, year: SalaryYear = salaryYearAt()): SalaryResult {
  const rules = SALARY_RULES[year]
  const {
    annualSalary,
    dependents,
    children,
    overtimeHours = 0,
    nightHours = 0,
    holidayHours = 0,
    holidayOver8Hours = 0,
    mealAllowance = 0,
    transportAllowance = 0,
  } = input

  // 입력 가드: 음수·0 연봉 방어
  const valid = (year === 2026 || year === 2027) && [annualSalary, mealAllowance, transportAllowance].every(v => inRange(v) && Number.isInteger(v)) &&
    inRange(dependents, 1, 11) && Number.isInteger(dependents) &&
    inRange(children, 0, dependents - 1) && Number.isInteger(children) &&
    inRange(overtimeHours, 0, 80) && inRange(nightHours, 0, MAX_NIGHT_HOURS) &&
    inRange(holidayHours, 0, 248) && inRange(holidayOver8Hours, 0, 248)
  if (!valid || annualSalary === 0) {
    return {
      error: valid ? undefined : '연봉·가족 수·수당 입력 범위를 확인해주세요.',
      monthlyGross: 0, monthlyNet: 0, annualNet: 0, hourlyWage: 0,
      overtimePay: 0, nightPay: 0, holidayBasePay: 0, holidayExtraPay: 0, holidayPay: 0, totalAllowance: 0,
      taxExempt: 0, taxableMonthly: 0,
      pension: 0, health: 0, care: 0, employment: 0,
      incomeTax: 0, localTax: 0, totalDeduction: 0,
    }
  }

  const monthlyBase = Math.round(annualSalary / 12)

  // ── 통상시급 ──
  const hourlyWage = monthlyBase / MONTHLY_WORK_HOURS

  // ── 수당 계산 (근로기준법 §56) ──
  // 소수 시간도 정확히 0.5원인 경계에서 버려지지 않도록 가산율과 시간을 정수비로 계산한다.
  const allowance = (rate: number, hours: number) => {
    if (!hours) return 0
    const { digits, places } = decimalParts(hours)
    const numerator = BigInt(monthlyBase) * BigInt(rate * 2) * digits
    return Number(roundRatio(numerator, BigInt(2 * MONTHLY_WORK_HOURS) * BigInt(10) ** BigInt(places)))
  }
  const overtimePay = allowance(OVERTIME_RATE, overtimeHours)
  const nightPay = allowance(NIGHT_RATE, nightHours)
  const holidayBasePay = allowance(HOLIDAY_RATE, holidayHours)
  const holidayExtraPay = allowance(HOLIDAY_OVER8_RATE, holidayOver8Hours)
  const holidayPay = holidayBasePay + holidayExtraPay
  const totalAllowance = overtimePay + nightPay + holidayPay

  // ── 총 월급여 ──
  // 식대·차량유지비는 연봉에 포함된 항목이므로 월급여에 가산하지 않는다.
  // (사람인·인크루트 등 표준 산식: 세전 월급 = 연봉÷12, 비과세액은 과세표준에서만 차감)
  const monthlyGross = monthlyBase + totalAllowance

  // ── 비과세 처리 (소득세법 §12) ──
  const mealExempt = Math.min(mealAllowance, MEAL_EXEMPT_LIMIT)
  const transportExempt = Math.min(transportAllowance, TRANSPORT_EXEMPT_LIMIT)
  const taxExempt = Math.min(mealExempt + transportExempt, monthlyGross)

  // ── 과세 월급여 ──
  const taxableMonthly = monthlyGross - taxExempt

  // ── 4대보험 (과세 월급여 기준) ──
  const pensionBase = Math.min(PENSION_INCOME_CAP, Math.max(PENSION_INCOME_MIN, Math.floor(taxableMonthly / 1000) * 1000))
  const pension = taxableMonthly > 0 ? premiumInTens(pensionBase, rules.pensionBps, 10_000) : 0
  const health = taxableMonthly > 0
    ? Math.min(rules.healthCap, Math.max(HEALTH_MONTHLY_MIN, premiumInTens(taxableMonthly, HEALTH_BPS, 20_000)))
    : 0
  // 한도와 절사를 반영한 건강보험료에 두 보험료율의 비를 곱한다.
  const care = premiumInTens(health, rules.carePpm, HEALTH_BPS * 100)
  const employment = premiumInTens(taxableMonthly, rules.employmentBps, 10_000)

  // 월 원천징수는 연말정산 추정식이 아닌 공식 급여 구간표를 조회한다.
  const incomeTax = monthlyWithholding(taxableMonthly, dependents, children)
  const localTax = Math.floor(incomeTax * 0.10 / 10) * 10

  // ── 합산 ──
  const totalDeduction = pension + health + care + employment + incomeTax + localTax
  // 보험료 하한이 급여보다 큰 경우 실수령액 표시의 하한은 0원이다.
  const monthlyNet = Math.max(0, monthlyGross - totalDeduction)
  const annualNet = monthlyNet * 12

  return {
    monthlyGross,
    monthlyNet,
    annualNet,
    hourlyWage,
    overtimePay,
    nightPay,
    holidayBasePay,
    holidayExtraPay,
    holidayPay,
    totalAllowance,
    taxExempt,
    taxableMonthly,
    pension,
    health,
    care,
    employment,
    incomeTax,
    localTax,
    totalDeduction,
  }
}
