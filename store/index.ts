import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { inRange, MAX_RATE, mergeStoredInputs, migrateSalaryInputs } from '@/lib/input-validation'
import { emptyStockDraft, restoreStockDraft, type StockDraft } from '@/lib/stock'

function calculatorStorage<T>() {
  return createJSONStorage<T>(() => {
    const storage = window.localStorage
    // 할당량 초과 등으로 저장되지 않은 입력은 현재 탭에서만 보존한다.
    const unsaved = new Map<string, string | null>()
    function write(name: string, value: string | null) {
      try {
        if (value === null) storage.removeItem(name)
        else storage.setItem(name, value)
        unsaved.delete(name)
      } catch {
        unsaved.set(name, value)
      }
    }
    return {
      getItem: (name) => unsaved.has(name) ? unsaved.get(name) ?? null : storage.getItem(name),
      setItem: write,
      removeItem: (name) => write(name, null),
    }
  })
}

type StockStore = { draft: StockDraft; update: (patch: Partial<StockDraft>) => void }

export const useStockStore = create<StockStore>()(
  persist(
    (set) => ({
      draft: { ...emptyStockDraft },
      update: (patch) => set((state) => ({ draft: { ...state.draft, ...patch } })),
    }),
    {
      name: 'mf-stock', storage: calculatorStorage(), skipHydration: true,
      partialize: (state) => ({ draft: state.draft }),
      merge: (saved, current) => ({
        ...current,
        draft: restoreStockDraft(saved && typeof saved === 'object' && 'draft' in saved ? saved.draft : undefined),
      }),
    },
  ),
)

// ─── 연봉 계산기 ───────────────────────────────────────────────────────────
interface SalaryStore {
  annualSalary: number
  dependents: number
  children: number
  overtimeHours: number
  nightHours: number
  holidayHours: number
  holidayOver8Hours: number
  holidayReviewRequired: boolean
  mealAllowance: number
  transportAllowance: number
  set: (v: Partial<Omit<SalaryStore, 'set'>>) => void
}
export const useSalaryStore = create<SalaryStore>()(
  persist(
    (set) => ({
      annualSalary: 40_000_000,
      dependents: 1,
      children: 0,
      overtimeHours: 0,
      nightHours: 0,
      holidayHours: 0,
      holidayOver8Hours: 0,
      holidayReviewRequired: false,
      mealAllowance: 200_000,
      transportAllowance: 0,
      set: (v) => set((s) => ({ ...s, ...v })),
    }),
    {
      name: 'mf-salary',
      storage: calculatorStorage(),
      skipHydration: true,
      version: 2,
      migrate: migrateSalaryInputs,
      merge: mergeStoredInputs,
    }
  )
)

// ─── 대출 계산기 ───────────────────────────────────────────────────────────
import { STRESS_DSR_RATES, type RepaymentType } from '@/lib/mortgage'
interface MortgageStore {
  principal: number
  annualRate: number
  years: number
  type: RepaymentType
  dsrIncome: number
  dsrExistingDebt: number
  dsrCap: number
  dsrStress: number
  set: (v: Partial<Omit<MortgageStore, 'set'>>) => void
}
export const useMortgageStore = create<MortgageStore>()(
  persist(
    (set) => ({
      principal: 300_000_000,
      annualRate: 3.5,
      years: 30,
      type: 'equal-payment' as RepaymentType,
      dsrIncome: 60_000_000,
      dsrExistingDebt: 0,
      dsrCap: 40,
      dsrStress: STRESS_DSR_RATES.metroMortgage as number,
      set: (v) => set((s) => ({ ...s, ...v })),
    }),
    {
      name: 'mf-mortgage',
      storage: calculatorStorage(),
      merge: mergeStoredInputs,
      skipHydration: true,
      version: 1,
    }
  )
)

