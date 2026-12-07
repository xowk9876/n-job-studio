'use client'

import Link from 'next/link'
import { useStockStore } from '@/store'
import { usePersistRehydrate } from '@/hooks/usePersistRehydrate'
import { useNumericCaret } from '@/hooks/useNumericCaret'
import { emptyStockDraft, evaluateStock, stockFields, type StockField } from '@/lib/stock'
import { normalizeNumericEdit } from '@/lib/numeric-input'

const numberFormat = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 4 })
const rateFormat = new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 2 })
const smallRateFormat = new Intl.NumberFormat('ko-KR', { maximumSignificantDigits: 2 })
const sign = (value: number) => value > 0 ? '+' : value < 0 ? '−' : ''

function profitLabel(profit: number, returnPct: number) {
  if (profit === 0) return returnPct === 0 ? '손익 없음' : '평가손익 (1원 미만 변동)'
  return profit > 0 ? '평가이익' : '평가손실'
}

function percent(value: number) {
  const magnitude = Math.abs(value)
  const formatter = magnitude > 0 && magnitude < 0.01 ? smallRateFormat : rateFormat
  return `${sign(value)}${formatter.format(magnitude)}%`
}

function StockNumberField({ field, value, onChange, error }: {
  field: StockField; value: string; onChange: (value: string) => void; error?: string
}) {
  const { label, unit, places, placeholder } = stockFields[field]
  const rememberCaret = useNumericCaret()
  const id = 'stock-' + field
  const hint = field === 'principal' ? '증권 앱에서 이 종목의 매입금액을 입력하세요. 평가금만 보이면 손실액을 더하거나 이익을 빼면 됩니다.' : undefined
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label} ({unit})</label>
      <input id={id} type="text" inputMode={places ? 'decimal' : 'numeric'}
        className="glass-input w-full rounded-xl px-4 py-3 tabular" autoComplete="off" maxLength={30}
        placeholder={placeholder} value={value}
        onChange={e => {
          rememberCaret(e)
          onChange(normalizeNumericEdit(e.target.value, value, Boolean(error), e.nativeEvent as InputEvent))
        }}
        onBlur={() => {
          if (value.trim() && !error) onChange(numberFormat.format(Number(value.replace(/,/g, ''))))
        }}
        aria-invalid={Boolean(error)} aria-describedby={[hint && id + '-hint', error && id + '-error'].filter(Boolean).join(' ') || undefined}
      />
      {hint && <p id={id + '-hint'} className="mt-1 text-xs text-[color:var(--sub)]">{hint}</p>}
      {error && <p id={id + '-error'} className="mt-1 text-xs text-[color:var(--danger)]">{error}</p>}
    </div>
  )
}

function Choice<T extends string>({ title, name, options, value, onChange }: {
  title: string; name: string; options: readonly (readonly [T, string])[]; value: T; onChange: (value: T) => void
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">{title}</legend>
      <div className="grid grid-cols-2 gap-2">
        {options.map(([key, label]) => (
          <label key={key} className="relative cursor-pointer">
            <input type="radio" name={name} value={key} checked={value === key} onChange={() => onChange(key)}
              className="peer sr-only" />
            <span className="flex min-h-11 items-center justify-center rounded-xl border border-[color:var(--line-stronger)] px-2 text-sm text-[color:var(--sub)] peer-checked:border-[color:var(--brand)] peer-checked:bg-[color:var(--brand-soft)] peer-checked:font-bold peer-checked:text-[color:var(--brand)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[color:var(--brand)]">{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export default function StockPage() {
  const { draft, update } = useStockStore()
  usePersistRehydrate(useStockStore)
  const { errors, rangeError, result } = evaluateStock(draft)
  const byPrice = draft.mode === 'price'
  function numberField(field: StockField) {
    return <StockNumberField field={field} value={draft[field]} error={errors[field]} onChange={text => {
      if (field === 'rate' && /^[+−-]/.test(text)) {
        update({ direction: text[0] === '+' ? 'up' : 'down', rate: text.slice(1) })
      } else {
        update({ [field]: text })
      }
    }} />
  }
  return (
    <div className="calc-page">
      <header>
        <h1 className="font-display text-[22px] font-bold tracking-tight md:text-[26px]">주식 손익 계산기</h1>
        <p className="mt-1 text-sm text-[color:var(--sub)]">투자한 금액이 얼마나 늘거나 줄었는지 원화로 확인하세요.</p>
        <Link href="/guide/stock-profit-guide" className="mt-2 inline-block text-sm text-[color:var(--brand)] underline underline-offset-4">계산기 사용법과 예시</Link>
      </header>
      <section className="glass-card grid gap-4" aria-label="종목 입력">
        <Choice title="계산 방식" name="stock-mode" options={[[ 'price', '주가로 계산' ], [ 'rate', '등락률로 계산' ]]}
          value={draft.mode} onChange={mode => update({ mode })} />
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="stock-name" className="mb-1.5 block text-sm font-semibold">종목명 (선택)</label>
            <input id="stock-name" type="text" autoComplete="off" maxLength={40} placeholder="종목명 또는 티커"
              className="glass-input w-full rounded-xl px-4 py-3" value={draft.name} onChange={e => update({ name: e.target.value })} />
          </div>
          {numberField('principal')}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {byPrice ? <>{numberField('buy')}{numberField('current')}</> : <>
            <Choice title="변동 방향" name="stock-direction" options={[[ 'up', '상승' ], [ 'down', '하락' ]]}
              value={draft.direction} onChange={direction => update({ direction })} />
            {numberField('rate')}
          </>}
        </div>
        <p className="text-xs leading-relaxed text-[color:var(--sub)]">{byPrice
          ? '소수점 주식도 매수가는 증권 앱의 ‘내 주식 평균’ 또는 ‘평균단가’를 입력하세요.'
          : '평균 매수가를 기준으로 비교하고 싶은 등락률을 입력하세요.'}</p>
      </section>

      <section aria-label="계산 결과" aria-live="polite" aria-atomic="true" className="result-card">
        {result ? <>
          <h2 className="result-label [overflow-wrap:anywhere]">{draft.name.trim() && draft.name.trim() + ' · '}{profitLabel(result.profit, result.returnPct)}</h2>
          <p className="result-value [overflow-wrap:anywhere]">{sign(result.profit)}{numberFormat.format(Math.abs(result.profit))}원</p>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div><dt>수익률</dt><dd className="font-bold tabular [overflow-wrap:anywhere]">{percent(result.returnPct)}</dd></div>
            <div><dt>평가금액</dt><dd className="font-bold tabular [overflow-wrap:anywhere]">{numberFormat.format(result.valuation)}원</dd></div>
          </dl>
          {result.recoveryPct !== null && <p className="mt-4 border-t border-white/25 pt-3 text-sm">원금 회복에 필요한 상승률 약 <strong>{percent(result.recoveryPct)}</strong></p>}
        </> : <>
          <h2 className="font-semibold">예상 평가손익</h2>
          <p className="mt-2 text-sm">{rangeError ?? (Object.keys(errors).length ? '표시된 입력값을 확인하세요.' : byPrice
            ? '투자원금, 평균 매수가, 현재가를 입력하세요.' : '투자원금과 등락률을 입력하세요.')}</p>
        </>}
      </section>
      <div className="flex flex-wrap items-center justify-between gap-x-4 text-xs text-[color:var(--sub)]">
        <p>수수료·세금·배당·환율 변동 제외 · 원 단위 반올림</p>
        <button type="button" onClick={() => update(emptyStockDraft)} className="min-h-11 underline underline-offset-4">입력 지우기</button>
      </div>
    </div>
  )
}
