/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { monthlyWithholding } = require('../lib/withholding-tax.ts')
const { calcSalary } = require('../lib/salary.ts')
const { calcMortgage, calcDsrLimit } = require('../lib/mortgage.ts')
const { calcSeverance } = require('../lib/severance.ts')
const { calcSavings } = require('../lib/savings.ts')
const { calcJeonse } = require('../lib/jeonse.ts')
const { mergeStoredInputs, migrateSalaryInputs, parseCalendarDate } = require('../lib/input-validation.ts')
const { numericCaretPosition, parseNumericInput } = require('../lib/numeric-input.ts')
const salary = { annualSalary: 36_000_000, dependents: 1, children: 0, overtimeHours: 0, nightHours: 0, holidayHours: 0, mealAllowance: 0, transportAllowance: 0 }
const retirement = { avgMonthly3: 3_500_000, annualBonus: 0, startDate: '2020-01-01', endDate: '2026-04-30' }
const mortgage = { principal: 300_000_000, annualRate: 3.5, years: 30, type: 'equal-payment' }
const savings = { type: 'savings', amount: 500_000, annualRate: 5, months: 12, interestType: 'simple' }

test('예적금 세후 연환산 수익률은 표시할 때만 소수 둘째 자리로 반올림한다', t => {
  const { createElement } = require('react')
  const { renderToStaticMarkup } = require('react-dom/server')
  const stores = require('../store')
  const Page = require('../app/savings/page').default
  const input = { ...stores.useSavingsStore.getInitialState(), type: 'deposit', amount: 10_000_000, annualRate: 2.5, months: 12 }
  t.mock.method(stores, 'useSavingsStore', () => input)
  assert.match(renderToStaticMarkup(createElement(Page)), />2\.12%<\/span>/) // 2.115%
  Object.assign(input, { type: 'savings', amount: 100_000, annualRate: 2.3 })
  assert.match(renderToStaticMarkup(createElement(Page)), />1\.06%<\/span>/) // 1.055%
  Object.assign(input, { type: 'deposit', amount: 10_000_000, annualRate: 2.5, months: 6 })
  assert.match(renderToStaticMarkup(createElement(Page)), />2\.12%<\/span>/)
  input.amount = 0
  assert.match(renderToStaticMarkup(createElement(Page)), />0\.00%<\/span>/)
})

test('대출 원금 대비 총이자와 전세가율은 0.05%p 경계에서 올리고 위험 구간은 보존한다', t => {
  const { createElement } = require('react')
  const { renderToStaticMarkup } = require('react-dom/server')
  const stores = require('../store')
  const Mortgage = require('../app/mortgage/page').default
  const Jeonse = require('../app/jeonse/page').default
  const loan = { ...stores.useMortgageStore.getInitialState(), principal: 300_000_000, annualRate: 2.07, years: 5, type: 'bullet' }
  const rent = { ...stores.useJeonseStore.getInitialState(), jeonsDeposit: 80_050_000, wolseDeposit: 0, marketPrice: 100_000_000 }
  t.mock.method(stores, 'useMortgageStore', () => loan)
  t.mock.method(stores, 'useJeonseStore', () => rent)
  assert.match(renderToStaticMarkup(createElement(Mortgage)), />10\.4%<\/div>/)
  assert.match(renderToStaticMarkup(createElement(Jeonse)), /전세가율 80\.1%/)
  rent.jeonsDeposit = 79_999_999
  assert.match(renderToStaticMarkup(createElement(Jeonse)), /전세가율 80% 미만<\/span>/)
  Object.assign(rent, { direction: 'wolse-to-jeonse', currentWolseDeposit: 50_000_000, currentWolse: 100_000, conversionRate: 4 })
  assert.match(renderToStaticMarkup(createElement(Jeonse)), /전세가율 80\.0%<\/span>/)
})

test('대출금 한글 표시는 억 단위 경계와 만원 미만 잔액을 정확하게 보존한다', t => {
  const { createElement } = require('react')
  const { renderToStaticMarkup } = require('react-dom/server')
  const stores = require('../store')
  const Page = require('../app/mortgage/page').default
  const input = { ...stores.useMortgageStore.getInitialState() }
  t.mock.method(stores, 'useMortgageStore', () => input)
  for (const [principal, text] of [
    [105_000_000, '1억 500만원'],
    [299_990_000, '2억 9,999만원'],
    [100_000_001, '1억 1원'],
    [19_999, '1만 9,999원'],
    [1_000_000_000_000, '1조원'],
  ]) {
    input.principal = principal
    assert.ok(renderToStaticMarkup(createElement(Page)).includes(`= ${principal.toLocaleString('ko-KR')}원 (${text})`), text)
  }
  input.principal = 9_999
  assert.match(renderToStaticMarkup(createElement(Page)), /= 9,999원<\/p>/)
})

