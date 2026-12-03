import type { Meta, Policy } from './types'

const DATA_BASE = import.meta.env.BASE_URL || './'

type DetailBucket = Record<string, { support?: string; documents?: string }>

let policiesPromise: Promise<Policy[]> | null = null
let metaPromise: Promise<Meta | null> | null = null

/** 상세(지원 내용·서류) 샤드 캐시 — 한 번 받은 샤드는 다시 요청하지 않는다. */
const detailCache = new Map<number, Promise<DetailBucket>>()

const EMPTY_BUCKET: DetailBucket = {}

function dataUrl(file: string): string {
  const base = DATA_BASE.endsWith('/') ? DATA_BASE : `${DATA_BASE}/`
  return `${base}data/${file}`
}

function versioned(url: string): string {
  // 배포 버전을 붙여 브라우저 HTTP 캐시를 안전하게 재사용한다(데이터가 바뀌면 새로 받는다).
  const stamp = import.meta.env.VITE_APP_VERSION ?? ''
  return stamp ? `${url}?v=${encodeURIComponent(stamp)}` : url
}

/**
 * 목록·매칭용 경량 인덱스(data/index.json)를 먼저 읽는다.
 * 지원 내용·서류 원문은 빠져 있어 첫 로드 용량이 줄고, 상세를 열 때 loadPolicyDetail 로 받는다.
 * 경량 인덱스가 없는 배포에서는 기존 policies.json 으로 대체한다.
 */
export async function loadPolicies(): Promise<Policy[]> {
  if (!policiesPromise) {
    policiesPromise = fetch(versioned(dataUrl('index.json')))
      .then(async (res) => {
        if (res.ok) return (await res.json()) as Policy[]
        const fallback = await fetch(versioned(dataUrl('policies.json')))
        if (!fallback.ok) throw new Error(`policies.json ${fallback.status}`)
        return (await fallback.json()) as Policy[]
      })
      .then((rows) => (Array.isArray(rows) ? rows : []))
      .catch((error) => {
        policiesPromise = null
        throw error
      })
  }
  return policiesPromise
}

/** 공고 상세(지원 내용·제출 서류) 샤드를 지연 로드한다. 없으면 null. */
export async function loadPolicyDetail(policy: Policy): Promise<Partial<Policy> | null> {
  const shard = policy.d
  if (typeof shard !== 'number') return null
  let bucket = detailCache.get(shard)
  if (!bucket) {
    const file = `detail/${String(shard).padStart(2, '0')}.json`
    bucket = fetch(versioned(dataUrl(file)))
      .then(async (res) => (res.ok ? ((await res.json()) as DetailBucket) : EMPTY_BUCKET))
      .catch(() => EMPTY_BUCKET)
    detailCache.set(shard, bucket)
  }
  const rows = await bucket
  const hit = rows[policy.id]
  if (!hit) return null
  return { support: hit.support, documents: hit.documents }
}

export async function loadMeta(): Promise<Meta | null> {
  if (!metaPromise) {
    metaPromise = fetch(versioned(dataUrl('meta.json')))
      .then((res) => (res.ok ? (res.json() as Promise<Meta>) : null))
      .catch(() => null)
  }
  return metaPromise
}

export function formatDate(value?: string | null): string {
  if (!value) return ''
  const [y, m, d] = value.split('-')
  if (!y || !m || !d) return value
  return `${Number(y)}.${Number(m)}.${Number(d)}`
}

export function ddayText(policy: Policy): string {
  if (typeof policy.dday === 'number') {
    if (policy.dday < 0) return '마감'
    if (policy.dday === 0) return '오늘 마감'
    return `D-${policy.dday}`
  }
  if (policy.status === 'always') return '상시 서비스'
  if (policy.status === 'unknown') return '기관 확인'
  return policy.is_always === false ? '기간 확인' : '상시'
}

export function deadlineText(policy: Policy): string {
  if (policy.deadline) return `~ ${formatDate(policy.deadline)}`
  if (policy.status === 'always') return '상시 운영'
  if (policy.status === 'unknown') return '마감일 미상'
  return '상시 모집'
}

export function relativeUpdated(iso?: string | null): string {
  if (!iso) return ''
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return ''
  const diffMin = Math.max(0, Math.round((Date.now() - then) / 60000))
  if (diffMin < 1) return '방금 업데이트'
  if (diffMin < 60) return `${diffMin}분 전 업데이트`
  const diffHour = Math.round(diffMin / 60)
  if (diffHour < 24) return `${diffHour}시간 전 업데이트`
  const diffDay = Math.round(diffHour / 24)
  return `${diffDay}일 전 업데이트`
}
