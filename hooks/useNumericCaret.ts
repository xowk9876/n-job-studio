'use client'

import { useLayoutEffect, useRef, type ChangeEvent } from 'react'
import { numericCaretPosition } from '@/lib/numeric-input'

/** React가 입력값을 다시 포맷한 경우에만 편집 중이던 위치를 복원한다. */
export function useNumericCaret() {
  const pending = useRef<{
    input: HTMLInputElement
    raw: string
    start: number
    end: number
    forwardDelete: boolean
  } | null>(null)

  useLayoutEffect(() => {
    const edit = pending.current
    pending.current = null
    if (!edit || edit.input !== document.activeElement || edit.input.value === edit.raw) return
    const position = (offset: number) => numericCaretPosition(edit.raw, offset, edit.input.value, edit.forwardDelete)
    edit.input.setSelectionRange(position(edit.start), position(edit.end))
  })

  return (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget
    if (input.selectionStart === null || input.selectionEnd === null) return
    pending.current = {
      input, raw: input.value, start: input.selectionStart, end: input.selectionEnd,
      forwardDelete: (event.nativeEvent as InputEvent).inputType === 'deleteContentForward',
    }
  }
}