test('시급이 최저임금보다 조금 낮을 때 반올림으로 경고와 표시가 모순되지 않는다', t => {
  const { createElement } = require('react')
  const { renderToStaticMarkup } = require('react-dom/server')
  const stores = require('../store')
  t.mock.method(Date, 'now', () => Date.parse('2026-12-31T23:59:59+09:00'))
  const Page = require('../app/salary/page').default
  const input = { ...stores.useSalaryStore.getInitialState(), annualSalary: 25_882_548 }
  t.mock.method(stores, 'useSalaryStore', () => input)
  const below = renderToStaticMarkup(createElement(Page))
  assert.match(below, /통상시급 10,319\.995원 — 2026 최저임금 10,320원 미만/)
  assert.match(below, />시급 10,319\.995원<\/span>/)
  input.annualSalary = 25_882_560
  const at = renderToStaticMarkup(createElement(Page))
  assert.doesNotMatch(at, /최저임금 10,320원 미만/)
  assert.match(at, />시급 10,320원<\/span>/)
})

test('DSR과 연환산 수익률은 반올림 바로 아래와 정확한 경계값을 구분한다', () => {
  const { formatPercent } = require('../lib/money-math')
  assert.equal(formatPercent(101_999 * 12, 48_000_000, 1), '2.5')
  assert.equal(formatPercent(102_000 * 12, 48_000_000, 1), '2.6')
  assert.equal(formatPercent(211_499, 10_000_000, 2), '2.11')
  assert.equal(formatPercent(211_500, 10_000_000, 2), '2.12')
  assert.equal(formatPercent(423_000, 10_000_000, 2, 24), '2.12')
})

test('소수 시간 수당은 0.5원부터 올리고 원 미만 급여는 거부한다', () => {
  const input = { ...salary, annualSalary: 2_000_900 * 12 }
  assert.equal(calcSalary({ ...input, overtimeHours: 0.57 }).overtimePay, 8_186)
  assert.equal(calcSalary({ ...input, overtimeHours: 0.569999 }).overtimePay, 8_185)
  assert.equal(calcSalary({ ...input, holidayHours: 0.57 }).holidayBasePay, 8_186)
  assert.equal(calcSalary({ ...salary, annualSalary: 2_002_220 * 12, nightHours: 2.05 }).nightPay, 9_820)
  for (const field of ['annualSalary', 'mealAllowance', 'transportAllowance']) {
    assert.ok(calcSalary({ ...salary, [field]: salary[field] + 0.5 }).error)
  }
})

