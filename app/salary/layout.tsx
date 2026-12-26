import CalculatorSeoScripts from '@/components/seo/CalculatorSeoScripts'
import { buildCalculatorMetadata, getGuideLinkForCalculator } from '@/lib/seo'

const PATH = '/salary'
const guide = getGuideLinkForCalculator(PATH)
const name = '연봉 실수령액 계산기'
const description = '연봉과 가족 수, 비과세 금액으로 2026년 세후 월급을 계산하세요. 야간·연장·휴일 근무 수당과 4대보험, 소득세 공제 내역을 확인할 수 있어요.'

export const metadata = buildCalculatorMetadata({
  path: PATH,
  title: '2026 연봉 실수령액 계산기 — 세후 월급과 공제액',
  description,
  ogImagePath: `${PATH}/opengraph-image`,
})

export default function SalaryLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <CalculatorSeoScripts
        id="salary-seo"
        breadcrumb={[
          { name: '홈', path: '/' },
          { name, path: PATH },
        ]}
        webApp={{
          path: PATH,
          name,
          description,
          guidePath: guide?.href,
        }}
      />
      {children}
    </>
  )
}
