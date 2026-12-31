import CalculatorSeoScripts from '@/components/seo/CalculatorSeoScripts'
import { buildCalculatorMetadata, getGuideLinkForCalculator } from '@/lib/seo'

const PATH = '/salary'
const guide = getGuideLinkForCalculator(PATH)
const name = '연봉 실수령액 계산기'
const description = '연봉을 입력하면 해당 기간의 보험료율을 자동으로 적용해 세후 월급을 계산합니다. 야간·연장·휴일 수당과 보험료, 소득세 공제 내역을 확인하세요.'

export const metadata = buildCalculatorMetadata({
  path: PATH,
  title: '연봉 실수령액 계산기 — 세후 월급과 공제액',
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
