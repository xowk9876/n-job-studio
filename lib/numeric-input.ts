import { inRange, MAX_MONEY } from './input-validation'

export function hasValidCommaGrouping(text: string): boolean {
  return !text.includes(',') || /^\d{1,3}(?:,\d{3})+(?:\.\d*)?$/.test(text)
}

/** 이미 표시된 천 단위 쉼표는 숫자 편집 시 제거하고, 붙여넣은 값의 쉼표는 검증에 남긴다. */
export function normalizeNumericEdit(raw: string, display: string, invalid: boolean, event: InputEvent): string {
  const edit = event.inputType?.startsWith('delete') || (event.inputType === 'insertText' && /^[\d.]+$/.test(event.data ?? ''))
  return !invalid && display.includes(',') && edit ? raw.replace(/,/g, '') : raw
}

/** 만원 입력은 소수점 넷째 자리(1원)까지 정수로 변환한다. */
export function parseNumericInput(text: string, multiplier: 1 | 10000 = 1, decimal = false, min = 0, max = MAX_MONEY): number | null {
  if (!hasValidCommaGrouping(text)) return null
  const raw = text.replace(/,/g, '')
  let value: number
  if (multiplier === 10000) {
    if (!/^\d*(?:\.\d{0,4})?$/.test(raw)) return null
    const [whole, fraction = ''] = raw.split('.')
    value = Number(whole) * multiplier + Number(fraction.padEnd(4, '0'))
  } else {
    if (!(decimal ? /^\d*(?:\.\d*)?$/ : /^\d*$/).test(raw)) return null
    value = raw === '.' ? 0 : Number(raw)
  }
  return inRange(value, min, max) && Number.isSafeInteger(Math.trunc(value)) ? value : null
}
