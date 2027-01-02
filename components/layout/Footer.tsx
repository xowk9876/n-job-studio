import Link from 'next/link'
const guideLinks = [
  { href: '/guide/2026-salary-tax-guide', label: '연봉·세금 가이드', shortLabel: '연봉·세금' },
  { href: '/guide/dsr-stress-test-2026', label: '스트레스 DSR', shortLabel: 'DSR' },
  { href: '/guide/severance-calculation-guide', label: '퇴직금 가이드', shortLabel: '퇴직금' },
  { href: '/guide/isa-vs-regular-savings', label: 'ISA 절세', shortLabel: 'ISA' },
  { href: '/guide/jeonse-safety-2026', label: '전세 보증금 확인', shortLabel: '전세 확인' },
  { href: '/guide/lotto-tax-guide', label: '로또 세금·수령', shortLabel: '로또·세금' },
  { href: '/guide/stock-profit-guide', label: '주식 손익 계산기 사용법', shortLabel: '주식 손익' },
] as const

const calc = [
  { href: '/salary', label: '연봉 실수령액', shortLabel: '연봉·세후' },
  { href: '/severance', label: '퇴직금', shortLabel: '퇴직금' },
  { href: '/mortgage', label: '대출 이자', shortLabel: '대출' },
  { href: '/savings', label: '적금·예금', shortLabel: '적금·예금' },
  { href: '/jeonse', label: '전월세 전환', shortLabel: '전월세' },
  { href: '/lotto', label: '로또 번호 생성', shortLabel: '로또' },
  { href: '/stock', label: '주식 손익', shortLabel: '주식' },
] as const

type FooterLink = {
  readonly href: string
  readonly label: string
  readonly shortLabel?: string
}

function FooterColumn({
  title,
  items,
  aria,
  className = '',
}: {
  title: string
  aria: string
  items: readonly FooterLink[]
  className?: string
}) {
  return (
    <nav aria-label={aria} className={`site-footer__nav ${className}`.trim()}>
      <p className="site-footer__nav-title">{title}</p>
      <ul className="site-footer__nav-list">
        {items.map((item) => (
          <li key={item.href}>
            <Link
              prefetch={false}
              href={item.href}
              className="site-footer__nav-link inline-reset"
              title={item.label}
            >
              <span className="site-footer__nav-label-full">{item.label}</span>
              {item.shortLabel ? (
                <span className="site-footer__nav-label-short">{item.shortLabel}</span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export default function Footer() {
  const year = new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Asia/Seoul' }).format(new Date())
  return (
    <footer className="site-footer">
      <div className="site-footer__inner">
        <div className="site-footer__brand">
          <div className="site-footer__logo-row">
            <span
              aria-hidden
              className="inline-flex items-center justify-center w-6 h-6 rounded text-[10.5px] font-bold text-white"
              style={{
                background: 'linear-gradient(135deg, #6bafff 0%, #929cf8 100%)',
                boxShadow: '0 0 10px rgba(107,175,255,0.4)',
              }}
            >
              M
            </span>
            <span className="site-footer__brand-title">머니핏 계산기</span>
          </div>
          <p className="site-footer__notice">
            계산 결과는 참고용입니다. 실제 세액·대출 한도·보증 조건은 적용 기준과 기관 심사에 따라 달라질 수 있습니다.
          </p>
        </div>

        <div className="site-footer__columns">
          <FooterColumn
            title="계산기"
            items={calc}
            aria="계산기 목록"
          />
          <FooterColumn
            title="가이드"
            items={guideLinks}
            aria="재테크 가이드"
          />
          <FooterColumn
            className="site-footer__nav--info"
            title="안내"
            aria="정보 페이지"
            items={[
              { href: '/about', label: '머니핏 소개', shortLabel: '소개' },
              { href: '/contact', label: '오류 제보·문의', shortLabel: '문의' },
              { href: '/privacy-policy', label: '개인정보처리방침', shortLabel: '개인정보' },
              { href: '/terms', label: '이용약관', shortLabel: '약관' },
            ]}
          />
        </div>
      </div>

      <div className="site-footer__bottom">
        <div className="site-footer__bottom-inner">
          <span>© {year} 머니핏 계산기</span>
        </div>
      </div>
    </footer>
  )
}
