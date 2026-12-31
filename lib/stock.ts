import { MAX_MONEY } from './input-validation'
import { roundRatio } from './money-math'
import { normalizeMoneyUnit, normalizeNumberWidth, parseNumericInput } from './numeric-input'

export type StockDraft = {
  mode: 'price' | 'rate'
  direction: 'up' | 'down'
  name: string
  principal: string
  buy: string
  current: string
  rate: string
}

export const emptyStockDraft: StockDraft = {
  mode: 'price', direction: 'up', name: '', principal: '', buy: '', current: '', rate: '',
}

export const stockFields = {
  principal: { label: '투자원금', unit: '원', placeholder: '1,000,000', places: 0, min: 1, max: MAX_MONEY },
  buy: { label: '1주 평균 매수가', unit: '원', placeholder: '50,000', places: 2, min: 0.01, max: MAX_MONEY },
  current: { label: '1주 현재가', unit: '원', placeholder: '55,000', places: 2, min: 0, max: MAX_MONEY },
  rate: { label: '등락률', unit: '%', placeholder: '10', places: 4, min: 0, max: 1_000_000 },
} as const
export type StockField = keyof typeof stockFields

/** 증권 앱에서 복사한 값은 해당 입력란의 단위만 떼고, 부호는 변동 방향으로 옮긴다. */
export function stockNumberPatch(field: StockField, text: string): Partial<StockDraft> {
  const numeric = normalizeNumberWidth(text)
  // 총 투자금은 원·만원을 인식하고, 주당 가격은 기존대로 원 단위만 허용한다.
  const normalized = field === 'principal' ? normalizeMoneyUnit(numeric, '원') : numeric
  const trimmed = normalized.trim()
  const value = trimmed.endsWith(stockFields[field].unit) && /\d/.test(trimmed)
    ? trimmed.slice(0, -1).trimEnd()
    : normalized
  if (field === 'rate' && /^[+−-]/.test(value.trimStart())) {
    const signed = value.trimStart()
    return { direction: signed[0] === '+' ? 'up' : 'down', rate: signed.slice(1).trimStart() }
  }
  return { [field]: value }
}

export function restoreStockDraft(saved: unknown): StockDraft {
  const restored = { ...emptyStockDraft }
  if (typeof saved !== 'object' || !saved) return restored
  const values = saved as Partial<Record<keyof StockDraft, unknown>>
  if (values.mode === 'rate') restored.mode = 'rate'
  if (values.direction === 'down') restored.direction = 'down'
  for (const key of ['name', 'principal', 'buy', 'current', 'rate'] as const) {
    const value = values[key]
    if (typeof value === 'string') restored[key] = value.slice(0, key === 'name' ? 40 : 30)
  }
  return restored
}

type StockResult = {
  valuation: number
  profit: number
  returnPct: number
  recoveryPct: number | null
  returnPctText: string
  recoveryPctText: string | null
}
type StockEvaluation = {
  errors: Partial<Record<StockField, string>>
  rangeError?: string
  result?: StockResult
}

function formatPercent(change: number, basis: number): string {
  if (change === 0) return '0%'
  const numerator = BigInt(Math.abs(change)) * BigInt(100)
  const denominator = BigInt(basis)
  let scale = BigInt(100)
  // 변동률이나 남은 원금 비율이 0.01% 미만이면 유효숫자 두 자리를 유지해 0%·−100%와 구분한다.
  const precisionBasis = change < 0 && basis + change > 0
    ? BigInt(Math.min(-change, basis + change)) * BigInt(100)
    : numerator
  if (precisionBasis * scale < denominator) {
    while (precisionBasis * scale < denominator * BigInt(10)) scale *= BigInt(10)
  }
  const rounded = roundRatio(numerator * scale, denominator)
  const whole = (rounded / scale).toLocaleString('ko-KR')
  const fraction = (rounded % scale).toString().padStart(scale.toString().length - 1, '0').replace(/0+$/, '')
  return `${change < 0 ? '−' : '+'}${whole}${fraction ? '.' + fraction : ''}%`
}

export function evaluateStock(draft: StockDraft): StockEvaluation {
  const errors: StockEvaluation['errors'] = {}
  function read(key: StockField): number | null {
    const raw = draft[key].trim()
    if (!raw) return null
    const { places, min, max, unit } = stockFields[key]
    const limit = key === 'rate' && draft.direction === 'down' ? 100 : max
    const fraction = raw.split('.')[1]
    const amount = raw === '.' ? null : parseNumericInput(raw, 1, places > 0, min, limit)
    if (amount === null || (fraction?.length ?? 0) > places) {
      const precision = places ? `소수 ${places}자리까지` : '정수로'
      errors[key] = `${min.toLocaleString('ko-KR')}~${limit.toLocaleString('ko-KR')}${unit} 범위에서 ${precision} 입력하세요.`
      return null
    }
    return amount
  }

  const principal = read('principal')
  let basis: number
  let ending: number
  if (draft.mode === 'price') {
    const buy = read('buy')
    const current = read('current')
    if (buy === null || current === null) return { errors }
    basis = Math.round(buy * 100)
    ending = Math.round(current * 100)
  } else {
    const rate = read('rate')
    if (rate === null) return { errors }
    basis = 1_000_000 // 100%를 0.0001% 단위로 표현
    ending = basis + (draft.direction === 'down' ? -1 : 1) * Math.round(rate * 10_000)
  }
  if (principal === null) return { errors }

  // 매수가와 현재가의 비율을 유지한 채 최종 평가액만 원 단위로 반올림한다.
  const numerator = BigInt(principal) * BigInt(ending)
  const denominator = BigInt(basis)
  const valuation = Number(roundRatio(numerator, denominator))
  if (!Number.isSafeInteger(valuation)) {
    return { errors, rangeError: '평가금액이 원 단위로 표시할 수 있는 범위를 넘습니다. 입력값을 확인하세요.' }
  }
  const change = ending - basis
  const canRecover = ending > 0 && change < 0
  return {
    errors,
    result: {
      valuation,
      profit: valuation - principal,
      returnPct: change * 100 / basis,
      recoveryPct: canRecover ? -change * 100 / ending : null,
      returnPctText: formatPercent(change, basis),
      recoveryPctText: canRecover ? formatPercent(-change, ending) : null,
    },
  }
}
