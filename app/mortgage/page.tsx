'use client'

import { memo, useMemo, useState } from 'react'
import { useMortgageStore } from '@/store'
import { usePersistRehydrate } from '@/hooks/usePersistRehydrate'
import { calcMortgage, calcDsrLimit, type MonthlySchedule, type RepaymentType } from '@/lib/mortgage'
import { MAX_RATE } from '@/lib/input-validation'
import { addRates, formatPercent } from '@/lib/money-math'
import { ChevronDown, ShieldCheck } from 'lucide-react'
import NumericInput, { InputCorrection, useNumericInputErrors } from '@/components/ui/NumericInput'
import { FAQSection, TipsSection, OfficialSourcesSection, RelatedLinks } from '@/components/ui/PageContent'
import { MortgageExamples } from '@/components/ui/CalculatorExamples'
import { getCalculatorLinks } from '@/lib/seo'
import { officialSources } from '@/lib/content-sources'

const TERM_YEARS = [5, 10, 15, 20, 25, 30, 35, 40]
const CALC_PATH = '/mortgage'
const calcSeo = getCalculatorLinks(CALC_PATH)

const wonFormat = new Intl.NumberFormat('ko-KR')
function won(n: number) { return wonFormat.format(n) + '원' }
function principalLabel(principal: number) {
  if (principal < 10_000) return won(principal)
  const parts = ['조', '억', '만', ''].flatMap((unit, index) => {
    const group = Math.floor(principal / 10_000 ** (3 - index)) % 10_000
    return group ? [wonFormat.format(group) + unit] : []
  })
  return `${won(principal)} (${parts.join(' ')}원)`
}

const REPAYMENT_TYPES: { value: RepaymentType; label: string; desc: string }[] = [
  { value: 'equal-payment',   label: '원리금균등', desc: '매달 같은 금액' },
  { value: 'equal-principal', label: '원금균등',   desc: '원금 동일·이자 감소' },
  { value: 'bullet',          label: '만기일시',   desc: '만기에 원금' },
]

// DSR 입력만 바뀌면 열어 둔 상환표의 수백 행을 다시 만들지 않는다.
const ScheduleRows = memo(function ScheduleRows({ schedule }: { schedule: MonthlySchedule[] }) {
  return (
    <tbody>
      {schedule.map((row) => (
        <tr key={row.month} className="border-t border-white/5 hover:bg-white/[0.03]">
          <td className="px-3 py-1.5 text-white/60">{row.month}</td>
          <td className="px-3 py-1.5 text-right text-white/80 tabular">{wonFormat.format(row.payment)}</td>
          <td className="px-3 py-1.5 text-right text-blue-300 tabular">{wonFormat.format(row.principal)}</td>
          <td className="px-3 py-1.5 text-right text-rose-300 tabular">{wonFormat.format(row.interest)}</td>
          <td className="px-3 py-1.5 text-right text-white/45 tabular">{wonFormat.format(row.remaining)}</td>
        </tr>
      ))}
    </tbody>
  )
})

