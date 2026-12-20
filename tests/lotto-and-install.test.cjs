/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { createElement } = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const { mergeCompleteHistory } = require('../lib/lotto/merge-history.ts')
const { buildLottoStats } = require('../lib/lotto/stats.ts')
const { installFromPrompt } = require('../lib/pwa-install.ts')
const draw = round => ({ round, drawDate: '2026-10-24', numbers: [1, 8, 17, 25, 33, 42], bonusNumber: 10, firstWinnerCount: 10, firstPrizeAmount: 2_000_000_000, totalSalesAmount: 100_000_000_000, origin: 'live' })

test('partial latest history cannot masquerade as complete live statistics', () => {
  const snapshot = [draw(1), draw(2)]
  const result = mergeCompleteHistory(snapshot, [draw(5), draw(4)], draw(5))
  assert.equal(result.origin, 'snapshot')
  assert.equal(result.updateIncomplete, true)
  assert.equal(result.latestKnownRound, 5)
  const stats = buildLottoStats(result.draws, { origin: result.origin })
  assert.equal(stats.dataThrough, 2)
  assert.equal(stats.totalDraws, 2)
})
test('complete history deduplicates rounds and labels verified data live', () => {
  const result = mergeCompleteHistory([draw(1), draw(2)], [draw(4), draw(3), draw(3), draw(4)], draw(4))
  assert.equal(result.origin, 'live')
  assert.equal(result.updateIncomplete, false)
  assert.deepEqual(result.draws.map(row => row.round), [1, 2, 3, 4])
})
test('statistics use the official draw when it corrects the last archived row', () => {
  const archive = [draw(1), { ...draw(2), origin: 'snapshot' }]
  const official = { ...draw(2), numbers: [2, 9, 18, 26, 34, 43] }
  const merged = mergeCompleteHistory(archive, [], official)
  const stats = buildLottoStats(merged.draws, { origin: merged.origin })
  assert.deepEqual(stats.recentDraws[0].numbers, official.numbers)
  assert.equal(stats.totalDraws, 2)
  assert.equal(stats.numbers[1].count, 1)
  assert.deepEqual(archive[1].numbers, draw(2).numbers)
})
test('latest endpoint outage keeps complete snapshot', () => {
  const result = mergeCompleteHistory([draw(1), draw(2)], [], null)
  assert.equal(result.origin, 'snapshot')
  assert.equal(result.draws.length, 2)
})
test('stats route falls back on a missing intermediate API response', async t => {
  const { SNAPSHOT_LATEST_ROUND } = require('../lib/lotto/history.ts')
  const latest = SNAPSHOT_LATEST_ROUND + 3
  const date = new Date(Date.UTC(2002, 11, 7) + (latest - 1) * 604800000)
  const ltRflYmd = date.toISOString().slice(0, 10).replaceAll('-', '')
  t.mock.method(Date, 'now', () => date.getTime() + 13 * 3600000)
  let calls = 0
  t.mock.method(global, 'fetch', async () => {
    if (++calls > 1) throw new Error('simulated upstream outage')
    return Response.json({ data: { list: [{ ltEpsd: latest, ltRflYmd, tm1WnNo: 1, tm2WnNo: 8, tm3WnNo: 17, tm4WnNo: 25, tm5WnNo: 33, tm6WnNo: 42, bnsWnNo: 10,
      rnk1WnNope: 10, rnk1WnAmt: 2_000_000_000, wholEpsdSumNtslAmt: 100_000_000_000 }] } })
  })
  const { GET } = require('../app/api/lotto/stats/route.ts')
  const response = await GET(new Request('https://moneyfit.example/api/lotto/stats'))
  const body = await response.json()
  assert.equal(body.origin, 'snapshot')
  assert.equal(body.dataThrough, SNAPSHOT_LATEST_ROUND)
  assert.equal(body.latestKnownRound, latest)
  assert.equal(body.updateIncomplete, true)
})
test('external API distinguishes actual zeros from unavailable prizes and rejects malformed draw fields', async t => {
  const { fetchLatestRound } = require('../lib/lotto/dhlottery.ts')
  const draw = { ltEpsd: 1250, ltRflYmd: '20261114', tm1WnNo: 1, tm2WnNo: 8, tm3WnNo: 17, tm4WnNo: 25, tm5WnNo: 33, tm6WnNo: 42, bnsWnNo: 10,
    rnk1WnNope: '0', rnk1WnAmt: 0, wholEpsdSumNtslAmt: '100000000000' }
  let item = draw
  t.mock.method(global, 'fetch', async () => Response.json({ data: { list: [item] } }))
  const valid = await fetchLatestRound()
  assert.equal(valid.firstWinnerCount, 0)
  assert.equal(valid.firstPrizeAmount, 0)
  assert.equal(valid.totalSalesAmount, 100_000_000_000)
  for (const invalid of [
    { rnk1WnNope: 1 }, { rnk1WnAmt: 1 },
    { ltRflYmd: '20260230' }, { ltEpsd: true }, { tm1WnNo: true }, { bnsWnNo: [10] },
    { rnk1WnNope: undefined }, { rnk1WnNope: false }, { rnk1WnAmt: null }, { rnk1WnAmt: '' },
    { rnk1WnAmt: 'Infinity' }, { wholEpsdSumNtslAmt: ' ' }, { wholEpsdSumNtslAmt: -1 },
  ]) {
    item = { ...draw, ...invalid }
    assert.equal(await fetchLatestRound(), null)
  }
})

