'use client'

import { useMemo, useState } from 'react'
import { useJeonseStore } from '@/store'
import { usePersistRehydrate } from '@/hooks/usePersistRehydrate'
import { calcJeonse, BASE_RATE_EFFECTIVE_DATE, DEFAULT_BASE_RATE, DEFAULT_CONVERSION_RATE, ConversionDirection } from '@/lib/jeonse'
import { formatPercent } from '@/lib/money-math'
import { Info, AlertTriangle, ShieldCheck } from 'lucide-react'
import NumericInput, { InputCorrection, useNumericInputErrors } from '@/components/ui/NumericInput'
import { FAQSection, TipsSection, OfficialSourcesSection, RelatedLinks } from '@/components/ui/PageContent'
import { JeonseExamples } from '@/components/ui/CalculatorExamples'
import { getCalculatorLinks } from '@/lib/seo'
import { officialSources } from '@/lib/content-sources'

const CALC_PATH = '/jeonse'
const calcSeo = getCalculatorLinks(CALC_PATH)

function won(n: number) { return n.toLocaleString('ko-KR') + '원' }
function riskPercent(deposit: number, marketPrice: number) {
  const rounded = formatPercent(deposit, marketPrice, 1)
  const boundary = Number(rounded)
  if ((boundary === 80 || boundary === 90) && deposit * 100 < marketPrice * boundary) return `${boundary}% 미만`
  return `${rounded}%`
}