// ─── 퇴직금 계산기 ────────────────────────────────────────────────────────
interface SeveranceStore {
  avgMonthly3: number
  annualBonus: number
  annualLeavePay: number
  startDate: string
  endDate: string
  endDateCleared: boolean
  regularHourlyWage: number  // 통상시급 (선택, 0이면 미적용)
  set: (v: Partial<Omit<SeveranceStore, 'set'>>) => void
}
export const useSeveranceStore = create<SeveranceStore>()(
  persist(
    (set) => ({
      avgMonthly3: 3_500_000,
      annualBonus: 0,
      annualLeavePay: 0,
      startDate: '2020-01-01',
      // 자동 날짜는 고정 저장하지 않는다. 직접 삭제한 날짜만 빈칸으로 복원한다.
      endDate: '',
      endDateCleared: false,
      regularHourlyWage: 0,
      set: (v) => set((s) => ({ ...s, ...v })),
    }),
    {
      name: 'mf-severance',
      storage: calculatorStorage(),
      merge: mergeStoredInputs,
      skipHydration: true,
      version: 1,
    }
  )
)

// ─── 적금/예금 계산기 ─────────────────────────────────────────────────────
import type { SavingsType, InterestType } from '@/lib/savings'
interface SavingsStore {
  type: SavingsType
  amount: number
  otherProductAmount: number
  annualRate: number
  months: number
  interestType: InterestType
  set: (v: Partial<Omit<SavingsStore, 'set'>>) => void
}
export const useSavingsStore = create<SavingsStore>()(
  persist(
    (set) => ({
      type: 'savings' as SavingsType,
      amount: 500_000,
      otherProductAmount: 500_000,
      annualRate: 3.5,
      months: 12,
      interestType: 'simple' as InterestType,
      // 현재 상품의 amount는 기존 저장값을 그대로 사용한다. 상품 전환 시에만 두 금액을 바꾼다.
      set: (v) => set(s => v.type && v.type !== s.type
        ? { ...v, amount: v.amount ?? s.otherProductAmount, otherProductAmount: s.amount }
        : v),
    }),
    {
      name: 'mf-savings',
      storage: calculatorStorage(),
      merge: mergeStoredInputs,
      skipHydration: true,
      version: 1,
    }
  )
)

// ─── 전월세 계산기 ────────────────────────────────────────────────────────
import type { ConversionDirection } from '@/lib/jeonse'
import { DEFAULT_CONVERSION_RATE } from '@/lib/jeonse'
interface JeonseStore {
  direction: ConversionDirection
  jeonsDeposit: number
  wolseDeposit: number
  currentWolse: number
  currentWolseDeposit: number
  conversionRate: number
  followOfficialRate: boolean
  marketPrice: number  // 매매 시세 (선택, 0이면 깡통전세 분석 미표시)
  set: (v: Partial<Omit<JeonseStore, 'set'>>) => void
}
export const useJeonseStore = create<JeonseStore>()(
  persist(
    (set) => ({
      direction: 'jeonse-to-wolse' as ConversionDirection,
      jeonsDeposit: 300_000_000,
      wolseDeposit: 50_000_000,
      currentWolse: 800_000,
      currentWolseDeposit: 50_000_000,
      conversionRate: DEFAULT_CONVERSION_RATE,
      followOfficialRate: true,
      marketPrice: 0,
      set: (v) => set((s) => ({ ...s, ...v })),
    }),
    {
      name: 'mf-jeonse',
      storage: calculatorStorage(),
      merge: (persisted, current) => {
        const restored = mergeStoredInputs(persisted, current)
        return restored.followOfficialRate ? { ...restored, conversionRate: DEFAULT_CONVERSION_RATE } : restored
      },
      skipHydration: true,
      version: 3,
      migrate: (persisted, version) => {
        if (!persisted || typeof persisted !== 'object') return {}
        const saved = persisted as Partial<JeonseStore>
        const rate = saved.conversionRate
        // v2는 직접 입력 여부를 저장하지 않았다. 유효한 저장값은 계약 조건일 수 있다.
        const followOfficialRate = typeof rate !== 'number' || !inRange(rate, 0.001, MAX_RATE)
          || (version < 2 && rate === 4.75)
        return { ...saved, followOfficialRate }
      },
    }
  )
)