test('연장수당은 0.5원을 올리고 휴일수당은 화면에 표시한 두 구간의 합과 일치한다', () => {
  const overtime = calcSalary({ ...salary, annualSalary: 30_140_000, overtimeHours: 11 })
  assert.equal(overtime.overtimePay, 198_290)
  const holiday = calcSalary({ ...salary, annualSalary: 33_000_000, holidayHours: 8, holidayOver8Hours: 2 })
  assert.equal(holiday.holidayBasePay, 157_895)
  assert.equal(holiday.holidayExtraPay, 52_632)
  assert.equal(holiday.holidayPay, 210_527)
  assert.equal(holiday.totalAllowance, holiday.holidayBasePay + holiday.holidayExtraPay)
  assert.equal(holiday.monthlyGross, 2_750_000 + holiday.totalAllowance)
})
test('대출 3개 상환 방식에서 월 이자 335,033.5원을 335,034원으로 반올림한다', () => {
  for (const type of ['bullet', 'equal-principal', 'equal-payment']) {
    const loan = calcMortgage({ ...mortgage, type, principal: 100_010_000, annualRate: 4.02 })
    assert.equal(loan.schedule[0].interest, 335_034)
    if (type === 'bullet') assert.equal(loan.totalInterest, 120_612_240)
  }
  assert.equal(calcMortgage({ ...mortgage, annualRate: 4.01999999, principal: 100_010_000 }).schedule[0].interest, 335_033)
  assert.equal(calcMortgage({ ...mortgage, annualRate: 1e-7, principal: 6_000_000_000 }).schedule[0].interest, 1)
})
test('비교 금리와 스트레스 금리를 합산할 때 소수점 아래의 오차를 이자로 넘기지 않는다', () => {
  const { addRates } = require('../lib/money-math.ts')
  const rate = addRates(3.53, 0.5)
  assert.equal(rate, 4.03)
  assert.equal(calcMortgage({ ...mortgage, principal: 100_020_000, annualRate: rate, type: 'bullet' }).monthlyPayment, 335_901)
  assert.equal(addRates(1e-7, 0.5), 0.5000001)
  assert.equal(calcDsrLimit({ annualIncome: 60_000_000, existingDebtMonthlyPmt: 0, annualRate: 3.53, years: 30, stressBps: 0.5, dsrCap: 40 }).stressedRate, 4.03)
})
test('전월세 양방향 환산은 정확히 0.5원이면 올리고 법정 상한을 넘기지 않는다', () => {
  assert.equal(calcJeonse({ direction: 'jeonse-to-wolse', jeonsDeposit: 100_010_000, conversionRate: 4.02 }).monthlyRent, 335_034)
  assert.equal(calcJeonse({ direction: 'wolse-to-jeonse', currentWolse: 100_011, conversionRate: 4.352 }).jeonseDeposit, 27_576_563)
  assert.equal(calcJeonse({ direction: 'jeonse-to-wolse', jeonsDeposit: 100_000_200, conversionRate: 5.25 }).monthlyRent, 437_500)
  assert.ok(calcJeonse({ direction: 'jeonse-to-wolse', jeonsDeposit: 1.5, conversionRate: 5 }).error)
})
test('천 단위 쉼표 재정렬과 양방향 삭제 후에도 같은 숫자 사이에서 편집한다', () => {
  assert.equal(numericCaretPosition('1,2934', 4, '12,934', false), 4)
  assert.equal(numericCaretPosition('1,2934', 4, '12934', false), 3)
  assert.equal(numericCaretPosition('1234', 1, '1,234', false), 1)
  assert.equal(numericCaretPosition('1234', 1, '1,234', true), 2)
  assert.equal(numericCaretPosition('.50', 1, '0.50', false), 2)
  assert.equal(numericCaretPosition('１，２３４', 3, '1,234', false), 3)
  assert.equal(numericCaretPosition('１２．３４', 2, '12.34', false), 2)
  assert.equal(numericCaretPosition('-8.5', 4, '8.5', false), 3)
})
function finiteTree(value) {
  if (typeof value === 'number') assert.ok(Number.isFinite(value))
  else if (value && typeof value === 'object') Object.values(value).forEach(finiteTree)
}

