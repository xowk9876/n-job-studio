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
          <li>투자원금에는 <strong>이 종목의 매입금액</strong>을 입력하세요. 앱에 평가금 80만원과 손실 20만원이 보이면 투자원금은 100만원입니다. 반대로 평가금 110만원에 이익이 10만원이면 110만원에서 10만원을 뺀 100만원을 입력하세요.</li>
          <li><strong>1주 평균 매수가</strong>에는 앱의 ‘내 주식 평균’ 또는 ‘평균단가’를, <strong>1주 현재가</strong>에는 종목 화면의 주당 가격을 넣으세요. 소수점 주식을 가지고 있어도 두 가격 모두 1주 기준이며, 세 금액은 원화로 맞춰 주세요.</li>
        </ol>
        <p><strong>등락률로 계산</strong>할 때는 내 평균 매수가 대비 수익률을 입력하세요. ‘전일 대비’는 어제 종가와 비교한 값입니다.</p>
        <p>투자원금이 100만원이고 내 수익률이 −8.5%라면, −8.5%를 붙여 넣으세요. 하락이 자동으로 선택되고 평가손실은 85,000원, 평가금액은 915,000원으로 나옵니다.</p>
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
