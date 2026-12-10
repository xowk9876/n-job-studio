import CalculatorSeoScripts from '@/components/seo/CalculatorSeoScripts'
import { buildCalculatorMetadata, getGuideLinkForCalculator } from '@/lib/seo'

const path = '/stock'
const name = '주식 손익 계산기'
const description = '평균 매수가와 현재가로 주식 수익률과 원화 손익을 계산하세요. 손실이 났다면 원금을 회복하는 데 필요한 상승률도 확인할 수 있어요.'

export const metadata = buildCalculatorMetadata({ path, title: '주식 손익 계산기 — 수익률과 원금 회복률', description, ogImagePath: '/opengraph-image' })

export default function StockLayout({ children }: { children: React.ReactNode }) {
  return <>
    <CalculatorSeoScripts id="stock-seo" breadcrumb={[{ name: '홈', path: '/' }, { name, path }]}
      webApp={{ path, name, description, guidePath: getGuideLinkForCalculator(path)?.href }} />
    {children}
  </>
}
