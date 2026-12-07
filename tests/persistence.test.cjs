/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require('node:test')
const assert = require('node:assert/strict')
const values = new Map()
global.localStorage = {
  getItem: key => values.get(key) ?? null,
  setItem: (key, value) => values.set(key, value),
  removeItem: key => values.delete(key),
}
global.window = { localStorage: global.localStorage }
const { useSeveranceStore, useSalaryStore } = require('../store/index.ts')

test('Zustand rehydrates exact user-selected date rather than replacing it with today', async () => {
  values.set('mf-severance', JSON.stringify({ version: 1, state: { startDate: '2020-01-01', endDate: '2026-10-15', avgMonthly3: 3_500_000, annualBonus: 0, regularHourlyWage: 0 } }))
  assert.equal(useSeveranceStore.getState().endDate, '')
  await useSeveranceStore.persist.rehydrate()
  assert.equal(useSeveranceStore.getState().endDate, '2026-10-15')
  useSeveranceStore.getState().set({ endDate: '2026-05-22' })
  await useSeveranceStore.persist.rehydrate()
  assert.equal(useSeveranceStore.getState().endDate, '2026-05-22')
})
test('Zustand migrates version 1 salary and persists validated new holiday fields', async () => {
  values.set('mf-salary', JSON.stringify({ version: 1, state: { annualSalary: 50_000_000, dependents: 2, children: 1, holidayHours: 16 } }))
  await useSalaryStore.persist.rehydrate()
  const state = useSalaryStore.getState()
  assert.equal(state.annualSalary, 50_000_000)
  assert.equal(state.holidayReviewRequired, true)
  assert.equal(state.holidayHours, 0)
  assert.equal(state.holidayOver8Hours, 0)
  assert.equal(JSON.parse(values.get('mf-salary')).version, 2)
})

test('a blocked write keeps new inputs on navigation and resumes saving when space is available', async t => {
  const { useSavingsStore } = require('../store/index.ts')
  values.set('mf-savings', JSON.stringify({ version: 1, state: { amount: 120_000 } }))
  await useSavingsStore.persist.rehydrate()
  const blocked = t.mock.method(global.localStorage, 'setItem', () => { throw new Error('QuotaExceededError') })
  useSavingsStore.getState().set({ amount: 200_000 })
  await useSavingsStore.persist.rehydrate()
  assert.equal(useSavingsStore.getState().amount, 200_000)
  blocked.mock.restore()
  useSavingsStore.getState().set({ amount: 250_000 })
  assert.equal(JSON.parse(values.get('mf-savings')).state.amount, 250_000)
})

test('a restored decimal rate below 0.000001 displays at its true value', () => {
  const React = require('react')
  const { renderToStaticMarkup } = require('react-dom/server')
  const NumericInput = require('../components/ui/NumericInput.tsx').default
  const html = renderToStaticMarkup(React.createElement(NumericInput, { value: 0.0000001, allowDecimal: true, onChange() {} }))
  assert.match(html, /value="0\.0000001"/)
})

test('legacy rent inputs migrate only the former default and reject invalid saved rates', async () => {
  const { useJeonseStore } = require('../store/index.ts')
  const defaultRate = useJeonseStore.getInitialState().conversionRate
  for (const [value, expected] of [[4.75, defaultRate], [0, defaultRate], [4.2, 4.2]]) {
    useJeonseStore.setState(useJeonseStore.getInitialState())
    values.set('mf-jeonse', JSON.stringify({ version: 1, state: { conversionRate: value } }))
    await useJeonseStore.persist.rehydrate()
    assert.equal(useJeonseStore.getState().conversionRate, expected)
  }
})

test('saved contracts retain their rate and the official-rate setting follows the latest cap', async () => {
  const { useJeonseStore } = require('../store/index.ts')
  for (const [version, state, expectedRate, follows] of [
    [2, { conversionRate: 5 }, 5, false],
    [2, { conversionRate: 4.75 }, 4.75, false],
    [3, { conversionRate: 5, followOfficialRate: true }, 5.25, true],
    [3, { conversionRate: 4.2, followOfficialRate: false }, 4.2, false],
  ]) {
    useJeonseStore.setState(useJeonseStore.getInitialState())
    values.set('mf-jeonse', JSON.stringify({ version, state }))
    await useJeonseStore.persist.rehydrate()
    assert.equal(useJeonseStore.getState().conversionRate, expectedRate)
    assert.equal(useJeonseStore.getState().followOfficialRate, follows)
  }
})

test('만원 입력을 복원할 때 1원 자릿수와 소수 입력 키보드를 유지한다', () => {
  const React = require('react')
  const { renderToStaticMarkup } = require('react-dom/server')
  const NumericInput = require('../components/ui/NumericInput.tsx').default
  const html = renderToStaticMarkup(React.createElement(NumericInput, { unit: '만원', value: 98_765_432, onChange() {} }))
  assert.match(html, /value="9,876\.5432"/)
  assert.match(html, /inputMode="decimal"/i)
})

test('DSR 조건은 기기에 저장되고 이전 형식의 대출과 유효하지 않은 선택값도 복원할 수 있다', async () => {
  const { useMortgageStore: store } = require('../store/index.ts')
  values.set('mf-mortgage', JSON.stringify({ version: 1, state: { principal: 70_000_000, dsrCap: 45, dsrStress: 10 } }))
  await store.persist.rehydrate()
  assert.equal(store.getState().principal, 70_000_000)
  assert.equal(store.getState().dsrCap, 40)
  assert.equal(store.getState().dsrStress, store.getInitialState().dsrStress)
  const inputs = { dsrIncome: 76_540_000, dsrExistingDebt: 250_000, dsrCap: 50, dsrStress: 0.75 }
  store.getState().set(inputs)
  const persisted = values.get('mf-mortgage')
  store.setState(store.getInitialState())
  values.set('mf-mortgage', persisted)
  await store.persist.rehydrate()
  for (const [key, value] of Object.entries(inputs)) assert.equal(store.getState()[key], value)
})

test('예금 원금과 적금 월 납입액은 전환과 새로고침 후에도 각 상품에 남는다', async () => {
  const { useSavingsStore: store } = require('../store/index.ts')
  store.setState(store.getInitialState())
  values.set('mf-savings', JSON.stringify({ version: 1, state: { type: 'deposit', amount: 8_000_000 } }))
  await store.persist.rehydrate()
  assert.equal(store.getState().amount, 8_000_000)
  store.getState().set({ type: 'savings' })
  store.getState().set({ amount: 240_000 })
  store.getState().set({ type: 'deposit' })
  assert.equal(store.getState().amount, 8_000_000)
  const persisted = values.get('mf-savings')
  store.setState(store.getInitialState())
  values.set('mf-savings', persisted)
  await store.persist.rehydrate()
  store.getState().set({ type: 'savings' })
  assert.equal(store.getState().amount, 240_000)
})

test('삭제한 마지막 근무일과 명시적으로 선택한 날짜를 구분한다', async () => {
  useSeveranceStore.getState().set({ endDate: '', endDateCleared: true })
  await useSeveranceStore.persist.rehydrate()
  assert.equal(useSeveranceStore.getState().endDate, '')
  assert.equal(useSeveranceStore.getState().endDateCleared, true)
})
