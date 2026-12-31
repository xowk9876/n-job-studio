import { salaryYearAt } from '@/lib/salary-year'
import SalaryCalculator from './SalaryCalculator'

// 첫 HTML의 계산 기준도 정기적으로 갱신하고 열린 화면은 한국 자정에 전환한다.
export const revalidate = 3600

export default function SalaryPage() {
  return <SalaryCalculator initialYear={salaryYearAt()} />
}
