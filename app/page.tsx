import type { Metadata } from 'next'
import Link from 'next/link'
import { Wallet, Briefcase, Landmark, PiggyBank, TrendingUp, KeyRound, Ticket, ArrowRight, Shield, Scale, Lock } from 'lucide-react'
import HomeGuideHub from '@/components/home/HomeGuideHub'
import HomeAppShortcut from '@/components/home/HomeAppShortcut'
import { DEFAULT_OG_IMAGE, HOME_UPDATED_AT, SITE_NAME, SITE_URL, guideTagColors, jsonLd } from '@/lib/seo'
import { buildGoogleAlternates } from '@/lib/seo-platform'
import { calcSalary } from '@/lib/salary'

// 히어로 우측 미리보기 — 연봉 5,000만원·본인 1인·수당 0 기준 실제 calcSalary 결과(SSR 산출, Zero Hallucination)
const HERO_PREVIEW_ANNUAL = 50_000_000
const heroPreview = calcSalary({
  annualSalary: HERO_PREVIEW_ANNUAL,
  dependents: 1,
  children: 0,
  overtimeHours: 0,
  nightHours: 0,
  holidayHours: 0,
  mealAllowance: 0,
  transportAllowance: 0,
})
const fmtWon = (n: number) => n.toLocaleString('ko-KR')

const homeTitle = '머니핏 계산기 | 연봉 실수령액·퇴직금·대출 이자'
const homeDescription = '연봉 실수령액과 퇴직금, 대출 이자, 예적금 만기액, 전월세 전환액, 주식 손익을 가입 없이 계산하세요. 로또 당첨번호 조회와 번호 생성도 가능해요.'
const homeUrl = `${SITE_URL}/`

export const metadata: Metadata = {
  title: { absolute: homeTitle },
  description: homeDescription,
  alternates: buildGoogleAlternates(homeUrl),
  openGraph: {
    type: 'website', locale: 'ko_KR', url: homeUrl, siteName: SITE_NAME,
    title: homeTitle, description: homeDescription,
    images: [{ url: DEFAULT_OG_IMAGE, width: 1200, height: 630, alt: SITE_NAME }],
  },
  twitter: {
    card: 'summary_large_image', title: homeTitle, description: homeDescription,
    images: [{ url: DEFAULT_OG_IMAGE, alt: SITE_NAME }],
  },
}

const calculators = [
  {
    href: '/salary',
    label: '연봉 실수령액 계산기',
    desc: '야간·연장수당을 더한 세후 월급',
    color: '#6bafff',
    Icon: Wallet,
  },
  {
    href: '/severance',
    label: '퇴직금 계산기',
    desc: '근속기간과 임금으로 예상 세전 퇴직금 확인',
    color: '#b8a4fa',
    Icon: Briefcase,
  },
  {
    href: '/mortgage',
    label: '대출 이자 계산기',
    desc: '월 상환액·총이자와 DSR 한도',
    color: '#5eead4',
    Icon: Landmark,
  },
  {
    href: '/savings',
    label: '예금·적금 이자 계산기',
    desc: '단리·월복리와 세후 만기 수령액 비교',
    color: '#3ee0a5',
    Icon: PiggyBank,
  },
  {
    href: '/jeonse',
    label: '전월세 전환 계산기',
    desc: '보증금을 바꿨을 때의 월세 차이 확인',
    color: '#fcc73e',
    Icon: KeyRound,
  },
  {
    href: '/lotto',
    label: '로또 번호 생성기',
    desc: '6/45 번호 생성과 회차별 당첨번호 조회',
    color: '#f590c0',
    Icon: Ticket,
  },
  {
    href: '/stock',
    label: '주식 손익 계산기',
    desc: '평가손익과 원금 회복에 필요한 상승률',
    color: guideTagColors.투자,
    Icon: TrendingUp,
  },
]

const homeStructuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite', '@id': `${homeUrl}#website`, url: homeUrl, name: SITE_NAME,
      alternateName: ['머니핏', 'Moneyfit', 'Moneyfit Calculator', new URL(homeUrl).hostname],
      inLanguage: 'ko-KR', description: homeDescription,
      publisher: { '@id': `${homeUrl}#organization` },
    },
    {
      '@type': 'CollectionPage', '@id': `${homeUrl}#home`, url: homeUrl, name: homeTitle,
      description: homeDescription, dateModified: HOME_UPDATED_AT, inLanguage: 'ko-KR',
      isPartOf: { '@id': `${homeUrl}#website` },
      mainEntity: {
        '@type': 'ItemList', name: '머니핏 계산기 목록', numberOfItems: calculators.length,
        itemListElement: calculators.map((calc, index) => ({
          '@type': 'ListItem', position: index + 1, name: calc.label, url: SITE_URL + calc.href,
        })),
      },
    },
  ],
}

const trustItems = [
  {
    Icon: Shield,
    title: '계산 근거 안내',
    desc: '2026년 4대보험 요율·간이세액표·근로기준법을 반영합니다.',
    accent: '#6bafff',
  },
  {
    Icon: Scale,
    title: '조건별 금액 비교',
    desc: '상환 방식이나 저축 기간에 따른 이자 차이를 확인하세요.',
    accent: '#929cf8',
  },
  {
    Icon: Lock,
    title: '브라우저 안에서 계산',
    desc: '금융 입력값은 이 브라우저에서 계산·저장됩니다.',
    accent: '#3ee0a5',
  },
]

