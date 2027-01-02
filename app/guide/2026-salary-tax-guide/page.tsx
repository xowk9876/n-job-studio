import type { Metadata } from 'next'
import { calcSalary, type SalaryYear } from '@/lib/salary'
import GuideArticle from '@/components/guide/GuideArticle'
import { buildGuideMetadata, salaryGuide } from '@/lib/seo'

const { slug, title, description, updatedAt } = salaryGuide

export const metadata: Metadata = buildGuideMetadata({ slug, title, description, updatedAt, section: '세금' })

function estimateSalary(annualSalary: number, year: SalaryYear) {
  return calcSalary({
    annualSalary, dependents: 1, children: 0, mealAllowance: 200_000,
    transportAllowance: 0, overtimeHours: 0, nightHours: 0, holidayHours: 0,
  }, year)
}
const before = estimateSalary(50_000_000, 2026)
const after = estimateSalary(50_000_000, 2027)
const won = (value: number) => value.toLocaleString('ko-KR') + '원'

export default function Page() {
  return (
    <GuideArticle
      slug={slug}
      title={title}
      description={description}
      tag="세금"
      sourceNote="2026년 하반기와 2027년 상반기 보험료를 적용했습니다. 소득세는 두 기간 모두 2026년 2월 27일 개정 간이세액표 기준입니다."
      tagColor="#6bafff"
      updatedAt={updatedAt}
      related={[
        { href: '/salary', label: '연봉 실수령액 계산기' },
        { href: '/severance', label: '퇴직금 계산기' },
        { href: '/guide/severance-calculation-guide', label: '퇴직금 계산 가이드' },
      ]}
    >
      <section aria-labelledby="take-home-table">
        <h2 id="take-home-table">연봉별 예상 월 실수령액표</h2>
        <p>본인 1명, 자녀 0명, 근로소득세 원천징수 100% 기준입니다. 연봉에 비과세 식대 월 20만 원이 포함되며, 추가 수당은 없다고 가정했습니다.</p>
        <table className="salary-table" aria-labelledby="take-home-table">
          <thead>
            <tr><th scope="col">세전 연봉</th><th scope="col">2026년 하반기</th><th scope="col">2027년 상반기</th></tr>
          </thead>
          <tbody>
            {[3000, 4000, 5000, 6000, 8000, 10000].map((annualManWon) => {
              const annual = annualManWon * 10_000
              return (
                <tr key={annualManWon}>
                  <th scope="row">{annualManWon === 10000 ? '1억 원' : `${annualManWon.toLocaleString('ko-KR')}만 원`}</th>
                  <td>{won(estimateSalary(annual, 2026).monthlyNet)}</td>
                  <td>{won(estimateSalary(annual, 2027).monthlyNet)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </section>

      <section>
        <h2>연봉 5천만 원이면 월급이 얼마나 달라질까요?</h2>
        <p>세전 월급 {won(after.monthlyGross)}에서 빠지는 돈이 {won(before.totalDeduction)}에서 {won(after.totalDeduction)}으로 늘어납니다. 같은 연봉이라도 2027년 1월부터 통장에 들어오는 돈은 한 달에 <strong>{won(before.monthlyNet - after.monthlyNet)}</strong> 줄어듭니다.</p>
        <table className="salary-table" aria-label="연봉 5천만 원의 근로자 월 공제액 비교">
          <thead>
            <tr><th scope="col">월 공제액</th><th scope="col">2026년 하반기</th><th scope="col">2027년 상반기</th></tr>
          </thead>
          <tbody>
            <tr><th scope="row">국민연금</th><td>{won(before.pension)}</td><td>{won(after.pension)}</td></tr>
            <tr><th scope="row">건강보험</th><td>{won(before.health)}</td><td>{won(after.health)}</td></tr>
            <tr><th scope="row">장기요양</th><td>{won(before.care)}</td><td>{won(after.care)}</td></tr>
            <tr><th scope="row">고용보험</th><td>{won(before.employment)}</td><td>{won(after.employment)}</td></tr>
            <tr><th scope="row">소득세</th><td>{won(before.incomeTax)}</td><td>{won(after.incomeTax)}</td></tr>
            <tr><th scope="row">지방소득세</th><td>{won(before.localTax)}</td><td>{won(after.localTax)}</td></tr>
          </tbody>
        </table>
        <p>국민연금 근로자 부담률은 4.75%에서 5%로, 고용보험 실업급여 근로자 부담률은 0.9%에서 1%로 오릅니다. 소득 대비 장기요양보험료율은 사업주 부담분을 포함해 0.9448%에서 0.9994%로 오릅니다.</p>
        <p>소득세는 두 기간 모두 2026년 2월 27일 개정 간이세액표로 추정했습니다. 원천징수 비율을 80%나 120%로 선택했다면 실제 급여와 다를 수 있습니다.</p>
      </section>

      <section>
        <h2>급여명세서와 비교할 때</h2>
        <ul>
          <li>식대·자가운전보조금은 실제 지급액과 법정 비과세 요건을 확인한 뒤 입력하세요.</li>
          <li>공제대상 가족 수에는 본인을 포함하고, 다른 가족과 중복 공제하지 않도록 연령·소득·부양 요건을 확인하세요.</li>
          <li>보험료는 신고한 보수와 정산 내역을 사용하므로 현재 월 급여에 단순히 요율을 곱한 값과 다를 수 있습니다.</li>
          <li>연금저축·IRP·월세 등 연말정산 공제는 반영하지 않습니다.</li>
        </ul>
      </section>

      <section>
        <h2>계산기에 포함되지 않는 항목</h2>
        <p>상여금 원천징수와 중도 입·퇴사 월의 일할 급여는 별도로 확인하세요.</p>
        <p>추가 수당은 주 40시간·월 209시간, 입력 연봉 전액을 통상임금으로 가정합니다. 실제 통상임금 구성과 근무 형태가 다르면 회사 급여 담당자와 확인하세요.</p>
      </section>
    </GuideArticle>
  )
}
