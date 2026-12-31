'use client'

import { useSyncExternalStore } from 'react'
import { SALARY_CHANGE_AT, salaryYearAt, type SalaryYear } from '@/lib/salary-year'

function subscribe(notify: () => void) {
  let timer: number | undefined
  function refresh() {
    window.clearTimeout(timer)
    notify()
    const delay = SALARY_CHANGE_AT - Date.now()
    // 브라우저의 타이머 상한보다 멀리 있는 전환일도 놓치지 않는다.
    if (delay > 0) timer = window.setTimeout(refresh, Math.min(delay, 2_147_483_647))
  }
  refresh()
  document.addEventListener('visibilitychange', refresh)
  window.addEventListener('pageshow', refresh)
  return () => {
    window.clearTimeout(timer)
    document.removeEventListener('visibilitychange', refresh)
    window.removeEventListener('pageshow', refresh)
  }
}

// 정적 HTML과 최초 수화에는 같은 기준을 적용하고 이후 기기 시간으로 동기화한다.
export function useSalaryYear(initialYear: SalaryYear): SalaryYear {
  return useSyncExternalStore(subscribe, salaryYearAt, () => initialYear)
}