export default function HomePage() {
  return (
    <div className="home-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(homeStructuredData) }} />
      {/* HERO */}
      <section className="home-hero mf-rise" aria-label="소개">
        <div className="home-hero__bg" aria-hidden>
          <div className="home-hero__grid" />
          <div className="home-hero__spotlight" />
          <div className="home-hero__orb home-hero__orb--blue" />
          <div className="home-hero__orb home-hero__orb--violet" />
          <div className="home-hero__orb home-hero__orb--mint" />
        </div>

        <div className="home-hero__panel home-hero__panel--split">
          <div className="home-hero__col-text">
            <h1 className="home-hero__title font-display">
              <span className="home-hero__title-line">월급부터 대출까지,</span>{' '}
              <span className="home-hero__title-line home-hero__title-line--accent">
                머니핏 계산기
              </span>
            </h1>

            <p className="home-hero__lead">
              <span className="home-hero__lead-part">세후 월급과 대출 상환액을</span>{' '}
              <span className="home-hero__lead-part">가입 없이 계산하세요.</span>
            </p>

            <div className="home-hero__cta">
              <Link href="/salary" className="inline-reset btn-hero-primary">
                <span>연봉 실수령액 계산하기</span>
                <ArrowRight size={18} />
              </Link>
            </div>
          </div>

          <aside className="home-hero__col-preview" aria-label="연봉 5,000만원 기준 월 실수령액 미리보기">
            <div className="home-hero__preview-card">
              <p className="home-hero__preview-header">
                월 실수령액 예시 · 연봉 5,000만원
              </p>
              <p className="home-hero__preview-amount tabular">
                {fmtWon(heroPreview.monthlyNet)}
                <span className="home-hero__preview-unit">원</span>
              </p>

              <div className="home-hero__preview-stats">
                <div className="home-hero__preview-stat">
                  <span className="home-hero__preview-stat-label">세전 월급</span>
                  <span className="home-hero__preview-stat-value tabular">{fmtWon(heroPreview.monthlyGross)}원</span>
                </div>
                <div className="home-hero__preview-stat">
                  <span className="home-hero__preview-stat-label">연 실수령</span>
                  <span className="home-hero__preview-stat-value tabular">{fmtWon(heroPreview.annualNet)}원</span>
                </div>
                <div className="home-hero__preview-stat">
                  <span className="home-hero__preview-stat-label">총 공제</span>
                  <span className="home-hero__preview-stat-value home-hero__preview-stat-value--negative tabular">
                    −{fmtWon(heroPreview.totalDeduction)}원
                  </span>
                </div>
              </div>

              <div className="home-hero__preview-chips">
                <div className="home-hero__preview-chip">
                  <span className="home-hero__preview-chip-label">국민연금 4.75%</span>
                  <span className="home-hero__preview-chip-value tabular" style={{ color: '#3ee0a5' }}>
                    {fmtWon(heroPreview.pension)}원
                  </span>
                </div>
                <div className="home-hero__preview-chip">
                  <span className="home-hero__preview-chip-label">건강보험 3.595%</span>
                  <span className="home-hero__preview-chip-value tabular" style={{ color: '#6bafff' }}>
                    {fmtWon(heroPreview.health)}원
                  </span>
                </div>
                <div className="home-hero__preview-chip">
                  <span className="home-hero__preview-chip-label">근로소득세</span>
                  <span className="home-hero__preview-chip-value tabular" style={{ color: '#fcc73e' }}>
                    {fmtWon(heroPreview.incomeTax)}원
                  </span>
                </div>
                <div className="home-hero__preview-chip">
                  <span className="home-hero__preview-chip-label">예시 조건</span>
                  <span className="home-hero__preview-chip-value" style={{ color: '#c4cbff' }}>본인 1인 · 수당 없음</span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </section>

      {/* CALCULATORS */}
      <section id="calculators" className="home-section" aria-label="계산기 목록">
        <header className="section-header">
          <h2 className="section-title">지금 필요한 계산기</h2>
        </header>

        <div className="home-calc-grid">
          {calculators.map((c, i) => (
            <Link
              key={c.href}
              prefetch={false}
              href={c.href}
              className={`home-calc-card card card-hover group mf-rise mf-rise-d${Math.min(4, Math.floor(i / 2) + 1)}${c.href === '/lotto' ? ' sm:col-start-1' : ''}`}
              style={{
                borderTop: `2px solid ${c.color}`,
                boxShadow: `0 0 0 1px ${c.color}40`,
              }}
            >
              <div
                aria-hidden
                className="home-calc-card__glow"
                style={{ background: `radial-gradient(circle, ${c.color}55 0%, transparent 70%)` }}
              />
              <div className="home-calc-card__top">
                <div
                  className="home-calc-card__icon"
                  style={{
                    color: c.color,
                    background: `linear-gradient(135deg, ${c.color}22 0%, ${c.color}08 100%)`,
                    border: `1px solid ${c.color}30`,
                  }}
                >
                  <c.Icon size={20} strokeWidth={1.7} />
                </div>
                <ArrowRight size={16} aria-hidden />
              </div>
              <h3 className="home-calc-card__label">{c.label}</h3>
              <p className="home-calc-card__desc">{c.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      <HomeAppShortcut />

      {/* TRUST */}
      <section className="home-section" aria-label="서비스 신뢰">
        <header className="section-header">
          <h2 className="section-title">계산 전에 확인하세요</h2>
        </header>
        <div className="home-trust-grid">
          {trustItems.map((item) => (
            <div key={item.title} className="home-trust-card">
              <div className="home-trust-card__icon" style={{ color: item.accent }}>
                <item.Icon size={20} strokeWidth={1.7} />
              </div>
              <h3 className="home-trust-card__title">{item.title}</h3>
              <p className="home-trust-card__desc">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <HomeGuideHub />
    </div>
  )
}
