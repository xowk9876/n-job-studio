/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require('node:assert/strict')
const { test } = require('node:test')
const { createElement } = require('react')
const { renderToStaticMarkup } = require('react-dom/server')
const { SITE_URL, buildGuideMetadata, guideItems } = require('../lib/seo')

test('서버 시간대와 관계없이 한국 새해부터 푸터 연도가 바뀐다', t => {
  const Footer = require('../components/layout/Footer').default
  const midnight = Date.parse('2027-01-01T00:00:00+09:00')
  t.mock.timers.enable({ apis: ['Date'], now: midnight - 1 })
  assert.match(renderToStaticMarkup(createElement(Footer)), /© 2026 머니핏 계산기/)
  t.mock.timers.tick(1)
  assert.match(renderToStaticMarkup(createElement(Footer)), /© 2027 머니핏 계산기/)
})

test('홈의 급여 미리보기에 연봉 계산기와 같은 실수령액과 공제 내역이 나온다', t => {
  t.mock.method(Date, 'now', () => Date.parse('2026-12-31T23:59:59+09:00'))
  const { default: HomePage } = require('../app/page')
  const { calcSalary } = require('../lib/salary')
  const salary = calcSalary({
    annualSalary: 50_000_000, dependents: 1, children: 0, overtimeHours: 0,
    nightHours: 0, holidayHours: 0, mealAllowance: 0, transportAllowance: 0,
  })
  const home = renderToStaticMarkup(createElement(HomePage))
  const preview = home.match(/<aside\b[^>]*>([\s\S]*?)<\/aside>/)?.[1]
  assert.ok(preview, '첫 HTML에 월급 미리보기가 표시되어야 한다')
  for (const amount of [salary.monthlyNet, salary.monthlyGross, salary.annualNet, salary.totalDeduction, salary.pension, salary.health, salary.incomeTax]) {
    assert.ok(preview.includes(amount.toLocaleString('ko-KR')), String(amount))
  }
})

test('RSS의 계산기·가이드 수정일이 사이트맵과 일치한다', async () => {
  const { GET } = require('../app/rss.xml/route')
  const { default: sitemap } = require('../app/sitemap')
  const response = GET()
  assert.match(response.headers.get('Content-Type'), /application\/rss\+xml/)
  const xml = await response.text()
  const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(match => match[1])
  const expectedUrls = [
    ...guideItems.map(item => SITE_URL + '/guide/' + item.slug),
    ...require('../lib/seo').calculatorFeedItems.map(item => SITE_URL + item.path),
  ]
  assert.deepEqual(items.map(item => item.match(/<link>([^<]+)<\/link>/)[1]).sort(), expectedUrls.sort())
  const dates = []
  for (const item of items) {
    const url = item.match(/<link>([^<]+)<\/link>/)[1]
    const pubDate = item.match(/<pubDate>([^<]+)<\/pubDate>/)[1]
    const page = sitemap().find(entry => entry.url === url)
    assert.ok(page, url)
    assert.equal(Date.parse(pubDate), Date.parse(page.lastModified + 'T00:00:00+09:00'), url)
    dates.push(Date.parse(pubDate))
  }
  assert.equal(Date.parse(xml.match(/<lastBuildDate>([^<]+)<\/lastBuildDate>/)[1]), Math.max(...dates))
  assert.deepEqual(dates, dates.toSorted((a, b) => b - a))
})

test('가이드 변경 없이 계산기만 갱신해도 RSS 채널 갱신일이 바뀐다', async () => {
  const { calculatorUpdatedAt } = require('../lib/seo')
  const { GET } = require('../app/rss.xml/route')
  const previous = calculatorUpdatedAt['/salary']
  try {
    calculatorUpdatedAt['/salary'] = '2027-01-03'
    const xml = await GET().text()
    assert.equal(Date.parse(xml.match(/<lastBuildDate>([^<]+)<\/lastBuildDate>/)[1]), Date.parse('2027-01-03T00:00:00+09:00'))
  } finally {
    calculatorUpdatedAt['/salary'] = previous
  }
})

