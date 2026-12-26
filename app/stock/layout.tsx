import CalculatorSeoScripts from '@/components/seo/CalculatorSeoScripts'
import { buildCalculatorMetadata, getGuideLinkForCalculator } from '@/lib/seo'

const path = '/stock'
const name = '주식 손익 계산기'
const description = '투자원금과 주가 또는 등락률을 입력하면 평가금액과 손익을 원 단위로 보여줘요. 소수점 주식 수익률과 원금 회복에 필요한 상승률도 계산하세요.'

export const metadata = buildCalculatorMetadata({ path, title: '주식 손익 계산기 — 수익률과 원금 회복률', description, ogImagePath: '/opengraph-image' })

export default function StockLayout({ children }: { children: React.ReactNode }) {
  return <>
    <CalculatorSeoScripts id="stock-seo" breadcrumb={[{ name: '홈', path: '/' }, { name, path }]}
      webApp={{ path, name, description, guidePath: getGuideLinkForCalculator(path)?.href }} />
    {children}
  </>
}