test('historical payouts use the official per-game field in live and archived results', async t => {
  const { fetchRound } = require('../lib/lotto/dhlottery.ts')
  const { toRow } = await import('../scripts/fetch-lotto-history.mjs')
  // 제19회 원자료는 1게임당 금액이 발표되어 있지만 합계 필드는 0이다.
  const source = { ltEpsd: 19, ltRflYmd: '20030412', tm1WnNo: 6, tm2WnNo: 30, tm3WnNo: 38,
    tm4WnNo: 39, tm5WnNo: 40, tm6WnNo: 43, bnsWnNo: 26, rnk1WnNope: 1,
    rnk1WnAmt: 40_722_959_400, rnk1SumWnAmt: 0, wholEpsdSumNtslAmt: 105_957_818_000 }
  t.mock.method(global, 'fetch', async () => Response.json({ data: { list: [source] } }))
  assert.equal((await fetchRound(19)).firstPrizeAmount, 40_722_959_400)
  assert.equal(toRow(source)[10], 40_722_959_400)
})

for (const outcome of ['accepted', 'dismissed']) {
  test(`install prompt handles ${outcome} without a false completion state`, async () => {
    let count = 0
    assert.equal(await installFromPrompt({ prompt: async () => { count++ }, userChoice: Promise.resolve({ outcome }) }), outcome)
    assert.equal(count, 1)
  })
}
test('install prompt rejection has a recoverable fallback', async () => {
  assert.equal(await installFromPrompt({ prompt: async () => { throw new Error('not available') }, userChoice: Promise.resolve({ outcome: 'dismissed' }) }), 'failed')
})
test('home keeps all three install actions in the install section and omits its hero shortcut', () => {
  const HomePage = require('../app/page.tsx').default
  const html = renderToStaticMarkup(createElement(HomePage))
  const section = html.match(/<section\b[^>]*\bid="install-app"[^>]*>([\s\S]*?)<\/section>/)?.[1]
  assert.ok(section)
  for (const label of ['Android 홈 화면에 추가', 'iPhone 홈 화면 추가 안내', 'PC에 앱 설치']) assert.ok(section.includes(label))
  assert.doesNotMatch(html, /href="#install-app"|앱 설치 · 홈 화면에 추가/)
})

test('lotto prize table keeps each rank paired with its match and payout', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ data: { list: [] } }))
  const LottoPage = require('../app/lotto/page.tsx').default
  const html = renderToStaticMarkup(await LottoPage())
  const table = html.match(/<caption\b[^>]*>등수별 당첨 기준과 당첨금<\/caption>([\s\S]*?)<\/table>/)?.[1]
  assert.ok(table)
  const rows = [...table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)].map(([, row]) =>
    [...row.matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/g)].map(([, cell]) => cell.replace(/<[^>]+>/g, ''))
  )
  assert.deepEqual(rows, [
    ['등수', '당첨 기준', '당첨금'],
    ['1등', '6개 일치', '회차별 변동'],
    ['2등', '5개 + 보너스'],
    ['3등', '5개 일치'],
    ['4등', '4개 일치', '50,000원'],
    ['5등', '3개 일치', '5,000원'],
  ])
  assert.equal((table.match(/<th scope="col"/g) ?? []).length, 3)
  const rankIds = [...table.matchAll(/<th scope="row" id="([^"]+)"/g)].map(match => match[1])
  assert.equal(rankIds.length, 5)
  const shared = table.match(/(<td\b[^>]*>)회차별 변동<\/td>/)?.[1]
  assert.ok(shared)
  assert.match(shared, /rowspan="3"/i)
  assert.match(table, /<th scope="col" id="prize-payout">당첨금<\/th>/)
  assert.equal(shared.match(/headers="([^"]+)"/)?.[1], ['prize-payout', ...rankIds.slice(0, 3)].join(' '))
})

test('round lookup accepts a pasted draw label without turning invalid input into a different draw', () => {
  const { parseRoundInput } = require('../lib/lotto/schedule.ts')
  for (const text of ['1252', '1252회', '1,252', ' 제 1,252회 ']) {
    assert.equal(parseRoundInput(text), 1252, text)
  }
  assert.equal(parseRoundInput('1'), 1)
  assert.equal(parseRoundInput('99,999'), 99_999)
  for (const text of ['', '0', '-1', '12.5', '12 5', '12,5', '1e3', '100000', '제1252회 5']) {
    assert.equal(parseRoundInput(text), null, text)
  }
})