test('official 2026 table: salary bands and family columns', () => {
  assert.equal(monthlyWithholding(3_000_000, 1), 74_350)
  assert.equal(monthlyWithholding(3_019_999, 1), 74_350)
  assert.equal(monthlyWithholding(3_000_000, 2), 56_850)
  assert.equal(monthlyWithholding(3_000_000, 3), 31_940)
  assert.equal(monthlyWithholding(3_500_000, 1), 127_220)
  assert.equal(monthlyWithholding(1_059_999, 1), 0)
  assert.equal(monthlyWithholding(1_060_000, 1), 1_040)
  assert.equal(monthlyWithholding(10_000_000, 1), 1_507_400)
})
test('official monthly child deduction and non-negative tax', () => {
  assert.equal(monthlyWithholding(3_000_000, 2, 1), 36_020)
  assert.equal(monthlyWithholding(3_000_000, 3, 2), 0)
  assert.equal(monthlyWithholding(10_000_000, 4, 3), 1_091_680)
})
test('자녀 공제 뒤 소득세가 1,000원 미만이면 소득세와 지방소득세를 징수하지 않는다', () => {
  const input = { ...salary, annualSalary: 2_270_000 * 12, dependents: 2, children: 1 }
  assert.equal(calcSalary(input).incomeTax, 0)
  assert.equal(calcSalary(input).localTax, 0)
  assert.equal(monthlyWithholding(2_290_000, 2, 1), 1_010)
})
test('official high-income formulas at bracket boundaries', () => {
  const base = 1_507_400
  for (const [income, extra] of [[14_000_000,1_397_000],[28_000_000,6_610_600],[30_000_000,7_394_600],[45_000_000,13_394_600],[87_000_000,31_034_600],[100_000_000,36_884_600]]) {
    assert.equal(monthlyWithholding(income, 1), base + extra)
  }
})
test('official table covers every salary interval without missing or duplicate rows', () => {
  const table = require('../data/income-tax-2026.json')
  assert.equal(table.rows.length, 646)
  assert.equal(table.rows[0][0], 770)
  assert.equal(table.rows.at(-1)[1], 10_000)
  table.rows.forEach((row, i) => {
    assert.equal(row.length, 13)
    if (i) assert.equal(table.rows[i - 1][1], row[0])
    row.slice(2).forEach(value => assert.equal(value % 10, 0))
  })
})
test('2026 salary uses monthly table, non-taxable pay, and whole-thousand pension basis', () => {
  assert.equal(calcSalary(salary, 2026).incomeTax, 74_350)
  const result = calcSalary({ ...salary, annualSalary: 36_001_200, mealAllowance: 100 }, 2026)
  assert.equal(result.taxableMonthly, 3_000_000)
  assert.equal(result.pension, 142_500)
  assert.equal(result.monthlyNet + result.totalDeduction, result.monthlyGross)
})
test('2026 social insurance matches the official simulator for a monthly salary of 3,001,000 won', () => {
  const r = calcSalary({ ...salary, annualSalary: 36_012_000 }, 2026)
  assert.deepEqual([r.pension, r.health, r.care, r.employment], [142_540, 107_880, 14_170, 27_000])
})
test('employee health premium stays within 2026 limits, including long-term care basis', () => {
  const low = calcSalary({ ...salary, annualSalary: 2_400_000 }, 2026)
  const high = calcSalary({ ...salary, annualSalary: 2_400_000_000 }, 2026)
  assert.equal(low.health, 10_080)
  assert.equal(low.pension, 19_470)
  assert.equal(high.pension, 313_020)
  assert.equal(high.health, 4_591_740)
  assert.equal(high.care, 603_370)
  const sample = calcSalary({ ...salary, annualSalary: 24_000_000 }, 2026)
  assert.equal(sample.health, 71_900)
  assert.equal(sample.care, 9_440)
  const truncated = calcSalary({ ...salary, annualSalary: 25_200_000 }, 2026)
  assert.equal(truncated.health, 75_490)
  assert.equal(truncated.care, 9_910)
})
test('two 8-hour holidays do not become one 16-hour holiday', () => {
  const base = { ...salary, annualSalary: 50_160_000 }
  assert.equal(calcSalary({ ...base, holidayHours: 16 }).holidayPay, 480_000)
  assert.equal(calcSalary({ ...base, holidayHours: 8, holidayOver8Hours: 2 }).holidayPay, 320_000)
})
test('월 야간근로가 40시간을 넘어도 입력값과 야간수당을 유지한다', () => {
  const input = { ...salary, annualSalary: 50_160_000 }
  for (const nightHours of [0, 40, 41, 80, 248]) {
    const result = calcSalary({ ...input, nightHours })
    assert.equal(result.nightPay, nightHours * 10_000)
    assert.equal(result.monthlyGross, 4_180_000 + result.nightPay)
    assert.equal(mergeStoredInputs({ nightHours }, input).nightHours, nightHours)
  }
  assert.ok(calcSalary({ ...input, nightHours: 249 }).error)
  assert.equal(mergeStoredInputs({ nightHours: 249 }, input).nightHours, 0)
})
test('severance uses next day of last work as the retirement date and keeps daily precision', () => {
  const result = calcSeverance(retirement)
  assert.equal(result.averageDailyWage, 10_500_000 / 89)
  assert.equal(result.workDays, 2312)
  assert.equal(result.severancePay, 22_418_963)
})
test('severance: calendar anniversary, leap year, invalid date, ordinary wage floor', () => {
  assert.equal(calcSeverance({ ...retirement, startDate: '2024-01-01', endDate: '2024-12-30' }).isEligible, false)
  assert.equal(calcSeverance({ ...retirement, startDate: '2024-01-01', endDate: '2024-12-31' }).isEligible, true)
  assert.ok(calcSeverance({ ...retirement, endDate: '2026-02-30' }).error)
  assert.equal(calcSeverance({ ...retirement, regularHourlyWage: 20_000 }).dailyWage, 160_000)
  assert.equal(parseCalendarDate('2026-02-29'), null)
  assert.ok(parseCalendarDate('2024-02-29'))
})
test('고용노동부 예제의 산입 대상 연차수당과 재직일수를 반영한다', () => {
  const input = { avgMonthly3: 2_360_000, annualBonus: 4_000_000, annualLeavePay: 300_000, startDate: '2014-10-02', endDate: '2017-09-15' }
  const result = calcSeverance(input)
  assert.equal(result.workDays, 1080)
  assert.equal(result.averageDailyWage, 8_155_000 / 92)
  assert.equal(result.severancePay, 7_868_434)
  assert.ok(calcSeverance({ ...input, annualLeavePay: -1 }).error)
  assert.ok(calcSeverance({ ...input, startDate: '1970-01-01', endDate: '2035-01-01', regularHourlyWage: 1_000_000_000_000 }).error)
  assert.equal(calcSeverance(retirement).severancePay, calcSeverance({ ...retirement, annualLeavePay: 0 }).severancePay)
})
test('severance average wage matches the labour ministry calculator at month ends', () => {
  // 입력은 마지막 근무일. 3개월 산정기간은 그 다음 날(법적 퇴직일) 기준.
  for (const [endDate, days] of [
    ['2026-05-27', 89], ['2026-05-28', 89], ['2026-05-29', 90], ['2026-05-30', 91],
    ['2024-05-28', 90], ['2024-05-29', 90], ['2026-07-30', 92], ['2026-12-30', 92],
  ]) {
    assert.equal(calcSeverance({ ...retirement, endDate }).averageDailyWage, 10_500_000 / days)
  }
})
for (const type of ['equal-payment', 'equal-principal', 'bullet']) {
  test(`mortgage ${type}: pays principal exactly, zero final balance`, () => {
    for (const annualRate of [0, 1e-14, 3.5, 100]) {
      const result = calcMortgage({ ...mortgage, type, annualRate })
      finiteTree(result)
      assert.equal(result.schedule.length, 360)
      assert.equal(result.schedule.at(-1).remaining, 0)
      assert.equal(result.schedule.reduce((sum, row) => sum + row.principal, 0), mortgage.principal)
      assert.ok(result.schedule.every(row => row.remaining >= 0 && row.principal >= 0))
      assert.equal(result.totalPayment, mortgage.principal + result.totalInterest)
    }
  })
}
test('장기 상환표는 매월 잔액을 약정 곡선에 맞춰 마지막 달까지 원금을 나눠 갚는다', () => {
  const fixed = calcMortgage({ type: 'equal-payment', principal: 100_000_000, annualRate: 15, years: 50 })
  assert.equal(fixed.schedule.at(-1).payment, 1_250_725)
  assert.equal(fixed.totalInterest, 650_434_805)
  assert.ok(fixed.schedule.every(row => Math.abs(row.payment - 1_250_725) <= 1))
  const equal = calcMortgage({ type: 'equal-principal', principal: 100_000, annualRate: 0, years: 50 })
  assert.equal(equal.schedule.at(-1).principal, 167)
  assert.ok(equal.schedule.every(row => [166, 167].includes(row.principal)))
})
test('DSR tiny interest behaves like zero interest and existing debt reduces available payment', () => {
  const input = { annualIncome: 60_000_000, existingDebtMonthlyPmt: 0, annualRate: 0, stressBps: 0, years: 30, dsrCap: 40 }
  assert.equal(calcDsrLimit(input).maxPrincipal, 720_000_000)
  assert.ok(Math.abs(calcDsrLimit({ ...input, annualRate: 1e-14 }).maxPrincipal - 720_000_000) <= 1)
  assert.equal(calcDsrLimit({ ...input, existingDebtMonthlyPmt: 2_000_001 }).maxPrincipal, 0)
  const overIncome = calcDsrLimit({ ...input, existingDebtMonthlyPmt: 6_000_000 })
  assert.equal(overIncome.utilization, 120)
  assert.equal(overIncome.maxPrincipal, 0)
})
test('savings: independent 12-month simple-interest example and ISA tax', () => {
  const r = calcSavings(savings)
  assert.equal(r.principal, 6_000_000)
  assert.equal(r.grossInterest, 162_500)
  assert.equal(r.taxAmount, 25_020)
  assert.equal(r.maturityAmount, 6_137_480)
  assert.equal(r.isa.isaTax, 0)
})
test('예금은 세전 이자와 세목별 끝수를 처리하고 ISA 일반형 한도 초과분에만 과세한다', () => {
  const input = { ...savings, type: 'deposit', amount: 4_975, annualRate: 4 }
  assert.equal(calcSavings(input).grossInterest, 199)
  assert.equal(calcSavings(input).taxAmount, 20)
  assert.equal(calcSavings({ ...input, amount: 4_974 }).grossInterest, 198)
  const over = calcSavings({ ...input, amount: 50_025_000 })
  assert.equal(over.grossInterest, 2_001_000)
  assert.equal(over.isa.isaTax, 90)
  assert.equal(calcSavings({ ...input, amount: 50_000_000 }).isa.isaTax, 0)
})
test('compound savings preserve won precision for small rates and long terms', () => {
  // Independently evaluated at 80 decimal places using the annuity-due formula.
  const input = { ...savings, amount: 1_000_000_000_000, months: 600, interestType: 'compound' }
  assert.equal(calcSavings({ ...input, annualRate: 1e-10 }).grossInterest, 15_025)
  assert.equal(calcSavings({ ...input, annualRate: 3.125 }).grossInterest, 848_005_694_191_265)
})
test('jeonse conversion and low ratio never promises safety', () => {
  const r = calcJeonse({ direction: 'jeonse-to-wolse', jeonsDeposit: 300_000_000, wolseDeposit: 50_000_000, conversionRate: 5, marketPrice: 500_000_000 })
  assert.equal(r.monthlyRent, 1_041_667)
  assert.doesNotMatch(r.risk.label, /안전/)
  assert.ok(calcJeonse({ direction: 'wolse-to-jeonse', currentWolse: 1_000_000, conversionRate: 0 }).error)
})
test('보증금을 월세로 바꿀 때 원 미만을 올려 법정 상한을 넘기지 않는다', () => {
  const input = { direction: 'jeonse-to-wolse', jeonsDeposit: 100_000_200, wolseDeposit: 0, conversionRate: 5.25 }
  assert.equal(calcJeonse(input).monthlyRent, 437_500)
  const above = calcJeonse({ ...input, conversionRate: 6 })
  assert.equal(above.monthlyRent, 500_001)
  assert.equal(above.legalMonthlyCap, 437_500)
  assert.equal(calcJeonse({ direction: 'wolse-to-jeonse', currentWolse: 500_001, conversionRate: 6 }).jeonseDeposit, 100_000_200)
})
test('jeonse rejects an increased deposit in a conversion to monthly rent', () => {
  const input = { direction: 'jeonse-to-wolse', jeonsDeposit: 100_000_000, conversionRate: 5 }
  assert.ok(calcJeonse({ ...input, wolseDeposit: 100_010_000 }).error)
  assert.equal(calcJeonse({ ...input, wolseDeposit: 100_000_000 }).monthlyRent, 0)
})
test('all calculators reject invalid and non-finite values without NaN or unbounded loops', () => {
  for (const bad of [NaN, Infinity, -1, 1e100]) {
    for (const r of [calcSalary({ ...salary, annualSalary: bad }), calcSeverance({ ...retirement, avgMonthly3: bad }), calcMortgage({ ...mortgage, principal: bad }), calcSavings({ ...savings, amount: bad }), calcJeonse({ direction: 'jeonse-to-wolse', jeonsDeposit: bad, conversionRate: 5 })]) {
      assert.ok(r.error); finiteTree(r)
    }
  }
  assert.ok(calcSavings({ ...savings, months: Infinity }).error)
  assert.ok(calcMortgage({ ...mortgage, years: 1.5 }).error)
})
test('numeric input validates multiplied values and rejects negative/exponential text', () => {
  assert.equal(parseNumericInput('5,000', 10000), 50_000_000)
  assert.equal(parseNumericInput('3.125', 1, true, 0, 100), 3.125)
  assert.equal(parseNumericInput('3,5', 1, true, 0, 100), null)
  for (const bad of ['12,34', '1,,234', ',123', '1,234.5,6']) {
    assert.equal(parseNumericInput(bad, 10000), null, bad)
  }
  assert.equal(parseNumericInput('1,234.56', 10000), 12_345_600)
  for (const bad of ['9'.repeat(400), '-20', '1e5', '1.2.3']) assert.equal(parseNumericInput(bad, 10000), null)
  assert.equal(parseNumericInput('100000001', 10000), null)
  assert.equal(parseNumericInput('101', 1, true, 0, 100), null)
})
test('persist merge retains legitimate saved date, rejects poisoned values and incompatible enum', () => {
  const set = () => {}
  const current = { endDate: '', annualSalary: 40_000_000, dependents: 1, children: 0, type: 'equal-payment', set }
  const merged = mergeStoredInputs({ endDate: '2026-10-15', annualSalary: null, dependents: 2, children: 5, type: 'deposit', set: 'bad', extra: 5 }, current)
  assert.equal(merged.endDate, '2026-10-15')
  assert.equal(merged.annualSalary, current.annualSalary)
  assert.equal(merged.type, 'equal-payment')
  assert.equal(merged.children, 1)
  assert.equal(merged.set, set)
  assert.equal(merged.extra, undefined)
})
test('salary migration preserves valid inputs and explicitly flags ambiguous holiday totals', () => {
  const migrated = migrateSalaryInputs({ annualSalary: 50_000_000, holidayHours: 16 }, 1)
  assert.equal(migrated.annualSalary, 50_000_000)
  assert.equal(migrated.holidayHours, 0)
  assert.equal(migrated.holidayOver8Hours, 0)
  assert.equal(migrated.holidayReviewRequired, true)
})

