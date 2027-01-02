/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require('node:assert/strict')
const { test } = require('node:test')
const { calcSalary, SALARY_RULES, salaryYearAt } = require('../lib/salary')

const salary = {
  annualSalary: 36_000_000, dependents: 1, children: 0,
  overtimeHours: 0, nightHours: 0, holidayHours: 0,
  mealAllowance: 0, transportAllowance: 0,
}

test('2027년 보험료 적용은 한국 시각 1월 1일 자정부터다', () => {
  assert.equal(salaryYearAt(Date.parse('2026-12-31T14:59:59.999Z')), 2026)
  assert.equal(salaryYearAt(Date.parse('2026-12-31T15:00:00.000Z')), 2027)
  assert.ok(calcSalary(salary, 2028).error)
})

test('연도를 생략한 계산도 한국 자정부터 새 보험료를 적용한다', t => {
  const midnight = Date.parse('2027-01-01T00:00:00+09:00')
  let now = midnight - 1
  t.mock.method(Date, 'now', () => now)
  assert.deepEqual(calcSalary(salary), calcSalary(salary, 2026))
  now = midnight
  assert.deepEqual(calcSalary(salary), calcSalary(salary, 2027))
  assert.equal(calcSalary(salary).monthlyNet, 2_615_380)
  assert.equal(calcSalary(salary, 2026).monthlyNet, 2_626_700)
})

test('세전 월 300만원에서 2027년 상반기 본인 부담금과 12개월 환산액을 계산한다', () => {
  const result = calcSalary(salary, 2027)
  assert.equal(result.pension, 150_000)
  assert.equal(result.health, 107_850)
  assert.equal(result.care, 14_990)
  assert.equal(result.employment, 30_000)
  assert.equal(calcSalary(salary, 2026).employment, 27_000)
  assert.equal(result.incomeTax, 74_350)
  assert.equal(result.localTax, 7_430)
  assert.equal(result.monthlyNet, 2_615_380)
  assert.equal(result.annualNet, 2_615_380 * 12)
  assert.equal(calcSalary(salary, 2026).monthlyNet, 2_626_700)
  assert.equal(calcSalary({ ...salary, mealAllowance: 250_000 }, 2027).taxExempt, 200_000)
})

test('국민연금과 건강보험 상하한 및 장기요양 정수비를 적용한다', () => {
  const low = calcSalary({ ...salary, annualSalary: 2_400_000 }, 2027)
  assert.deepEqual([low.pension, low.health, low.care], [20_500, 10_080, 1_400])
  const high = calcSalary({ ...salary, annualSalary: 2_400_000_000 }, 2027)
  assert.deepEqual([high.pension, high.health, high.care], [329_500, 4_715_790, 655_480])
  // 공시 반올림치 13.90%를 곱한 값과 실제 정수비의 차이가 드러나는 월급.
  assert.equal(calcSalary({ ...salary, annualSalary: 36_720_000 }, 2027).care, 15_280)
  const zero = calcSalary({ ...salary, annualSalary: 0 }, 2027)
  assert.equal(zero.totalDeduction, 0)
})

test('2027년 자동 적용 시 경고, 보험료 표시, 계산 예시와 최저임금이 같은 반기다', t => {
  const { createElement } = require('react')
  const { renderToStaticMarkup } = require('react-dom/server')
  const store = require('../store')
  const Page = require('../app/salary/page').default
  const monthlyMinimum = SALARY_RULES[2027].minimumWage * 209
  assert.equal(monthlyMinimum, 2_236_300)
  const input = { ...salary, annualSalary: (monthlyMinimum - 1) * 12 }
  t.mock.method(store, 'useSalaryStore', () => input)
  t.mock.method(Date, 'now', () => Date.parse('2027-01-01T00:00:00+09:00'))
  const html = renderToStaticMarkup(createElement(Page))
  assert.match(html, /통상시급 10,699\.995원 — 2027 최저임금 10,700원 미만/)
  assert.match(html, /국민연금 5%/)
  assert.match(html, /고용보험 1%/)
  assert.match(html, /건강보험료의 약 13\.90%/)
  assert.match(html, /2027년 상반기 · 간이세액표 100%/)
  assert.ok(html.includes(calcSalary({ ...salary, mealAllowance: 200_000 }, 2027).monthlyNet.toLocaleString('ko-KR') + '원'))
  input.annualSalary = monthlyMinimum * 12
  assert.doesNotMatch(renderToStaticMarkup(createElement(Page)), /최저임금 10,700원 미만/)
})

test('한국 자정 전후의 홈과 연봉 첫 화면은 연도 메뉴 없이 같은 기간을 사용한다', t => {
  const { createElement } = require('react')
  const { renderToStaticMarkup } = require('react-dom/server')
  const Home = require('../app/page').default
  const Salary = require('../app/salary/page').default
  const store = require('../store')
  t.mock.method(store, 'useSalaryStore', () => salary)
  const boundary = Date.parse('2027-01-01T00:00:00+09:00')
  let now = boundary - 1
  t.mock.method(Date, 'now', () => now)
  for (const [instant, year, amount] of [[boundary - 1, 2026, '2,626,700원'], [boundary, 2027, '2,615,380원']]) {
    now = instant
    const html = renderToStaticMarkup(createElement(Salary))
    assert.doesNotMatch(html, /salary-year|급여 기준 기간|<option value="202[67]"/)
    assert.match(html, /id="salary-dependents"/)
    assert.match(html, /id="salary-children"/)
    assert.ok(html.includes(SALARY_RULES[year].period + ' · 월 실수령액'))
    assert.ok(html.includes(amount))
    assert.ok(html.includes('고용보험 ' + SALARY_RULES[year].employmentBps / 100 + '%'))
    const preview = renderToStaticMarkup(createElement(Home)).match(/<aside\b[^>]*>([\s\S]*?)<\/aside>/)[1]
    assert.ok(preview.includes(year + '년 월 실수령액'))
    if (year === 2027) {
      assert.ok(preview.includes('3,507,047'))
      assert.ok(preview.includes('42,084,564원'))
    }
    assert.ok(preview.includes('국민연금 ' + SALARY_RULES[year].pensionBps / 100 + '%'))
  }
})

test('2027년 고용보험 인상과 비과세 조건별 10원 절사를 검증한다', () => {
  const input = { ...salary, annualSalary: 40_000_000, mealAllowance: 200_000 }
  const old = calcSalary(input, 2026)
  const current = calcSalary(input, 2027)
  assert.deepEqual([old.employment, old.monthlyNet], [28_190, 2_935_813])
  assert.deepEqual([current.employment, current.monthlyNet, current.annualNet], [31_330, 2_923_983, 35_087_796])
  const guide = calcSalary({ ...input, annualSalary: 50_000_000 }, 2027)
  const home = calcSalary({ ...input, annualSalary: 50_000_000, mealAllowance: 0 }, 2027)
  assert.deepEqual([guide.employment, guide.totalDeduction, guide.monthlyNet], [39_660, 610_060, 3_556_607])
  assert.deepEqual([home.employment, home.monthlyNet, home.annualNet], [41_660, 3_507_047, 42_084_564])
  assert.equal(calcSalary({ ...salary, annualSalary: 12_000, mealAllowance: 1_000 }, 2027).employment, 0)
})
