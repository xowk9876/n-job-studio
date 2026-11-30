'use client'

import { useEffect, useState } from 'react'
import { nextRegularDraw } from '@/lib/lotto/schedule'

const dateFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', weekday: 'short',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})
const MAX_TIMEOUT_MS = 2 ** 31 - 1

export default function LottoDrawSchedule() {
  const [draw, setDraw] = useState<ReturnType<typeof nextRegularDraw> | null>(null)

  useEffect(() => {
    let timer: number
    function update() {
      window.clearTimeout(timer)
      if (document.hidden) return
      const now = Date.now()
      const next = nextRegularDraw(now)
      setDraw(next)
      timer = window.setTimeout(update, Math.min(next.startsAt - now, MAX_TIMEOUT_MS))
    }
    update()
    document.addEventListener('visibilitychange', update)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])

  return (
    <p className="mt-1 text-[12.5px] text-[color:var(--sub)]" title="한국시간 기준">
      {draw ? (
        <>
          {draw.round}회 추첨 ·{' '}
          <time dateTime={new Date(draw.startsAt).toISOString()}>
            {dateFormat.format(draw.startsAt).replace(' (', '(')}경
          </time>
        </>
      ) : '매주 토요일 20:35경 추첨'}
    </p>
  )
}