export default function MortgagePage() {
  const inputs = useNumericInputErrors()
  const invalid = inputs.errors.size > 0
  const dsrInputs = useNumericInputErrors()
  const dsrInvalid = dsrInputs.errors.size > 0 || inputs.errors.has('mortgage-annual-rate')
  const { principal, annualRate, years, type, dsrIncome, dsrExistingDebt, dsrCap, dsrStress, set } = useMortgageStore()
  usePersistRehydrate(useMortgageStore)
  const [showSchedule, setShowSchedule] = useState(false)
  const [showDsr, setShowDsr] = useState(false)
  const r = useMemo(() => calcMortgage({ principal, annualRate, years, type }), [principal, annualRate, years, type])
  const first = r.schedule[0]
  const last = r.schedule.at(-1)
  const comparisonRate = addRates(annualRate, 0.5)
  const higherRate = useMemo(() => (
    !invalid && first && comparisonRate <= MAX_RATE
      ? calcMortgage({ principal, annualRate: comparisonRate, years, type })
      : null
  ), [invalid, first, comparisonRate, principal, years, type])
  const dsr = useMemo(() => calcDsrLimit({
    annualIncome: dsrIncome,
    existingDebtMonthlyPmt: dsrExistingDebt,
    annualRate,
    years,
    stressBps: dsrStress,
    dsrCap,
  }), [dsrIncome, dsrExistingDebt, annualRate, years, dsrStress, dsrCap])

  return (
    <div className="calc-page">
      {!invalid && r.error && <p role="alert" className="glass-card text-[color:var(--danger)]">{r.error}</p>}
      <div>
        <h1 className="font-display text-[22px] md:text-[26px] font-bold tracking-tight text-white">주택담보대출 원리금 계산기</h1>
        <p className="text-[12.5px] text-[color:var(--sub)] mt-1">주담대 금액과 금리, 기간을 입력해 첫 달 원금과 이자, 마지막 달 납입액을 확인하세요.</p>
        <a className="inline-flex min-h-11 items-center text-sm text-[color:var(--brand)] underline underline-offset-4" href="#mortgage-examples-heading">3억 대출의 세 가지 상환 방식 비교표 보기 ↓</a>
      </div>

      {invalid ? <InputCorrection /> : !r.error && <div className="result-card">
        <p className="result-label">{type === 'equal-payment' ? '월 납입액' : type === 'equal-principal' ? '첫 달 납입액' : '월 이자 (만기 전)'}</p>
        <p className="result-value">{won(r.monthlyPayment)}</p>
        {first && last && (
          <dl className="mt-3 space-y-1 text-[12px] tabular-nums">
            <div className="flex flex-wrap justify-between gap-x-2"><dt>첫 달 원금 + 이자</dt><dd>{won(first.principal)} + {won(first.interest)}</dd></div>
            <div className="flex flex-wrap justify-between gap-x-2"><dt>마지막 달 납입액</dt><dd>{won(last.payment)}</dd></div>
          </dl>
        )}
        {first && higherRate?.schedule[0] && (
          <div className="mt-3 border-t border-white/20 pt-3 text-[12px] leading-relaxed">
            <h2 className="font-semibold">주담대 금리가 0.5%p 다르면?</h2>
            <p>같은 금액·기간·상환 방식으로 처음부터 연 {comparisonRate.toLocaleString('ko-KR', { maximumFractionDigits: 6 })}%를 적용하면
              첫 달 납입액은 {won(higherRate.schedule[0].payment)}입니다.
              입력 금리 대비 전체 기간 이자 차이는 {won(higherRate.totalInterest - r.totalInterest)}입니다.</p>
          </div>
        )}
        <div className="grid grid-cols-3 gap-2 mt-4 text-[11.5px]">
          <div className="bg-white/[0.10] rounded-lg px-2.5 py-2"><div className="opacity-70 text-[10.5px]">총 납입</div><div className="font-semibold tabular mt-0.5 [overflow-wrap:anywhere]">{won(r.totalPayment)}</div></div>
          <div className="bg-white/[0.10] rounded-lg px-2.5 py-2"><div className="opacity-70 text-[10.5px]">총 이자</div><div className="font-semibold tabular mt-0.5 [overflow-wrap:anywhere]">{won(r.totalInterest)}</div></div>
          <div className="bg-white/[0.10] rounded-lg px-2.5 py-2"><div className="opacity-70 text-[10.5px]">원금 대비 총이자</div><div className="font-semibold tabular mt-0.5">{formatPercent(r.totalInterest, principal, 1)}%</div></div>
        </div>
      </div>}

      <div className="glass-card flex flex-col gap-4">
        <div>
          <label htmlFor="mortgage-principal" className="block text-[12.5px] font-semibold text-white/80 mb-1.5">대출금액</label>
          <NumericInput id="mortgage-principal" required onErrorChange={inputs.report} ariaLabel="대출금액 (만원)" className="glass-input w-full rounded-xl px-4 py-3 text-[17px] font-bold pr-14" value={principal} unit="만원" onChange={(n) => set({ principal: n })} />
          {!inputs.errors.has('mortgage-principal') && <p className="text-[11.5px] text-white/40 mt-1">= {principalLabel(principal)}</p>}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="mortgage-annual-rate" className="block text-[12px] font-semibold text-white/75 mb-1.5">연이율 (%)</label>
            <NumericInput id="mortgage-annual-rate" required onErrorChange={inputs.report} ariaLabel="연이율 (%)" max={100} className="glass-input w-full rounded-lg font-bold" value={annualRate} allowDecimal onChange={(n) => set({ annualRate: n })} />
          </div>
          <div>
            <label htmlFor="mortgage-years" className="block text-[12px] font-semibold text-white/75 mb-1.5">대출기간 (년)</label>
            <select id="mortgage-years" aria-label="대출기간 (년)" className="glass-select" value={years} onChange={(e) => set({ years: Number(e.target.value) })}>
              {!TERM_YEARS.includes(years) && <option value={years}>{years}년</option>}
              {TERM_YEARS.map(y => <option key={y} value={y}>{y}년</option>)}
            </select>
          </div>
        </div>

        <div>
          <span id="mortgage-repayment" className="block text-[12px] font-semibold text-white/75 mb-1.5">상환 방식</span>
          <div role="group" aria-labelledby="mortgage-repayment" className="grid grid-cols-3 gap-2">
            {REPAYMENT_TYPES.map(({ value, label, desc }) => (
              <button
                key={value}
                aria-pressed={type === value}
                onClick={() => set({ type: value })}
                className={`rounded-lg p-2.5 text-left border transition-colors ${
                  type === value
                    ? 'border-[color:var(--brand)]/60 bg-[color:var(--brand)]/10 text-[color:var(--brand)]'
                    : 'border-white/15 bg-white/5 text-white/60 hover:border-white/30 hover:bg-white/10'
                }`}
              >
                <div className="text-[12.5px] font-bold">{label}</div>
                <div className="text-[10px] mt-0.5 opacity-60">{desc}</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 스케줄 */}
      {!invalid && r.schedule.length > 0 && <div className="glass-card !p-0 overflow-hidden">
        <button aria-expanded={showSchedule} onClick={() => setShowSchedule(!showSchedule)} className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-white/[0.04] transition-colors">
          <span className="text-[13px] font-semibold text-white/85">월별 상환 내역 ({r.schedule.length}개월)</span>
          <ChevronDown className={`w-3.5 h-3.5 text-white/40 transition-transform ${showSchedule ? 'rotate-180' : ''}`} />
        </button>
        {showSchedule && (
          <div className="overflow-x-auto max-h-80 overflow-y-auto border-t border-white/10">
            <table className="w-full text-[11.5px]">
              <caption className="sr-only">월별 상환 원금·이자와 남은 대출 잔액 (단위: 원)</caption>
              <thead className="sticky top-0 bg-white/[0.06]">
                <tr>
                  {['회차','납입액','원금','이자','잔여'].map(h => (
                    <th key={h} className="px-3 py-2 text-right text-white/50 font-semibold first:text-left">{h}</th>
                  ))}
                </tr>
              </thead>
              <ScheduleRows schedule={r.schedule} />
            </table>
          </div>
        )}
      </div>}

      {/* DSR 한도 시뮬레이션 */}
      <div className="glass-card !p-0 overflow-hidden">
        <button aria-expanded={showDsr} onClick={() => setShowDsr(!showDsr)} className="w-full flex items-center justify-between px-4 py-3.5 hover:bg-white/[0.04] transition-colors">
          <span className="text-[13px] font-semibold text-white/85 flex items-center gap-2"><ShieldCheck className="w-3.5 h-3.5 text-[color:var(--brand)]" />DSR 한도 시뮬레이션 <span className="text-[10.5px] font-normal text-white/40">(스트레스 DSR 포함)</span></span>
          <ChevronDown className={`w-3.5 h-3.5 text-white/40 transition-transform ${showDsr ? 'rotate-180' : ''}`} />
        </button>
        {showDsr && (
          <div className="px-4 pb-4 pt-1 border-t border-white/10 flex flex-col gap-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="mortgage-dsr-income" className="block text-[11.5px] font-semibold text-white/75 mb-1">연 소득 (세전)</label>
                <NumericInput id="mortgage-dsr-income" required onErrorChange={dsrInputs.report} ariaLabel="연 소득 (만원)" className="glass-input w-full rounded-lg px-3 py-2 font-bold pr-10" value={dsrIncome} unit="만원" onChange={dsrIncome => set({ dsrIncome })} />
              </div>
              <div>
                <label htmlFor="mortgage-dsr-existing-debt" className="block text-[11.5px] font-semibold text-white/75 mb-1">기존부채 월 상환</label>
                <NumericInput id="mortgage-dsr-existing-debt" onErrorChange={dsrInputs.report} ariaLabel="기존 부채 월 상환액 (만원)" className="glass-input w-full rounded-lg px-3 py-2 font-bold pr-10" value={dsrExistingDebt} unit="만원" onChange={dsrExistingDebt => set({ dsrExistingDebt })} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <span id="mortgage-dsr-limit" className="block text-[11.5px] font-semibold text-white/75 mb-1">DSR 한도</span>
                <div role="group" aria-labelledby="mortgage-dsr-limit" className="grid grid-cols-2 gap-1.5">
                  {[40, 50].map(c => (
                    <button key={c} aria-pressed={dsrCap === c} onClick={() => set({ dsrCap: c })} className={`rounded-lg py-1.5 text-[12px] font-bold border transition-colors ${dsrCap === c ? 'border-[color:var(--brand)]/60 bg-[color:var(--brand)]/10 text-[color:var(--brand)]' : 'border-white/15 bg-white/5 text-white/55'}`}>{c}% {c === 40 ? '(은행)' : '(2금융)'}</button>
                  ))}
                </div>
              </div>
              <div>
                <label htmlFor="mortgage-dsr-stress" className="block text-[11.5px] font-semibold text-white/75 mb-1">스트레스 가산금리 (%p)</label>
                <NumericInput id="mortgage-dsr-stress" required onErrorChange={dsrInputs.report} ariaLabel="스트레스 가산금리 (%p)" max={3} className="glass-input w-full rounded-lg font-bold" value={dsrStress} allowDecimal onChange={dsrStress => set({ dsrStress })} />
              </div>
            </div>
            {dsrInvalid ? <InputCorrection /> : dsr.error ? <p role="alert" className="text-sm text-[color:var(--danger)]">{dsrIncome === 0 ? '연 소득을 입력하면 대출 한도를 계산합니다.' : dsr.error}</p> : (
              <div className="rounded-lg bg-white/[0.05] px-3 py-2.5 grid grid-cols-2 gap-2 text-[11.5px]">
                <div><div className="text-white/50 text-[10.5px]">적용 금리 (스트레스 후)</div><div className="font-bold text-white tabular mt-0.5">{dsr.stressedRate.toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 6 })}%</div></div>
                <div><div className="text-white/50 text-[10.5px]">월 상환 한도</div><div className="font-bold text-[color:var(--brand)] tabular mt-0.5">{won(dsr.maxMonthlyPmt)}</div></div>
                <div><div className="text-white/50 text-[10.5px]">신규 원금 한도 (가정)</div><div className="font-bold text-emerald-300 tabular mt-0.5">{won(dsr.maxPrincipal)}</div></div>
                <div><div className="text-white/50 text-[10.5px]">기존부채 DSR 점유</div><div className="font-bold text-white/80 tabular mt-0.5">{formatPercent(dsrExistingDebt * 12, dsrIncome, 1)}%</div></div>
              </div>
            )}
            <p className="text-[10.5px] text-white/40 leading-relaxed">원리금균등 상환을 가정한 역산입니다. 위 상환 방식 선택과 별개이며, 스트레스 금리는 실제 이자에 더해지지 않습니다. 2026년 하반기 변동형 주담대 기준 수도권·규제지역 3.0%p, 지방 비규제지역 0.75%p입니다. 신용·기타 대출은 기본 1.5%p에 금리 유형·만기별 예외가 있으며 오피스텔 담보대출은 주담대 방식을 따릅니다. <a href="/guide/dsr-stress-test-2026" className="underline underline-offset-2">DSR 적용 조건</a>과 LTV·지역별 한도·심사 인정 만기를 함께 확인하세요.</p>
          </div>
        )}
      </div>

      <div className="mt-2 flex flex-col gap-8">
        <MortgageExamples />
        <FAQSection pagePath={CALC_PATH} items={[
          { q: '원리금균등과 원금균등의 차이는?', a: '원리금균등은 원금과 이자를 합친 월 납입액이 거의 같습니다. 원 단위 반올림으로 월별 납입액에 작은 차이가 생길 수 있습니다. 원금균등은 매달 같은 원금과 남은 잔액의 이자를 내므로 초기 부담이 크고 이후 줄어듭니다. 같은 금리·기간이면 원금균등의 총이자가 더 적습니다.' },
          { q: 'DSR 결과가 은행 승인 한도인가요?', a: '아닙니다. 입력 소득·기존 월 상환액·금리·만기로 원리금균등 한도를 역산한 참고값입니다. 은행의 인정 소득, 대출별 DSR 산식, LTV, 지역별 총액 제한과 상품 조건에 따라 승인 한도가 달라집니다.' },
          { q: '스트레스 가산금리를 실제로 더 내나요?', a: '아닙니다. 금리 상승에 대비한 심사 가정입니다. 실제 월 납입액은 약정금리로 계산하며, 고정·혼합·주기형은 스트레스 적용비율이 다를 수 있습니다.' },
          { q: '중도상환이나 대환 비용도 포함되나요?', a: '포함되지 않습니다. 중도상환수수료, 인지세 등 부대비용과 새 상품의 우대조건을 별도로 확인하세요. 수수료는 계약·상환 시점과 금융기관에 따라 다릅니다.' },
          { q: '변동금리와 고정금리는 어떻게 비교하나요?', a: '미래 금리는 확정할 수 없습니다. 현재 금리뿐 아니라 금리 변경 주기, 고정기간 이후 조건, 중도상환 계획을 비교하세요. 이 계산기는 입력한 금리가 전체 기간 동안 유지된다고 가정합니다.' },
        ]} />
        <TipsSection title="대출 비교 체크리스트" items={[
          { title: '같은 조건으로 비교', desc: '대출금액·기간·상환 방식과 우대조건을 맞춰 비교하세요. 광고의 최저금리가 본인에게 적용되는 금리와 같지는 않을 수 있습니다.' },
          { title: '월 납입액과 총이자 함께 확인', desc: '만기를 늘리면 월 부담은 낮아져도 총이자가 늘 수 있습니다. 만기일시는 마지막에 상환할 원금도 준비해야 합니다.' },
          { title: '정책대출은 별도 자격 확인', desc: '주택가격·소득·보유주택·자금 용도 등 상품 조건을 주택도시기금 또는 한국주택금융공사에서 확인하세요.' },
        ]} />
        <OfficialSourcesSection sources={officialSources[CALC_PATH]} />
        <RelatedLinks links={calcSeo.related} guideLink={calcSeo.guide} />
      </div>
    </div>
  )
}
