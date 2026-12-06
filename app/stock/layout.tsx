import CalculatorSeoScripts from '@/components/seo/CalculatorSeoScripts'
import { buildCalculatorMetadata, getGuideLinkForCalculator } from '@/lib/seo'

const path = '/stock'
const name = '주식 손익 계산기'
const description = '투자원금과 평균 매수가·현재가 또는 등락률을 입력해 종목의 수익률, 평가손익, 평가금액을 원화로 확인하세요. 하락 후 원금 회복에 필요한 상승률도 계산합니다.'

export const metadata = buildCalculatorMetadata({ path, title: name, description, ogImagePath: '/opengraph-image' })

export default function StockLayout({ children }: { children: React.ReactNode }) {
  return <>
    <CalculatorSeoScripts id="stock-seo" breadcrumb={[{ name: '홈', path: '/' }, { name, path }]}
      webApp={{ path, name, description, guidePath: getGuideLinkForCalculator(path)?.href }} />
    {children}
  </>
}
