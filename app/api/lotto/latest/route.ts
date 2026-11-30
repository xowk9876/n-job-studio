import { NextResponse } from 'next/server'

import { fetchLatestRound } from '@/lib/lotto/dhlottery'
import { getSnapshotRound, SNAPSHOT_LATEST_ROUND } from '@/lib/lotto/history'
import { checkRateLimit, getClientKey } from '@/lib/lotto/rate-limit'
import { nextRegularDraw } from '@/lib/lotto/schedule'

/**
 * 최신 회차 당첨번호.
 *
 * 동행복권 실시간 조회를 우선하고, 외부 장애 시에는 저장소에 커밋된 정적 스냅샷으로
 * 폴백해 페이지가 빈 화면이 되지 않도록 한다. 두 경로 모두 실패하면 502를 반환한다.
 */

export const dynamic = 'force-dynamic'

const RATE_LIMIT = 60
const RATE_WINDOW_MS = 60_000
const PUBLISH_GRACE_MS = 30 * 60_000

export async function GET(request: Request) {
  const { allowed, retryAfterSeconds } = checkRateLimit(
    `lotto-latest:${getClientKey(request)}`,
    RATE_LIMIT,
    RATE_WINDOW_MS,
  )
  if (!allowed) {
    return NextResponse.json(
      { error: '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.' },
      { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': String(retryAfterSeconds) } },
    )
  }

  const refresh = new URL(request.url).searchParams.get('refresh') === '1'
  let live = await fetchLatestRound(refresh ? 0 : 300)
  // 정규 방송 시각은 재조회 기준일 뿐이다. 공식 응답으로 확인된 회차만 사용한다.
  const expectedRound = nextRegularDraw(Date.now() - PUBLISH_GRACE_MS).round - 1
  if (!refresh && (!live || live.round < Math.max(expectedRound, SNAPSHOT_LATEST_ROUND))) {
    const fresh = await fetchLatestRound(0)
    if (fresh && (!live || fresh.round >= live.round)) live = fresh
  }

  if (live && live.round >= SNAPSHOT_LATEST_ROUND) {
    return NextResponse.json(live, {
      headers: { 'Cache-Control': 'no-store' },
    })
  }

  const snapshot = getSnapshotRound(SNAPSHOT_LATEST_ROUND)
  if (snapshot) {
    return NextResponse.json(snapshot, {
      headers: { 'Cache-Control': 'no-store' },
    })
  }

  return NextResponse.json(
    { error: '당첨번호를 조회할 수 없습니다.' },
    { status: 502, headers: { 'Cache-Control': 'no-store' } },
  )
}
