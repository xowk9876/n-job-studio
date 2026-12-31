/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require('node:test')
const assert = require('node:assert/strict')
const React = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const store = require('../store')
const hydration = require('../hooks/usePersistRehydrate')
const SeverancePage = require('../app/severance/page').default

test('주식은 전각 숫자와 부호를 붙여 넣어도 방향과 원 단위를 정확히 구분한다', () => {
  const { evaluateStock, emptyStockDraft, stockNumberPatch } = require('../lib/stock')
  const draft = { ...emptyStockDraft, ...stockNumberPatch('principal', '１，０００，０００원') }
  const byRate = rate => evaluateStock({ ...draft, mode: 'rate', ...stockNumberPatch('rate', rate) })
  const byPrice = evaluateStock({ ...draft, ...stockNumberPatch('buy', '５０，０００원'), ...stockNumberPatch('current', '４５，７５０원') })
  assert.equal(stockNumberPatch('principal', '１００만 원').principal, '1000000')
  assert.equal(byRate('－８．５％').result?.profit, -85_000)
  assert.deepEqual(byRate('－８．５％'), byPrice)
  assert.equal(byRate('＋８．５％').result?.profit, 85_000)
  for (const rate of ['－１０１％', '１，２３％', '８．５원', '⑧％']) assert.ok(byRate(rate).errors.rate)
})

test('과거 당첨 조합 제외용 통계와 최근 당첨번호가 어긋나면 거부한다', () => {
  const { SNAPSHOT_DRAWS } = require('../lib/lotto/history')
  const { buildLottoStats } = require('../lib/lotto/stats')
  const { isLottoStats } = require('../lib/lotto/stats-client')
  const stats = buildLottoStats(SNAPSHOT_DRAWS)
  assert.equal(isLottoStats(stats), true)
  const [latest] = stats.recentDraws
  assert.equal(isLottoStats({ ...stats, recentDraws: [latest, latest] }), false)
  const pastCombinationRanks = [...stats.pastCombinationRanks]
  pastCombinationRanks[latest.round - 1] = pastCombinationRanks[latest.round - 2]
  assert.equal(isLottoStats({ ...stats, pastCombinationRanks }), false)
})

test('퇴직금 기본 날짜는 자정에 바뀌고 직접 선택하거나 지운 날짜는 유지된다', t => {
  const input = { ...store.useSeveranceStore.getState(), startDate: '2026-01-02', avgMonthly3: 3_000_000 }
  t.mock.method(store, 'useSeveranceStore', () => input)
  t.mock.method(hydration, 'usePersistRehydrate', () => true)
  let subscribe
  t.mock.method(React, 'useSyncExternalStore', (listen, read) => {
    subscribe = listen
    return read()
  })
  const render = () => renderToStaticMarkup(React.createElement(SeverancePage))
  const now = new Date(2026, 11, 31, 23, 59, 59, 900)
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now })
  assert.match(render(), /재직 364일/)
  const doc = new EventTarget()
  global.document = doc
  t.after(() => { delete global.document })
  const notify = t.mock.fn()
  const stop = subscribe(notify)
  t.mock.timers.tick(99)
  assert.equal(notify.mock.callCount(), 0)
  t.mock.timers.tick(1)
  assert.equal(notify.mock.callCount(), 1)
  assert.match(render(), /2,934,783원/)
  stop()
  doc.dispatchEvent(new Event('visibilitychange'))
  t.mock.timers.tick(86_400_000)
  assert.equal(notify.mock.callCount(), 1)
  input.endDate = '2026-12-31'
  assert.match(render(), /재직 364일/)
  input.endDate = ''
  input.endDateCleared = true
  assert.match(render(), /입사일·마지막 근무일과 급여 입력 범위/)
})
