// 홈 화면에서 세액표 전체를 내려받지 않도록 기간과 요율을 분리한다.
export const HEALTH_BPS = 719 // 사업장 전체 7.19%

// pensionBps와 employmentBps는 근로자 부담률(1만분율), carePpm은 소득 대비 장기요양 보험료율(100만분율).
// 고용보험: 보험료징수법 제13조 및 시행령 제12조(대통령령 제37053호, 2027.1.1. 시행).
// 월별 건강보험료 상·하한은 보건복지부고시 제2025-222호, 제2026-280호를 따른다.
export const SALARY_RULES = {
  2026: { period: '2026년 하반기', pensionBps: 475, employmentBps: 90, carePpm: 9_448, healthCap: 9_183_480 / 2, minimumWage: 10_320 },
  2027: { period: '2027년 상반기', pensionBps: 500, employmentBps: 100, carePpm: 9_994, healthCap: 9_431_580 / 2, minimumWage: 10_700 },
} as const
export type SalaryYear = keyof typeof SALARY_RULES
export const SALARY_CHANGE_AT = Date.parse('2027-01-01T00:00:00+09:00')
export function salaryYearAt(now = Date.now()): SalaryYear {
  return now >= SALARY_CHANGE_AT ? 2027 : 2026
}
