/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require('node:assert/strict')
const { test } = require('node:test')
const { calcDsrLimit, STRESS_DSR_RATES } = require('../lib/mortgage')

const terms = {
  annualIncome: 60_000_000, existingDebtMonthlyPmt: 0, annualRate: 0,
  years: 30, stressBps: 0, dsrCap: 40,
}

test('DSR 한도가 소수여도 월 상환액은 정확히 원 미만만 버린다', () => {
  const exact = calcDsrLimit({ ...terms, dsrCap: 35.41 })
  assert.equal(exact.maxMonthlyPmt, 1_770_500)
  assert.equal(exact.maxPrincipal, 637_380_000)
  const below = calcDsrLimit({ ...terms, dsrCap: 35.41, annualIncome: 59_999_999, existingDebtMonthlyPmt: 100_000 })
  assert.equal(below.maxMonthlyPmt, 1_670_499)
  assert.equal(calcDsrLimit({ ...terms, dsrCap: 50 }).maxMonthlyPmt, 2_500_000)
})

test('DSR 연소득과 기존 월 상환액은 원 단위로 검증한다', () => {
  for (const patch of [{ annualIncome: 60_000_000.01 }, { existingDebtMonthlyPmt: 0.5 }]) {
    const result = calcDsrLimit({ ...terms, ...patch })
    assert.ok(result.error)
    assert.equal(result.maxPrincipal, 0)
  }
})

test('은행연합회 2026년 12월 31일 공시의 지역별 변동형 주담대 심사금리를 적용한다', () => {
  const estimate = stressBps => calcDsrLimit({ ...terms, annualRate: 4, stressBps })
  const metro = estimate(STRESS_DSR_RATES.metroMortgage)
  const local = estimate(STRESS_DSR_RATES.localMortgage)
  assert.equal(metro.stressedRate, 7)
  assert.equal(local.stressedRate, 4.75)
  assert.equal(metro.maxMonthlyPmt, 2_000_000)
  assert.ok(metro.maxPrincipal < local.maxPrincipal)
})
