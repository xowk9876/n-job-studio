'use client'

import { forwardRef, useCallback, useLayoutEffect, useState, useId, InputHTMLAttributes } from 'react'

import { hasValidCommaGrouping, normalizeMoneyUnit, normalizeNumericEdit, parseNumericInput } from '@/lib/numeric-input'
import { MAX_MONEY } from '@/lib/input-validation'
import { useNumericCaret } from '@/hooks/useNumericCaret'

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value' | 'type' | 'defaultValue'> & {
  value: number | ''
  onChange: (v: number) => void
  onErrorChange?: (id: string, invalid: boolean) => void
  unit?: '원' | '만원'
  ariaLabel?: string
  /** 소수점 허용 (전환율 등) */
  allowDecimal?: boolean
}

/** 잘못된 초안은 저장하지 않고, 해당 값을 쓰는 결과만 잠시 숨긴다. */
export function useNumericInputErrors() {
  const [errors, setErrors] = useState<ReadonlySet<string>>(() => new Set())
  const report = useCallback((id: string, invalid: boolean) => {
    setErrors(current => {
      if (current.has(id) === invalid) return current
      const next = new Set(current)
      if (invalid) next.add(id)
      else next.delete(id)
      return next
    })
  }, [])
  return { errors, report }
}

export function InputCorrection() {
  return <p role="status" className="text-sm text-[color:var(--sub)]">표시된 입력란을 확인하면 결과가 나옵니다. 완성한 값만 저장됩니다.</p>
}

// 입력 한 글자마다 각 필드의 숫자 포맷터를 새로 만들지 않는다.
const displayFormat = new Intl.NumberFormat('ko-KR', { maximumSignificantDigits: 21 })

function formatDisplay(n: number, allowDecimal: boolean) {
  if (!Number.isFinite(n)) return ''
  return displayFormat.format(allowDecimal ? n : Math.round(n))
}

/**
 * 숫자 입력 — 3자리 콤마 자동 포맷 + tabular-nums
 * 내부 표시값: string(콤마 포함), 외부 값: number (원 등 스토어 단위)
 */
const NumericInput = forwardRef<HTMLInputElement, Props>(function NumericInput(
  {
    value,
    onChange,
    id,
    required,
    onErrorChange,
    unit,
    ariaLabel,
    className = '',
    allowDecimal = false,
    min = 0,
    max = MAX_MONEY,
    ...rest
  },
  ref
) {
  const multiplier = unit === '만원' ? 10000 : 1
  const acceptsDecimal = allowDecimal || unit === '만원'

  const errorId = useId()
  const rememberCaret = useNumericCaret()
  const [draft, setDraft] = useState<{ value: number | ''; text: string; error?: string } | null>(null)
  // 사용자가 입력 중인 소수점과 빈칸은 보존하고, 저장값 복원 등 외부 변경 시에는 버린다.
  if (draft && draft.value !== value) setDraft(null)
  const display = draft?.text ?? (typeof value === 'number' ? formatDisplay(value / multiplier, acceptsDecimal) : '')
  const error = draft?.error
  const invalid = Boolean(error)
  useLayoutEffect(() => {
    if (!invalid || !id || !onErrorChange) return
    onErrorChange(id, true)
    return () => onErrorChange(id, false)
  }, [id, invalid, onErrorChange])

  // 호출자 className을 그대로 존중. className이 비어 있으면 기본 glass-input 스타일 적용
  const baseClass = className.trim()
    ? className
    : 'glass-input w-full rounded-xl px-4 py-3 text-[15px] font-semibold'
  const mergedClass = `${baseClass} tabular${unit && !/\bpr-\d+/.test(baseClass) ? ' pr-14' : ''}`

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    rememberCaret(e)
    const rawInput = e.target.value
    const edited = normalizeNumericEdit(rawInput, display, Boolean(error), e.nativeEvent as InputEvent)
    const input = normalizeMoneyUnit(edited, unit)
    const next = parseNumericInput(input, multiplier, allowDecimal, Number(min), Number(max))
    if ((required && input === '') || next === null) {
      let hint = `${Number(min) / multiplier}~${displayFormat.format(Number(max) / multiplier)}${unit ?? ''} 범위의 숫자를 입력하세요.`
      if (input === '') {
        hint = '값을 입력하세요.'
      } else if (input === '.') {
        hint = '소수점 뒤에 숫자를 입력하세요.'
      } else if (!hasValidCommaGrouping(input)) {
        hint = '쉼표는 천 단위로, 소수점은 점(.)으로 입력하세요.'
      } else if (unit === '만원' && /\.\d{5,}$/.test(rawInput)) {
        hint = '만원 단위는 소수점 넷째 자리(1원)까지 입력할 수 있습니다.'
      }
      setDraft({ value, text: rawInput, error: hint })
      return
    }
    const raw = input.replace(/,/g, '')
    const [integer, fraction] = raw.split('.')
    const text = raw === '' ? '' : `${formatDisplay(Number(integer || 0), false)}${fraction !== undefined ? `.${fraction}` : ''}`
    setDraft({ value: next, text })
    onChange(next)
  }

  return (
    <div>
      <div className="relative">
        <input
          {...rest}
          id={id}
          required={required}
          ref={ref}
          type="text"
          inputMode={acceptsDecimal ? 'decimal' : 'numeric'}
          pattern={acceptsDecimal ? '[0-9.,]*' : '[0-9,]*'}
          autoComplete="off"
          value={display}
          onChange={handleChange}
          aria-label={ariaLabel}
          aria-invalid={error ? true : undefined}
          aria-describedby={[rest['aria-describedby'], error && errorId].filter(Boolean).join(' ') || undefined}
          className={mergedClass}
        />
        {unit && (
          <span
            aria-hidden
            className="absolute right-4 top-1/2 -translate-y-1/2 text-[13px] text-[color:var(--color-sub)] pointer-events-none font-mono"
          >
            {unit}
          </span>
        )}
      </div>
      {error && <p id={errorId} role="alert" className="mt-1.5 text-xs text-[color:var(--danger)]">{error}</p>}
    </div>
  )
})

export default NumericInput
