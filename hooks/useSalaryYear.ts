'use client'

import { useSyncExternalStore } from 'react'
import { SALARY_CHANGE_AT, salaryYearAt, type SalaryYear } from '@/lib/salary-year'

function subscribe(notify: () => void) {
  const delay = SALARY_CHANGE_AT - Date.now()
  // 장시간 열어 둔 화면에서도 한국 시각 1월 1일 자정에 맞춰 전환한다.
  const timer = delay > 0 && delay < 2_147_483_647 ? window.setTimeout(notify, delay) : undefined
  document.addEventListener('visibilitychange', notify)
  return () => {
    window.clearTimeout(timer)
    document.removeEventListener('visibilitychange', notify)
  }
}

// 정적 HTML과 최초 수화에는 같은 기준을 적용하고 이후 기기 시간으로 동기화한다.
export function useSalaryYear(): SalaryYear {
  return useSyncExternalStore(subscribe, salaryYearAt, () => 2026 as const)
}
