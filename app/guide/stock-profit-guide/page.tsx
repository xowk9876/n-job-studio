import Link from 'next/link'
import GuideArticle from '@/components/guide/GuideArticle'
import { buildGuideMetadata, guideTagColors, stockGuide } from '@/lib/seo'

export const metadata = buildGuideMetadata({ ...stockGuide, section: stockGuide.tag })

export default function StockGuidePage() {
  return (
    <GuideArticle {...stockGuide} tagColor={guideTagColors[stockGuide.tag]}
      sourceNote="2026년 12월 6일에 확인한 자료입니다. 머니핏은 거래 비용과 배당을 제외한 주가 변동분을 계산합니다.">
      <section>
        <h2>내 종목의 손익 확인하기</h2>
        <ol>
          <li><Link href="/stock">주식 손익 계산기</Link>에서 <strong>주가로 계산</strong>을 선택하세요. 종목명은 비워도 됩니다.</li>
          <li>투자원금에 <strong>현재 보유한 주식을 사는 데 쓴 금액</strong>을 입력하세요. 5만원에 산 주식 20주를 갖고 있다면 100만원입니다. 계좌의 현금과 이미 매도한 주식은 빼세요.</li>
          <li>증권 앱에서 확인한 <strong>1주당 평균 매수가와 현재가</strong>를 원 단위로 입력하면 수익률, 평가손익, 평가금액이 바로 나옵니다.</li>
        </ol>
        <p>주가 대신 퍼센트를 알고 있다면 <strong>등락률로 계산</strong>을 선택하고 상승·하락과 변동 폭을 입력하세요. 매수 이후의 손익을 보려면 평균 매수가 대비 등락률을 사용하세요. 증권 앱의 ‘전일 대비’는 어제 종가가 기준입니다.</p>
      </section>
      <section>
        <h2>100만원을 1주당 5만원에 투자했다면</h2>
        <table>
          <thead><tr><th scope="col">현재가</th><th scope="col">수익률</th><th scope="col">평가손익</th><th scope="col">평가금액</th></tr></thead>
          <tbody>
            <tr><th scope="row">55,000원</th><td>+10%</td><td>+10만원</td><td>110만원</td></tr>
            <tr><th scope="row">50,000원</th><td>0%</td><td>0원</td><td>100만원</td></tr>
            <tr><th scope="row">40,000원</th><td>−20%</td><td>−20만원</td><td>80만원</td></tr>
          </tbody>
        </table>
        <p>마지막 예시에서 4만원이 다시 5만원이 되려면 1만원 올라야 합니다. 지금 가격인 4만원을 기준으로 계산하므로 <strong>원금 회복에 필요한 상승률은 25%</strong>입니다. 현재가가 0원이면 회복률을 계산할 수 없습니다.</p>
      </section>
      <section>
        <h2>결과를 읽는 법</h2>
        <ul>
          <li><strong>수익률 (%)</strong> = (현재가 − 평균 매수가) ÷ 평균 매수가 × 100</li>
          <li><strong>평가금액</strong> = 투자원금 × 현재가 ÷ 평균 매수가. 등락률을 입력할 때는 투자원금 × (1 + 등락률 ÷ 100)으로 계산합니다. 하락률은 음수로 적용합니다.</li>
          <li><strong>평가손익</strong> = 원 단위로 반올림한 평가금액 − 투자원금</li>
        </ul>
        <p>투자원금 전액을 평균 매수가에 투자한 것으로 계산합니다. 주당 가격은 직접 입력하며, 아직 팔지 않은 주식의 평가손익에는 수수료·세금·배당·환율 변동을 반영하지 않습니다. 실제 매도 정산액과 차이가 날 수 있습니다.</p>
        <p>마지막으로 입력한 한 종목은 같은 브라우저에서 다시 열 수 있습니다. 공용 기기에서는 계산을 마친 뒤 <strong>입력 지우기</strong>를 누르세요.</p>
        <p><Link href="/stock">내 종목으로 계산하기 →</Link></p>
      </section>
    </GuideArticle>
  )
}
