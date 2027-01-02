import { inRange, MAX_MONEY } from './input-validation'

/** 모바일 키보드의 전각 숫자와 기호만 변환한다. 지수·분수 등 다른 문자는 그대로 검증한다. */
export function normalizeNumberWidth(text: string): string {
  return text.replace(/[０-９＋－，．％]/g, char => String.fromCharCode(char.charCodeAt(0) - 0xfee0))
}

export function hasValidCommaGrouping(text: string): boolean {
  return !text.includes(',') || /^\d{1,3}(?:,\d{3})+(?:\.\d*)?$/.test(text)
}

/** 이미 표시된 천 단위 쉼표는 숫자 편집 시 제거하고, 붙여넣은 값의 쉼표는 검증에 남긴다. */
export function normalizeNumericEdit(raw: string, display: string, invalid: boolean, event: InputEvent): string {
  const text = normalizeNumberWidth(raw)
  const edit = event.inputType?.startsWith('delete') || (event.inputType === 'insertText' && /^[\d.]+$/.test(normalizeNumberWidth(event.data ?? '')))
  return !invalid && display.includes(',') && edit ? text.replace(/,/g, '') : text
}

/** 천 단위 쉼표가 바뀌어도 커서 오른쪽의 숫자와 소수점은 같은 자리에 둔다. */
export function numericCaretPosition(raw: string, position: number, formatted: string, forwardDelete: boolean): number {
  let remaining = normalizeNumberWidth(raw.slice(position)).replace(/[^\d.]/g, '').length
  let index = formatted.length
  while (index > 0 && remaining > 0) {
    index--
    if (/[\d.]/.test(formatted[index])) remaining--
  }
  if (!forwardDelete && index > 0 && formatted[index - 1] === ',') index--
  return index
}

/** 만원 입력은 소수점 넷째 자리(1원)까지 정수로 변환한다. */
export function parseNumericInput(text: string, multiplier: 1 | 10000 = 1, decimal = false, min = 0, max = MAX_MONEY): number | null {
  if (!hasValidCommaGrouping(text)) return null
  const raw = text.replace(/,/g, '')
  if (raw === '.') return null
  let value: number
  if (multiplier === 10000) {
    if (!/^\d*(?:\.\d{0,4})?$/.test(raw)) return null
    const [whole, fraction = ''] = raw.split('.')
    value = Number(whole) * multiplier + Number(fraction.padEnd(4, '0'))
  } else {
    if (!(decimal ? /^\d*(?:\.\d*)?$/ : /^\d*$/).test(raw)) return null
    value = Number(raw)
  }
  return inRange(value, min, max) && Number.isSafeInteger(Math.trunc(value)) ? value : null
}

/** 단위를 명시해 붙여 넣은 금액만 원 단위로 검증한 뒤 입력칸의 단위로 변환한다. */
export function normalizeMoneyUnit(input: string, unit?: '원' | '만원'): string {
  if (!unit || !input.trimEnd().endsWith('원')) return input
  const text = input.trim().slice(0, -1).trimEnd()
  const inManWon = text.endsWith('만')
  const amount = inManWon ? text.slice(0, -1).trimEnd() : text
  if (!amount || amount.endsWith('.')) return input
  const won = parseNumericInput(amount, inManWon ? 10_000 : 1)
  if (won === null) return input
  return String(unit === '만원' ? won / 10_000 : won)
}