test('계산기마다 첫 HTML에 해당 계산기와 탐색 경로가 한 번씩 들어간다', () => {
  for (const { calculatorPath } of guideItems) {
    const { default: Layout, metadata } = require(`../app${calculatorPath}/layout`)
    const html = renderToStaticMarkup(createElement(Layout, null))
    const scripts = [...html.matchAll(/<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
    assert.equal(scripts.length, 1, calculatorPath)
    const graph = JSON.parse(scripts[0][1])['@graph']
    const applications = graph.filter((node) => node['@type'] === 'WebApplication')
    const breadcrumbs = graph.filter((node) => node['@type'] === 'BreadcrumbList')
    const url = SITE_URL + calculatorPath

    assert.equal(applications.length, 1, calculatorPath)
    assert.equal(applications[0].url, url)
    assert.equal(applications[0].description, metadata.description)
    const guide = guideItems.find(item => item.calculatorPath === calculatorPath)
    assert.equal(applications[0].subjectOf['@id'], SITE_URL + '/guide/' + guide.slug + '#article')
    assert.equal(breadcrumbs.length, 1)
    assert.equal(breadcrumbs[0].itemListElement.at(-1).item, url)
    assert.equal(metadata.alternates.canonical, url)
    assert.equal(metadata.other?.description, undefined)
  }
})

test('전용 가이드 공유 이미지를 사용하고 RSS 본문에 소개글 외의 실제 계산 예시를 담는다', () => {
  const { metadata } = require('../app/guide/page')
  for (const card of [metadata.openGraph, metadata.twitter]) {
    assert.equal(card.images[0].url, SITE_URL + '/guide/opengraph-image')
  }
  const { guideRssBodies, calculatorRssBodies, calculatorFeedItems } = require('../lib/seo')
  for (const guide of guideItems) {
    assert.ok(guideRssBodies[guide.slug] && guideRssBodies[guide.slug] !== guide.description, guide.slug)
  }
  for (const calc of calculatorFeedItems) assert.ok(calculatorRssBodies[calc.path], calc.path)
  assert.match(guideRssBodies['stock-profit-guide'], /20%.*25%/)
})

test('가이드의 검색 설명과 대표 주소가 공유 정보와 일치한다', () => {
  for (const guide of guideItems) {
    const metadata = buildGuideMetadata(guide)
    assert.equal(metadata.description, guide.description)
    assert.equal(metadata.other?.description, undefined)
    assert.equal(metadata.openGraph.description, metadata.description)
    assert.equal(metadata.twitter.description, metadata.description)
    assert.equal(metadata.alternates.canonical, SITE_URL + '/guide/' + guide.slug)
  }
})

test('주담대 첫 화면은 입력 조건의 실제 첫 달 원금·이자와 마지막 달 납입액을 보여준다', () => {
  const { default: Page } = require('../app/mortgage/page')
  const { calcMortgage } = require('../lib/mortgage')
  const { useMortgageStore } = require('../store')
  const { schedule } = calcMortgage(useMortgageStore.getInitialState())
  const format = n => n.toLocaleString('ko-KR') + '원'
  const html = renderToStaticMarkup(createElement(Page))
  assert.match(html, /주택담보대출 원리금 계산기<\/h1>/)
  assert.ok(html.includes('<dd>' + format(schedule[0].principal) + ' + ' + format(schedule[0].interest) + '</dd>'))
  assert.ok(html.includes('<dt>마지막 달 납입액</dt><dd>' + format(schedule.at(-1).payment) + '</dd>'))
})

test('주담대 비교표는 첫 HTML에 같은 조건의 세 상환 방식을 보여준다', () => {
  const { MortgageExamples } = require('../components/ui/CalculatorExamples')
  const html = renderToStaticMarkup(createElement(MortgageExamples))
  assert.match(html, /대출금 3억원 · 연 4% 고정 가정 · 360개월/)
  const rows = [...html.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].slice(1).map(match => match[1].replace(/<[^>]*>/g, ' ').trim())
  assert.equal(rows.length, 3)
  assert.match(html, /단위: 원/)
  assert.match(rows[0], /원리금균등\s+1,432,246\s+215,608,527/)
  assert.match(rows[1], /원금균등\s+1,833,333\s+180,500,000/)
  assert.match(rows[2], /만기일시\s+1,000,000\s+360,000,000/)
  assert.match(html, /마지막 달에는 원금 3억원도 함께 갚습니다/)
})

test('전월세 예시는 남기는 보증금과 전환하는 차액을 구분한다', () => {
  const { JeonseExamples } = require('../components/ui/CalculatorExamples')
  const html = renderToStaticMarkup(createElement(JeonseExamples))
  assert.match(html, /보증금 5,000만원·월세 90만원/)
  assert.match(html, /전세 환산액 255,714,286원/)
  assert.match(html, /줄어드는 보증금의 차액/)
  assert.match(html, /43,750원/)
  assert.match(html, /131,250원/)
  assert.match(html, /218,750원/)
  assert.match(html, /협의용 참고값/)
})

test('변경한 계산기와 사용법의 날짜를 사이트맵과 구조화 데이터에 반영한다', () => {
  const { default: sitemap } = require('../app/sitemap')
  const { buildWebApplicationJsonLd, CONTENT_UPDATED_AT, dsrGuide, SALARY_GUIDE_UPDATED_AT } = require('../lib/seo')
  for (const path of ['/jeonse', '/salary', '/savings', '/severance', '/mortgage', '/lotto', '/stock']) {
    const unchanged = { '/jeonse': '2026-12-17', '/savings': '2026-12-17', '/severance': '2026-12-31', '/stock': '2026-12-31' }
    const updated = unchanged[path] ?? '2027-01-02'
    assert.equal(sitemap().find(item => item.url === SITE_URL + path).lastModified, updated)
    assert.equal(buildWebApplicationJsonLd({ path, name: path, description: path }).dateModified, updated)
  }
  for (const path of ['/', '/guide']) {
    assert.equal(sitemap().find(item => item.url === SITE_URL + path).lastModified, '2027-01-02')
  }
  assert.equal(sitemap().find(item => item.url === SITE_URL + '/guide/stock-profit-guide').lastModified, '2027-01-02')
  for (const path of ['/guide/severance-calculation-guide', '/privacy-policy']) {
    assert.equal(sitemap().find(item => item.url === SITE_URL + path).lastModified, '2026-12-06')
  }
  assert.equal(sitemap().find(item => item.url === SITE_URL + '/guide/lotto-tax-guide').lastModified, '2026-11-24')
  assert.equal(sitemap().find(item => item.url === SITE_URL + '/guide/dsr-stress-test-2026').lastModified, dsrGuide.updatedAt)
  assert.equal(sitemap().find(item => item.url === SITE_URL + '/guide/2026-salary-tax-guide').lastModified, SALARY_GUIDE_UPDATED_AT)
  assert.equal(sitemap().find(item => item.url === SITE_URL + '/contact').lastModified, CONTENT_UPDATED_AT)
})

test('FAQ는 검색용으로 본문을 복제하지 않고 읽을 수 있는 문답을 남긴다', () => {
  const { FAQSection } = require('../components/ui/PageContent')
  const html = renderToStaticMarkup(createElement(FAQSection, {
    items: [{ q: '가산금리를 더 내나요?', a: '한도 심사에만 적용합니다.' }],
  }))
  assert.match(html, /<summary[^>]*>.*가산금리를 더 내나요/)
  assert.equal(html.split('한도 심사에만 적용합니다.').length, 2)
  assert.doesNotMatch(html, /FAQPage|application\/ld\+json/)
})

test('DSR 가이드와 RSS에 공시된 2027년 상반기 금리를 반영한다', () => {
  const { default: Guide, metadata } = require('../app/guide/dsr-stress-test-2026/page')
  const { dsrGuide, guideRssBodies } = require('../lib/seo')
  const html = renderToStaticMarkup(createElement(Guide))
  assert.equal(metadata.description, dsrGuide.description)
  assert.ok(html.includes('2026년 12월 31일'))
  assert.ok(html.includes('2027년 1월 1일부터 6월 30일까지'))
  assert.match(html, /수도권·규제지역 주담대<\/td><td>3\.0%p/)
  assert.match(html, /지방 비규제지역 주담대<\/td><td>0\.75%p/)
  assert.doesNotMatch(html, /유지할 계획|0.75%p는 2026년 하반기 기준/)
  assert.ok(html.includes('newsId=156793168'))
  assert.ok(html.includes('https://portal.kfb.or.kr/compare/stress_loan.php'))
  assert.match(guideRssBodies[dsrGuide.slug], /2027년 상반기.*3\.0%p.*0\.75%p/)
})

test('연봉 검색 제목과 RSS가 2027년 기준을 안내하고 기존 가이드 주소를 유지한다', () => {
  const { salaryGuide } = require('../lib/seo')
  const { guideRssBodies, calculatorRssBodies } = require('../lib/seo-platform')
  const { metadata } = require('../app/salary/layout')
  assert.equal(salaryGuide.slug, '2026-salary-tax-guide')
  for (const copy of [salaryGuide.title, salaryGuide.description, metadata.title, metadata.description,
    guideRssBodies[salaryGuide.slug], calculatorRssBodies['/salary']]) {
    assert.match(copy, /2027년/)
    assert.doesNotMatch(copy, /2026/)
  }
})

test('연봉표의 6개 구간은 같은 조건의 기간별 계산 결과를 보여준다', () => {
  const { default: Guide } = require('../app/guide/2026-salary-tax-guide/page')
  const { calcSalary } = require('../lib/salary')
  const html = renderToStaticMarkup(createElement(Guide))
  const table = html.split('<tbody>')[1].split('</tbody>')[0]
  const rows = table.match(/<tr>.*?<\/tr>/g)
  assert.equal(rows.length, 6)
  for (const [index, annual] of [3000, 4000, 5000, 6000, 8000, 10000].entries()) {
    const inputs = {
      annualSalary: annual * 10_000, dependents: 1, children: 0, mealAllowance: 200_000,
      transportAllowance: 0, overtimeHours: 0, nightHours: 0, holidayHours: 0,
    }
    const amounts = [2027, 2026].map(year => calcSalary(inputs, year).monthlyNet.toLocaleString('ko-KR') + '원')
    assert.deepEqual(Array.from(rows[index].matchAll(/<td>(.*?)<\/td>/g), m => m[1]), amounts)
  }
  assert.match(html, /2027년 상반기<\/th><th scope="col">직전 반기/)
  assert.doesNotMatch(html, /2026년 하반기/)
  assert.match(html, /2026년 2월 27일/)
  assert.match(html, /고용보험 실업급여 근로자 부담률은 0.9%에서 1%/)
  for (const amount of ['3,556,607원', '39,660원', '610,060원', '14,970원']) assert.ok(html.includes(amount), amount)
})

test('예적금·로또에서 주식 손익으로 이동하고 매입금액과 손실 예시를 확인할 수 있다', () => {
  const { calculatorRelatedLinks } = require('../lib/seo')
  for (const path of ['/savings', '/lotto']) {
    assert.equal(calculatorRelatedLinks[path].filter(link => link.href === '/stock').length, 1)
  }
  const { default: Guide } = require('../app/guide/stock-profit-guide/page')
  const html = renderToStaticMarkup(createElement(Guide))
  assert.match(html, /−8.5%.*85,000원.*915,000원/)
  assert.match(html, /110만원에서 10만원을 뺀 100만원/)
})
