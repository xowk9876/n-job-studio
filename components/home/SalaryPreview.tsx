'use client'

import { useSalaryYear } from '@/hooks/useSalaryYear'
import type { SalaryResult } from '@/lib/salary'
import { HEALTH_BPS, SALARY_RULES, type SalaryYear } from '@/lib/salary-year'

const fmtWon = (n: number) => n.toLocaleString('ko-KR')

export default function SalaryPreview({ previews, initialYear }: { previews: Record<SalaryYear, SalaryResult>, initialYear: SalaryYear }) {
  const year = useSalaryYear(initialYear)
  const heroPreview = previews[year]
  return (
    <aside className="home-hero__col-preview" aria-label="연봉 5,000만원 기준 월 실수령액 미리보기">
      <div className="home-hero__preview-card">
        <p className="home-hero__preview-header">
          {year}년 월 실수령액 · 연봉 5,000만원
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
            <span className="home-hero__preview-chip-label">국민연금 {SALARY_RULES[year].pensionBps / 100}%</span>
            <span className="home-hero__preview-chip-value tabular" style={{ color: '#3ee0a5' }}>
              {fmtWon(heroPreview.pension)}원
            </span>
          </div>
          <div className="home-hero__preview-chip">
            <span className="home-hero__preview-chip-label">건강보험 {HEALTH_BPS / 200}%</span>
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
            <span className="home-hero__preview-chip-value" style={{ color: '#c4cbff' }}>1인 · 비과세 0원</span>
          </div>
        </div>
      </div>
    </aside>
  )
}
