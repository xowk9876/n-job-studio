/** 음이 아닌 십진수를 정수와 소수 자릿수로 분리한다. 1e-7 같은 표기도 처리한다. */
export function decimalParts(value: number) {
  const [mantissa, exponent = '0'] = String(value).split('e')
  const [whole, fraction = ''] = mantissa.split('.')
  return { digits: BigInt(whole + fraction), places: fraction.length - Number(exponent) }
}

/** %p를 더할 때 3.53 + 0.5가 4.029999…로 바뀌는 것을 막는다. */
export function addRates(rate: number, points: number): number {
  const a = decimalParts(rate)
  const b = decimalParts(points)
  const places = Math.max(a.places, b.places)
  const sum = a.digits * BigInt(10) ** BigInt(places - a.places)
    + b.digits * BigInt(10) ** BigInt(places - b.places)
  return Number(`${sum}e-${places}`)
}

/** 연이율(%)을 월 이율로 바꾸되 원 단위 반올림·절사 시점까지 분수로 유지한다. */
export function monthlyRateRatio(annualRate: number) {
  const { digits, places } = decimalParts(annualRate)
  return { numerator: digits, denominator: BigInt(1200) * BigInt(10) ** BigInt(places) }
}

/** 음수가 아닌 분수를 가장 가까운 정수로 반올림한다. 정확히 절반이면 올린다. */
export function roundRatio(numerator: bigint, denominator: bigint) {
  return (numerator + denominator / BigInt(2)) / denominator
}

/** 원 단위 금액의 비율을 표시용으로만 반올림한다. 기간이 있으면 12개월 기준으로 환산한다. */
export function formatPercent(amount: number, total: number, digits: 1 | 2, months = 12): string {
  if (total === 0) return (0).toFixed(digits)
  const scale = BigInt(10 ** digits)
  const rounded = roundRatio(BigInt(amount) * BigInt(1200) * scale, BigInt(total) * BigInt(months))
  return `${rounded / scale}.${(rounded % scale).toString().padStart(digits, '0')}`
}