test('만원 금액을 1원 단위로 환산하고 원 미만과 상한 초과를 거부한다', () => {
  for (const [text, won] of [
    ['.0001', 1], ['2.3', 23_000], ['95.5000', 955_000], ['9,876.5432', 98_765_432],
    ['99,999,999.9999', 999_999_999_999], ['100,000,000', 1_000_000_000_000],
  ]) assert.equal(parseNumericInput(text, 10000), won)
  for (const text of ['0.00001', '100,000,000.0001']) assert.equal(parseNumericInput(text, 10000), null)
  assert.equal(parseNumericInput('0.1'), null)
  assert.equal(parseNumericInput('.', 10_000), null)
  assert.equal(parseNumericInput('.', 1, true), null)
  assert.equal(parseNumericInput('0', 1, true), 0)
})

test('전월세에서 보증금 차액·월세가 0이거나 두 금리가 같으면 한쪽이 유리하다고 표시하지 않는다', () => {
  const sameDeposit = calcJeonse({ direction: 'jeonse-to-wolse', jeonsDeposit: 50_000_000, wolseDeposit: 50_000_000, conversionRate: 5.25 })
  const zeroRent = calcJeonse({ direction: 'wolse-to-jeonse', currentWolseDeposit: 50_000_000, currentWolse: 0, conversionRate: 5.25 })
  assert.equal(sameDeposit.monthlyRent, 0)
  assert.equal(zeroRent.jeonseDeposit, 50_000_000)
  assert.match(sameDeposit.suggestion, /모두 0원/)
  assert.match(zeroRent.suggestion, /모두 0원/)
  for (const direction of ['jeonse-to-wolse', 'wolse-to-jeonse']) {
    const r = calcJeonse({ direction, conversionRate: 3, jeonsDeposit: 100_000_000, currentWolse: 250_000 })
    assert.match(r.suggestion, /같습니다/)
  }
})

test('금액 입력 시 원·만원을 구분하고 전각 숫자를 지원한다', () => {
  const { normalizeMoneyUnit, normalizeNumericEdit } = require('../lib/numeric-input')
  const paste = (value, unit) => {
    const input = normalizeNumericEdit(value, '1,234', false, { inputType: 'insertFromPaste' })
    return parseNumericInput(normalizeMoneyUnit(input, unit), unit === '만원' ? 10000 : 1)
  }
  for (const unit of ['원', '만원']) {
    for (const text of ['36,000,000원', '３，６００만원', '3,600만 원', ' 3600 만원 ']) {
      assert.equal(paste(text, unit), 36_000_000)
    }
    assert.equal(paste('1원', unit), 1)
    assert.equal(paste('0.0001만원', unit), 1)
    assert.equal(paste('999,999,999,999원', unit), 999_999_999_999)
    for (const text of ['450원만원', '원', '0.1원', '1.00001만원', '1,23원', '１e２원', '－１원', '３％', '100000001만원']) {
      assert.equal(paste(text, unit), null, text)
    }
  }
  assert.equal(paste('３６００', '만원'), 36_000_000)
  assert.equal(paste('３６００', '원'), 3600)
  assert.equal(paste('3만원', undefined), null)
})
