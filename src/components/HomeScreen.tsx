import { useMemo, useState } from 'react'
import PolicyCard from './PolicyCard'
import AdSlot from './AdSlot'
import GuideTeaser from './GuideTeaser'
import { DOMAINS } from '../lib/labels'
import { filterScored, sortScored, summarize, type SortKey } from '../lib/matcher'
import type { DomainKey, Meta, Profile, ScoredPolicy, Verdict } from '../lib/types'
import { profileSummary } from '../lib/matcher'
import type { CalcKey } from './CalculatorsScreen'

interface Props {
  scored: ScoredPolicy[]
  meta: Meta | null
  profile: Profile
  savedIds: Set<string>
  loading: boolean
  onOpenPolicy: (policyId: string) => void
  onToggleSave: (policyId: string) => void
  onEditProfile: () => void
  onOpenGuides: () => void
  onOpenGuide: (slug: string) => void
  onOpenCalculator: () => void
  onOpenCalculatorKey: (key: CalcKey) => void
}

const VERDICT_TABS: { key: Verdict | 'all'; label: string }[] = [
  { key: 'all', label: '전체' },
  { key: 'perfect', label: '완벽 일치' },
  { key: 'check', label: '조건 확인' },
]

export default function HomeScreen({
  scored,
  meta,
  profile,
  savedIds,
  loading,
  onOpenPolicy,
  onToggleSave,
  onEditProfile,
  onOpenGuides,
  onOpenGuide,
  onOpenCalculator,
  onOpenCalculatorKey,
}: Props) {
  const [query, setQuery] = useState('')
  const [verdict, setVerdict] = useState<Verdict | 'all'>('all')
  const [domain, setDomain] = useState<DomainKey | 'all'>('all')
  const [onlyUrgent, setOnlyUrgent] = useState(false)
  const [sort, setSort] = useState<SortKey>('match')
  const [visible, setVisible] = useState(24)

  // 연말정산 시즌(11~12월)에만 12월 31일까지 남은 일수를 보여 준다.
  const keepDday = useMemo(() => {
    const now = new Date()
    if (now.getMonth() < 10) return null
    const end = new Date(now.getFullYear(), 11, 31)
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    return Math.max(0, Math.round((end.getTime() - today.getTime()) / 86400000))
  }, [])

  const stats = useMemo(() => summarize(scored), [scored])

  const results = useMemo(() => {
    const filtered = filterScored(scored, {
      query,
      domains: domain === 'all' ? [] : [domain],
      verdicts: verdict === 'all' ? [] : [verdict],
      onlyUrgent,
    })
    return sortScored(filtered, sort)
  }, [scored, query, domain, verdict, onlyUrgent, sort])

  const shown = results.slice(0, visible)
  const summaryChips = profileSummary(profile).slice(0, 6)

  return (
    <div className="space-y-4">
      {/* 히어로 */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-800 via-brand-700 to-brand-600 px-5 py-5 text-white shadow-card">
        <div className="pointer-events-none absolute -right-10 -top-16 h-52 w-52 rounded-full border border-white/15" />
        <div className="pointer-events-none absolute -right-4 -top-10 h-32 w-32 rounded-full border border-white/10" />
        <p className="text-[11.5px] font-bold uppercase tracking-[0.18em] text-brand-100">매일 2회 업데이트 · 06:00 · 18:00</p>
        <h1 className="mt-1.5 text-[21px] font-extrabold leading-snug tracking-tight">
          {profile.done ? '내 조건에 맞는 보조금을 찾았어요' : '내가 받을 수 있는 보조금, 30초면 찾습니다'}
        </h1>
        <p className="mt-1 text-[12.5px] leading-relaxed text-brand-50/90">
          온통청년 · 복지로 · 기업마당 · K-Startup 공고 {meta ? meta.total.toLocaleString() : '—'}건을 지금 내 조건과 비교했어요.
        </p>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="rounded-2xl bg-white/10 px-3 py-2.5 ring-1 ring-white/15">
            <p className="text-[19px] font-black leading-none">{loading ? '—' : stats.perfect.toLocaleString()}</p>
            <p className="mt-1 text-[10.5px] font-semibold text-brand-50/80">완벽 일치</p>
          </div>
          <div className="rounded-2xl bg-white/10 px-3 py-2.5 ring-1 ring-white/15">
            <p className="text-[19px] font-black leading-none">{loading ? '—' : stats.check.toLocaleString()}</p>
            <p className="mt-1 text-[10.5px] font-semibold text-brand-50/80">조건 확인 필요</p>
          </div>
          <div className="rounded-2xl bg-white/10 px-3 py-2.5 ring-1 ring-white/15">
            <p className="text-[19px] font-black leading-none">{loading ? '—' : stats.urgent.toLocaleString()}</p>
            <p className="mt-1 text-[10.5px] font-semibold text-brand-50/80">마감 임박(D-7)</p>
          </div>
        </div>

        <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
          {summaryChips.length > 0 ? (
            summaryChips.map((chip) => (
              <span key={chip} className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white/90">
                {chip}
              </span>
            ))
          ) : (
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white/90">조건 미설정</span>
          )}
          <button
            type="button"
            onClick={onEditProfile}
            className="ml-auto rounded-full bg-white px-3 py-1.5 text-[11.5px] font-extrabold text-brand-800 transition hover:bg-brand-50"
          >
            조건 수정
          </button>
        </div>
      </section>

      {/* 2026 연말정산 시즌 배너 */}
      <section className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 via-white to-brand-50/60 px-4 py-3.5">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-amber-700">2026 연말정산 시즌</p>
          <span className="shrink-0 rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-extrabold text-amber-700">
            {keepDday === null ? '시즌' : `D-${keepDday}`}
          </span>
        </div>
        <h2 className="mt-1 text-[14px] font-extrabold leading-snug text-ink-900">
          🎄 연말정산 절세 시뮬레이터 &amp; 12월 막판 체크리스트
        </h2>
        <p className="mt-1 text-[11.5px] leading-relaxed text-ink-500">
          연금저축·IRP 납입과 고향사랑기부, 카드 결제수단 전환은 12월 31일이 마감입니다. 내 총급여로 얼마가 줄어드는지 먼저 계산해
          보세요.
        </p>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onOpenCalculatorKey('year-end-tax')}
            className="rounded-full bg-ink-900 px-3.5 py-1.5 text-[11.5px] font-extrabold text-white transition hover:bg-ink-800"
          >
            절세 시뮬레이터 →
          </button>
          <button
            type="button"
            onClick={() => onOpenGuide('year-end-tax-checklist')}
            className="rounded-full bg-white px-3.5 py-1.5 text-[11.5px] font-bold text-ink-700 ring-1 ring-amber-200 transition hover:bg-amber-50"
          >
            12월 체크리스트
          </button>
        </div>
      </section>

      {/* 검색 */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <svg
            viewBox="0 0 24 24"
            width="17"
            height="17"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-300"
          >
            <circle cx="11" cy="11" r="6.5" />
            <path d="m16 16 4 4" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setVisible(24)
            }}
            placeholder="예: 월세, 한부모, 예술인, 전세자금, 다자녀"
            className="w-full rounded-2xl border border-slate-200 bg-white py-3 pl-9 pr-3 text-[13.5px] font-medium outline-none transition placeholder:text-ink-300 focus:border-brand-500"
          />
        </div>
        <select
          value={sort}
          onChange={(event) => setSort(event.target.value as SortKey)}
          className="rounded-2xl border border-slate-200 bg-white px-3 text-[12.5px] font-bold text-ink-600 outline-none focus:border-brand-500"
          aria-label="정렬"
        >
          <option value="match">추천순</option>
          <option value="deadline">마감 임박순</option>
          <option value="recent">최신 등록순</option>
        </select>
      </div>

      {/* 판정 탭 */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {VERDICT_TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              setVerdict(tab.key as Verdict | 'all')
              setVisible(24)
            }}
            className={`chip shrink-0 ${verdict === tab.key ? 'chip-active' : 'chip-idle'}`}
          >
            {tab.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => {
            setOnlyUrgent((v) => !v)
            setVisible(24)
          }}
          className={`chip shrink-0 ${onlyUrgent ? 'bg-rose-500 text-white ring-rose-500' : 'chip-idle'}`}
        >
          🔥 마감 임박
        </button>
      </div>

      {/* 분야 */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => {
            setDomain('all')
            setVisible(24)
          }}
          className={`chip shrink-0 ${domain === 'all' ? 'chip-active' : 'chip-idle'}`}
        >
          전체 분야
        </button>
        {DOMAINS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              setDomain(item.key as DomainKey)
              setVisible(24)
            }}
            className={`chip shrink-0 ${domain === item.key ? 'chip-active' : 'chip-idle'}`}
          >
            {item.emoji} {item.short}
          </button>
        ))}
      </div>

      {/* 모의계산기 퀵카드 */}
      <section className="rounded-2xl border border-brand-100 bg-brand-50/60 px-4 py-3">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-brand-700">Calculators</p>
            <h2 className="mt-0.5 text-[13.5px] font-extrabold text-ink-900">내 숫자로 먼저 계산해 보세요</h2>
          </div>
          <button
            type="button"
            onClick={onOpenCalculator}
            className="shrink-0 text-[11.5px] font-bold text-brand-700 hover:underline"
          >
            계산기 5종 →
          </button>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-1.5">
          {[
            { emoji: '🎄', label: '연말정산 절세', key: 'year-end-tax' as CalcKey },
            { emoji: '📊', label: '중위소득 판정', key: 'median-income' as CalcKey },
            { emoji: '🧾', label: '실업급여', key: 'unemployment-benefit' as CalcKey },
            { emoji: '💸', label: '근로장려금', key: 'eitc' as CalcKey },
            { emoji: '🏠', label: '월세 세액공제', key: 'monthly-rent' as CalcKey },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => onOpenCalculatorKey(item.key)}
              className="rounded-xl bg-white px-2 py-2.5 text-center ring-1 ring-brand-100 transition hover:bg-brand-50"
            >
              <span className="text-[16px]">{item.emoji}</span>
              <span className="mt-0.5 block text-[10.5px] font-bold leading-tight text-ink-700">{item.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* 목록 */}
      <GuideTeaser onOpenGuides={onOpenGuides} onOpenGuide={onOpenGuide} />

      <div className="flex items-baseline justify-between pt-1">
        <h2 className="text-[14px] font-extrabold text-ink-900">
          {profile.done ? '내 조건 추천' : '전체 보조금'}{' '}
          <span className="text-brand-700">{results.length.toLocaleString()}</span>
          <span className="text-[12px] font-semibold text-ink-300">건</span>
        </h2>
        <span className="text-[11.5px] font-medium text-ink-300">조건에 맞을수록 위에 표시됩니다</span>
      </div>

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="card p-4">
              <div className="skeleton h-3 w-24" />
              <div className="skeleton mt-3 h-4 w-full" />
              <div className="skeleton mt-2 h-4 w-3/4" />
              <div className="skeleton mt-3 h-3 w-1/2" />
            </div>
          ))}
        </div>
      ) : results.length === 0 ? (
        <div className="card px-5 py-10 text-center">
          <p className="text-[30px]">🔍</p>
          <p className="mt-2 text-[14px] font-bold text-ink-700">조건에 맞는 보조금이 없어요</p>
          <p className="mt-1 text-[12.5px] text-ink-400">검색어를 줄이거나 필터를 초기화해 보세요.</p>
          <button
            type="button"
            onClick={() => {
              setQuery('')
              setDomain('all')
              setVerdict('all')
              setOnlyUrgent(false)
            }}
            className="btn-soft mt-3"
          >
            필터 초기화
          </button>
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {shown.map((item, index) => (
              <div key={item.policy.id} className="contents">
                <PolicyCard
                  policy={item.policy}
                  judgement={item.judgement}
                  saved={savedIds.has(item.policy.id)}
                  onOpen={() => onOpenPolicy(item.policy.id)}
                  onToggleSave={() => onToggleSave(item.policy.id)}
                />
                {index === 5 || (index > 5 && (index - 5) % 14 === 0) ? (
                  <div className="sm:col-span-2 xl:col-span-3">
                    <AdSlot label="광고" />
                  </div>
                ) : null}
              </div>
            ))}
          </div>

          {visible < results.length ? (
            <button type="button" onClick={() => setVisible((v) => v + 24)} className="btn-ghost w-full">
              더 보기 ({results.length - visible}건 남음)
            </button>
          ) : (
            <p className="py-4 text-center text-[11.5px] text-ink-300">
              {results.length.toLocaleString()}건을 모두 확인했어요 · 데이터는 하루 2회 자동 갱신됩니다
            </p>
          )}
        </>
      )}
    </div>
  )
}