export default function JeonsePage() {
  const inputs = useNumericInputErrors()
  const invalid = [...inputs.errors].some(id => id !== 'jeonse-market-price')
  const [rateReset, setRateReset] = useState(0)
  const { direction, jeonsDeposit, wolseDeposit, currentWolse, currentWolseDeposit, conversionRate, followOfficialRate, marketPrice, set } = useJeonseStore()
  usePersistRehydrate(useJeonseStore)

  const r = useMemo(() => calcJeonse({
    direction, jeonsDeposit, wolseDeposit, currentWolse, currentWolseDeposit, conversionRate, marketPrice,
  }), [direction, jeonsDeposit, wolseDeposit, currentWolse, currentWolseDeposit, conversionRate, marketPrice])

  const isToWolse = direction === 'jeonse-to-wolse'

  return (
    <div className="calc-page">
      {!invalid && r.error && <p role="alert" className="glass-card text-[color:var(--danger)]">{r.error}</p>}
      <div>
        <h1 className="font-display text-[22px] md:text-[26px] font-bold tracking-tight text-white">전월세 전환 계산기</h1>
        <p className="text-[12.5px] text-[color:var(--sub)] mt-1">보증금·월세 환산 · 적용 범위 확인</p>
      </div>

      {invalid ? <InputCorrection /> : !r.error && <div className="result-card">
        {isToWolse ? (
          <>
            <p className="result-label">{conversionRate > DEFAULT_CONVERSION_RATE ? '입력한 전환율로 계산한 월세' : '전환 후 월세'}</p>
            <p className="result-value">{won(r.monthlyRent ?? 0)}</p>
            {conversionRate > DEFAULT_CONVERSION_RATE && r.legalMonthlyCap !== undefined && (
              <p className="text-[12px] mt-2">기존 보증금을 월세로 전환할 때의 법정 상한은 월 {won(r.legalMonthlyCap)}입니다. (연 {DEFAULT_CONVERSION_RATE}%)</p>
            )}
            <p className="text-[12px] opacity-70 mt-2">연간 월세 {won(r.annualCost)}</p>
          </>
        ) : (
          <>
            <p className="result-label">환산 전세 보증금 (협의용)</p>
            <p className="result-value">{won(r.jeonseDeposit ?? 0)}</p>
            <p className="text-[12px] opacity-70 mt-2">현재 연간 월세 {won(r.annualCost)}</p>
          </>
        )}
      </div>}

      {/* 방향 */}
      <div className="grid grid-cols-2 gap-2">
        {([['jeonse-to-wolse','전세 → 월세'],['wolse-to-jeonse','월세 → 전세']] as [ConversionDirection, string][]).map(([v, label]) => (
          <button
            key={v}
            aria-pressed={direction === v}
            onClick={() => set({ direction: v })}
            className={`rounded-lg py-2.5 px-3 border transition-colors font-semibold text-[13px] ${
              direction === v
                ? 'border-[color:var(--brand)]/60 bg-[color:var(--brand)]/10 text-[color:var(--brand)]'
                : 'border-white/15 bg-white/5 text-white/60 hover:border-white/30 hover:bg-white/10'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 입력 */}
      <div key={direction} className="glass-card flex flex-col gap-4">
        {isToWolse ? (
          <>
            <div>
              <label htmlFor="jeonse-jeons-deposit" className="block text-[12.5px] font-semibold text-white/80 mb-1.5">현재 전세 보증금</label>
              <NumericInput id="jeonse-jeons-deposit" required onErrorChange={inputs.report} ariaLabel="전세 보증금 (만원)" className="glass-input w-full rounded-xl px-4 py-3 text-[17px] font-bold pr-14" value={jeonsDeposit} unit="만원" onChange={(n) => set({ jeonsDeposit: n })} />
              {!inputs.errors.has('jeonse-jeons-deposit') && <p className="text-[11.5px] text-white/40 mt-1">= {won(jeonsDeposit)}</p>}
            </div>
            <div>
              <label htmlFor="jeonse-wolse-deposit" className="block text-[12.5px] font-semibold text-white/80 mb-1.5">목표 월세 보증금</label>
              <NumericInput id="jeonse-wolse-deposit" onErrorChange={inputs.report} ariaLabel="전환 후 월세 보증금 (만원)" className="glass-input w-full rounded-xl px-4 py-3 font-bold pr-14" value={wolseDeposit} unit="만원" onChange={(n) => set({ wolseDeposit: n })} />
              {!inputs.errors.has('jeonse-wolse-deposit') && <p className="text-[11.5px] text-white/40 mt-1">= {won(wolseDeposit)}</p>}
            </div>
          </>
        ) : (
          <>
            <div>
              <label htmlFor="jeonse-current-wolse" className="block text-[12.5px] font-semibold text-white/80 mb-1.5">현재 월세</label>
              <NumericInput id="jeonse-current-wolse" required onErrorChange={inputs.report} ariaLabel="현재 월세 (만원)" className="glass-input w-full rounded-xl px-4 py-3 text-[17px] font-bold pr-14" value={currentWolse} unit="만원" onChange={(n) => set({ currentWolse: n })} />
              {!inputs.errors.has('jeonse-current-wolse') && <p className="text-[11.5px] text-white/40 mt-1">= {won(currentWolse)}</p>}
            </div>
            <div>
              <label htmlFor="jeonse-current-wolse-deposit" className="block text-[12.5px] font-semibold text-white/80 mb-1.5">현재 월세 보증금</label>
              <NumericInput id="jeonse-current-wolse-deposit" onErrorChange={inputs.report} ariaLabel="현재 월세 보증금 (만원)" className="glass-input w-full rounded-xl px-4 py-3 font-bold pr-14" value={currentWolseDeposit} unit="만원" onChange={(n) => set({ currentWolseDeposit: n })} />
              {!inputs.errors.has('jeonse-current-wolse-deposit') && <p className="text-[11.5px] text-white/40 mt-1">= {won(currentWolseDeposit)}</p>}
            </div>
          </>
        )}

        <div>
          <label htmlFor="jeonse-conversion-rate" className="block text-[12.5px] font-semibold text-white/80 mb-1.5">
            전월세 전환율 (%)
            <span className="ml-2 text-[10.5px] font-normal text-white/40">보증금→월세 상한 {DEFAULT_CONVERSION_RATE.toFixed(2)}% (기준금리 {DEFAULT_BASE_RATE.toFixed(2)}% + 2%p)</span>
          </label>
          <NumericInput id="jeonse-conversion-rate" key={rateReset} required onErrorChange={inputs.report} ariaLabel="전월세 전환율 (%)" max={100} min={0.001} className="glass-input w-full rounded-xl px-4 py-3 font-bold" value={conversionRate} allowDecimal onChange={(n) => set({ conversionRate: n, followOfficialRate: false })} />
          {(!followOfficialRate || inputs.errors.has('jeonse-conversion-rate')) && <button type="button" className="min-h-11 text-sm text-[color:var(--brand)] underline" onClick={() => {
            set({ conversionRate: DEFAULT_CONVERSION_RATE, followOfficialRate: true })
            setRateReset(value => value + 1)
          }}>현재 상한 {DEFAULT_CONVERSION_RATE}% 적용</button>}
        </div>

        <div>
          <label htmlFor="jeonse-market-price" className="block text-[12.5px] font-semibold text-white/80 mb-1.5">매매 시세 <span className="text-[10.5px] font-normal text-white/40">(선택 · 전세가율 참고)</span></label>
          <NumericInput id="jeonse-market-price" onErrorChange={inputs.report} ariaLabel="매매 시세 (만원)" className="glass-input w-full rounded-xl px-4 py-3 font-bold pr-14" value={marketPrice} unit="만원" onChange={(n) => set({ marketPrice: n })} />
          <p className="text-[11.5px] text-white/40 mt-1">입력한 시세 대비 보증금 비율입니다. 선순위 채권·체납·반환보증 가입 여부는 판단하지 않습니다.</p>
        </div>
      </div>

      {/* 깡통전세 위험도 */}
      {!invalid && !inputs.errors.has('jeonse-market-price') && r.risk && (
        <div className={`flex items-start gap-3 px-4 py-3.5 rounded-xl border ${
          r.risk.level === 'danger' ? 'bg-rose-500/12 border-rose-500/30' :
          r.risk.level === 'caution' ? 'bg-amber-500/12 border-amber-500/30' :
          'bg-emerald-500/12 border-emerald-500/30'
        }`}>
          {r.risk.level === 'safe' ? <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" /> : <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${r.risk.level === 'danger' ? 'text-rose-400' : 'text-amber-400'}`} />}
          <div className="flex-1">
            <div className="flex items-baseline justify-between">
              <p className={`font-semibold text-[13px] ${
                r.risk.level === 'danger' ? 'text-rose-200' :
                r.risk.level === 'caution' ? 'text-amber-200' :
                'text-emerald-200'
              }`}>{r.risk.label}</p>
              <span className={`font-bold tabular text-[14px] ${
                r.risk.level === 'danger' ? 'text-rose-300' :
                r.risk.level === 'caution' ? 'text-amber-300' :
                'text-emerald-300'
              }`}>전세가율 {riskPercent(r.jeonseDeposit ?? jeonsDeposit, marketPrice)}</span>
            </div>
            <p className={`text-[11.5px] mt-1 leading-relaxed ${
              r.risk.level === 'danger' ? 'text-rose-300/85' :
              r.risk.level === 'caution' ? 'text-amber-300/85' :
              'text-emerald-300/85'
            }`}>{r.risk.message}</p>
          </div>
        </div>
      )}

      {/* 손익 */}
      {!invalid && !r.error && <div className="glass-card">
        <h2 className="font-semibold text-white mb-2.5 text-[13.5px] flex items-center gap-1.5"><Info className="w-3.5 h-3.5 text-white/40" />비용 비교 가정</h2>
        <div className="rounded-lg px-3 py-2.5 text-[12.5px] text-white/70 mb-2.5 bg-white/[0.05]">{r.suggestion}</div>
        <div className="flex justify-between text-[12.5px]">
          <span className="text-white/50">비교 가정 금리</span>
          <span className="font-bold text-[color:var(--brand)] tabular">{r.breakEvenRate.toFixed(2)}%</span>
        </div>
      </div>}

      <div className="mt-2 flex flex-col gap-8">
        <JeonseExamples />
        <FAQSection pagePath={CALC_PATH} items={[
          { q: '법정 전환율은 양방향 모두 적용되나요?', a: '법정 상한은 보증금을 월차임으로 전환하는 경우의 기준으로, 기준금리 + 2%p와 연 10% 중 낮은 값입니다. 월세를 전세로 역산한 금액을 법정 보증금으로 볼 수는 없습니다. 신규 계약·갱신·조건 변경 여부에 따라 적용 범위를 확인하세요.' },
          { q: '표시된 상한은 언제 기준인가요?', a: `${BASE_RATE_EFFECTIVE_DATE}부터 한국은행 기준금리는 연 ${DEFAULT_BASE_RATE.toFixed(2)}%이고, 보증금을 월세로 바꾸는 법정 상한은 연 ${DEFAULT_CONVERSION_RATE.toFixed(2)}%입니다.` },
          { q: '전세가율이 낮으면 보증금이 안전한가요?', a: '아닙니다. 이 화면은 보증금÷입력 시세만 계산하며 선순위 채권, 다른 임차보증금, 체납과 경매 낙찰가를 반영하지 않습니다. HUG 보증한도는 인정 주택가격의 90%에서 선순위채권 등을 차감하고 다른 가입 조건도 확인합니다.' },
          { q: '전입신고와 확정일자를 받으면 바로 보호되나요?', a: '대항력은 주택 인도와 주민등록을 모두 갖춘 다음 날 발생합니다. 우선변제권에는 이 요건과 확정일자가 필요합니다. 보증금 회수는 선순위 권리와 배당 재원 등에도 영향을 받습니다.' },
          { q: '계약 변경이나 분쟁이 생기면 어떻게 하나요?', a: '기존 계약서·확정일자·지급 증빙을 보관하고, 변경된 보증금과 권리 순위를 확인하세요. 해결이 어렵다면 주택임대차분쟁조정위원회 또는 법률상담을 이용할 수 있습니다. 수수료·면제 여부와 절차는 접수 기관에서 확인하세요.' },
        ]} />
        <TipsSection title="계약 전 확인사항" items={[
          { title: '시세·등기·체납 함께 확인', desc: '보증금 비율 하나로 판단하지 말고 등기상 소유자·근저당·신탁, 다른 임차보증금과 임대인의 납세 관련 자료를 확인하세요.' },
          { title: '반환보증을 계약 전에 확인', desc: '보증금과 주택 조건, 선순위 권리, 신청기한을 확인하세요. 보증료와 인정 주택가격은 신청 조건별로 달라집니다.' },
          { title: '입주 후 권리와 증빙 유지', desc: '주택 인도·전입신고·확정일자를 갖추고 계약서와 송금 기록을 보관하세요. 보증금을 받기 전 이사할 때는 임차권등기 완료 등 권리 보전 절차를 확인하세요.' },
        ]} />
        <OfficialSourcesSection sources={officialSources[CALC_PATH]} note={null} />
        <RelatedLinks links={calcSeo.related} guideLink={calcSeo.guide} />
      </div>
    </div>
  )
}
