/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require('node:assert/strict')
const { test } = require('node:test')
const { emptyStockDraft, evaluateStock, restoreStockDraft, stockNumberPatch } = require('../lib/stock')

const holding = { ...emptyStockDraft, principal: '1,000,000', buy: '50,000', current: '55,000' }
const calculate = patch => evaluateStock({ ...holding, ...patch })

test('증권 앱에서 복사한 원·% 단위와 등락 부호를 처리하되 잘못된 단위와 자릿수는 거부한다', () => {
  const price = calculate({
    ...stockNumberPatch('principal', '1,000,000원'),
    ...stockNumberPatch('buy', '50,000 원'),
    ...stockNumberPatch('current', '45,750원'),
  })
  assert.equal(price.result.profit, -85_000)
  for (const text of ['-8.5', '−8.5%', ' -8.5 % ', '− 8.5%']) {
    assert.deepEqual(calculate({ mode: 'rate', ...stockNumberPatch('rate', text) }), price)
  }
  assert.equal(calculate({ mode: 'rate', direction: 'down', ...stockNumberPatch('rate', '+8.5%') }).result.profit, 85_000)
  assert.equal(calculate({ mode: 'rate', direction: 'down', ...stockNumberPatch('rate', '8.5%') }).result.profit, -85_000)
  for (const text of ['8원', '8.5%%', '-101%', '−8.50001%', '8%5', '−-8%', '1,23%']) {
    assert.ok(calculate({ mode: 'rate', ...stockNumberPatch('rate', text) }).errors.rate, text)
  }
  for (const text of ['100%', '1,23원', '5만원', '-100원', '1.123원']) {
    assert.ok(calculate(stockNumberPatch('current', text)).errors.current, text)
  }
})

test('매수가 대비 상승·보합·하락과 하락 후 원금 회복률을 계산한다', () => {
  assert.deepEqual(calculate({}).result, { profit: 100000, valuation: 1100000, returnPct: 10, recoveryPct: null, returnPctText: '+10%', recoveryPctText: null })
  assert.deepEqual(calculate({ current: '50000' }).result, { profit: 0, valuation: 1000000, returnPct: 0, recoveryPct: null, returnPctText: '0%', recoveryPctText: null })
  assert.deepEqual(calculate({ current: '40000' }).result, { profit: -200000, valuation: 800000, returnPct: -20, recoveryPct: 25, returnPctText: '−20%', recoveryPctText: '+25%' })
})

test('가격과 등락률 모드의 평가손익이 같고 선택하지 않은 방식의 입력은 무시한다', () => {
  for (const [current, direction, rate] of [['55000', 'up', '10'], ['40000', 'down', '20'], ['0', 'down', '100'], ['50000', 'down', '0']]) {
    assert.deepEqual(calculate({ current, rate: '잘못된 값' }), calculate({ mode: 'rate', direction, rate, buy: '', current: '잘못된 값' }))
  }
  assert.deepEqual(calculate({ current: '0' }).result, { profit: -1000000, valuation: 0, returnPct: -100, recoveryPct: null, returnPctText: '−100%', recoveryPctText: null })
  assert.equal(calculate({ mode: 'rate', rate: '250' }).result.valuation, 3500000)
})

test('소수 매수가, 퍼센트 및 원 미만 평가액은 반올림 전에 계산한다', () => {
  assert.equal(calculate({ principal: '201', buy: '100.50', current: '110.55' }).result.valuation, 221)
  assert.equal(calculate({ principal: '15', buy: '10', current: '7' }).result.profit, -4)
  assert.equal(calculate({ principal: '1000000', mode: 'rate', rate: '0.0001' }).result.profit, 1)
  assert.equal(calculate({ principal: '1,000,000,000,000', buy: '999999999999.99', current: '1000000000000' }).result.profit, 0)
})

test('주가·등락률·회복률은 반올림 경계 양쪽을 정확하게 표시한다', () => {
  for (const [current, text] of [['100034.99', '+0.03%'], ['100035', '+0.04%'], ['100035.01', '+0.04%'], ['99965', '−0.04%']]) {
    assert.equal(calculate({ buy: '100000', current }).result.returnPctText, text)
  }
  for (const [direction, text] of [['up', '+0.04%'], ['down', '−0.04%']]) {
    assert.equal(calculate({ mode: 'rate', direction, rate: '0.035' }).result.returnPctText, text)
  }
  assert.equal(calculate({ buy: '100035', current: '100000' }).result.recoveryPctText, '+0.04%')
})

test('아주 작거나 큰 수익률도 끝자리까지 같은 반올림 기준을 쓴다', () => {
  for (const [current, text] of [['2000032.99', '+0.0016%'], ['2000033', '+0.0017%'], ['2000199.99', '+0.01%']]) {
    assert.equal(calculate({ buy: '2000000', current }).result.returnPctText, text)
  }
  assert.equal(calculate({ principal: '1', buy: '0.03', current: '1000000000000' }).result.returnPctText, '+3,333,333,333,333,233.33%')
})

test('소액이라도 남은 경우 수익률을 전액 손실로 표시하지 않는다', () => {
  for (const [current, rate, text, valuation] of [
    ['10', '99.99', '−99.99%', 100],
    ['5', '99.995', '−99.995%', 50],
    ['1', '99.999', '−99.999%', 10],
    ['0.1', '99.9999', '−99.9999%', 1],
    ['0', '100', '−100%', 0],
  ]) {
    const price = calculate({ buy: '100000', current }).result
    const percent = calculate({ mode: 'rate', direction: 'down', rate }).result
    assert.deepEqual(price, percent)
    assert.equal(price.returnPctText, text)
    assert.equal(price.valuation, valuation)
    assert.equal(price.recoveryPctText === null, current === '0')
  }
  assert.equal(calculate({ buy: '1000000000000', current: '0.01' }).result.returnPctText, '−99.999999999999%')
})

test('빈칸과 명시한 0을 구분하고 잘못된 금액이나 등락률로는 결과를 표시하지 않는다', () => {
  assert.deepEqual(evaluateStock(emptyStockDraft), { errors: {} })
  assert.deepEqual(calculate({ current: '' }), { errors: {} })
  assert.deepEqual(calculate({ mode: 'rate', rate: '' }), { errors: {} })
  for (const [field, value] of [['principal', '0'], ['principal', '1.1'], ['buy', '0'], ['buy', '10.001'], ['current', '-2'],
    ['current', '1,23'], ['current', '.'], ['current', 'Infinity'], ['principal', '1000000000001']]) {
    const out = calculate({ [field]: value })
    assert.ok(out.errors[field], field + '=' + value)
    assert.equal(out.result, undefined)
  }
  for (const rate of ['100.0001', '10.00001', '1e2', 'NaN']) {
    assert.ok(calculate({ mode: 'rate', direction: 'down', rate }).errors.rate)
  }
  assert.ok(calculate({ principal: '1000000000000', buy: '0.01', current: '1000000000000' }).rangeError)
})

test('저장 상태를 복원할 때 알려진 필드와 허용된 모드만 사용한다', () => {
  assert.deepEqual(restoreStockDraft(holding), holding)
  assert.deepEqual(restoreStockDraft(null), emptyStockDraft)
  const restored = restoreStockDraft({ mode: 'other', direction: 'side', principal: {}, current: 0, name: '가'.repeat(41), extra: 'ignored' })
  assert.deepEqual(restored, { ...emptyStockDraft, name: '가'.repeat(40) })
})
