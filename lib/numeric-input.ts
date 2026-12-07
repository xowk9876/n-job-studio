import { inRange, MAX_MONEY } from './input-validation'

export function hasValidCommaGrouping(text: string): boolean {
  return !text.includes(',') || /^\d{1,3}(?:,\d{3})+(?:\.\d*)?$/.test(text)
}

/** 이미 표시된 천 단위 쉼표는 숫자 편집 시 제거하고, 붙여넣은 값의 쉼표는 검증에 남긴다. */
export function normalizeNumericEdit(raw: string, display: string, invalid: boolean, event: InputEvent): string {
  const edit = event.inputType?.startsWith('delete') || (event.inputType === 'insertText' && /^[\d.]+$/.test(event.data ?? ''))
  return !invalid && display.includes(',') && edit ? raw.replace(/,/g, '') : raw
}

/** 천 단위 쉼표가 바뀌어도 커서 오른쪽의 숫자와 소수점은 같은 자리에 둔다. */
export function numericCaretPosition(raw: string, position: number, formatted: string, forwardDelete: boolean): number {
  let remaining = raw.slice(position).replace(/[^\d.]/g, '').length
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
