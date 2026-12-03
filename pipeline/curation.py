#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""보조금 레이더 데이터 큐레이션 — 접수 상태·마감일 판정 공용 모듈.

수집기(collect_policies.py)와 기존 데이터 정리 스크립트(curate_existing.py),
정적 페이지 생성기(build_content.py)가 같은 기준을 쓰도록 한 곳에 모았다.

상태(status)
    open    접수 중인 기간 공고 (마감일 확인됨)
    always  상시 운영·상시 접수 서비스 (마감일 없음)
    unknown 마감일 미상 — 기관·공고문 확인 필요
    closed  접수 종료 (제목에 (종료)·(접수마감) 이 붙었거나 마감일이 지남)

마감일 추출은 두 단계다.
    1) 원본 API가 준 마감일 필드 (source='api')
    2) 본문(지원내용·요약)에서 신청기간 문장을 골라 뽑은 날짜 (source='text')
텍스트에서 뽑은 날짜는 '신청·접수·모집' 표현이 같은 줄에 있을 때만 인정하며,
범위를 벗어난 날짜(과거·2년 뒤 등)는 버린다.
"""
from __future__ import annotations

import re
from datetime import date

# 제목에 붙는 마감·종료 표시
CLOSED_TITLE_RE = re.compile(
    r"[\(\[]\s*(?:추가\s*모집\s*|2차\s*)?(?:접수\s*마감|모집\s*마감|마감|종료|접수\s*종료)\s*[\)\]]"
    r"|접수\s*마감|모집\s*종료|사업\s*종료"
)

_DATE = r"(20\d{2})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})\s*일?\.?"
_DATE_TAIL = r"(?:\s*\([월화수목금토일]\))?(?:\s*\d{1,2}\s*[:시](?:\s*\d{1,2}\s*분?)?)?"
_RANGE_RE = re.compile(_DATE + _DATE_TAIL + r"\s*(?:~|-|∼|부터|에서)\s*" + _DATE)
# '2026. 3. 30.(월) 10:00 ~ 4. 15.(수) 18:00' 처럼 끝 날짜에 연도가 생략된 경우
_RANGE_SHORT_RE = re.compile(
    _DATE + _DATE_TAIL + r"\s*(?:~|-|∼|부터|에서)\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})\s*일?"
)
_UNTIL_RE = re.compile(r"(?:~|-|∼)\s*" + _DATE)
_BY_RE = re.compile(_DATE + r"\s*(?:까지|마감|종료)")
_MONTHDAY_RE = re.compile(r"(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*(?:까지|마감|종료)")
_APPLY_HINT = re.compile(r"신청|접수|모집|공모|응모|기간")

ALWAYS_HINT = re.compile(r"상시|연중|수시\s*접수|상시\s*신청|연중\s*상시")
SOURCE_ALWAYS = {"bokjiro", "gov24"}


def _mk(year: int, month: int, day: int) -> date | None:
    try:
        return date(int(year), int(month), int(day))
    except ValueError:
        return None


def parse_date(value: object) -> date | None:
    text = str(value or "").strip()
    m = re.search(r"(20\d{2})\s*[.\-/년]?\s*(\d{1,2})\s*[.\-/월]?\s*(\d{1,2})", text)
    if not m:
        return None
    return _mk(m.group(1), m.group(2), m.group(3))


def _lines(text: str) -> list[str]:
    return [line.strip() for line in re.split(r"[\n\r○●•·\-–—]+", text or "") if line and line.strip()]


def deadline_from_text(*texts: str, today: date | None = None) -> tuple[date | None, str]:
    """신청기간 문장에서 마감일을 뽑는다. (날짜, 근거문장) 을 돌려준다."""
    today = today or date.today()
    floor = date(today.year - 1, 1, 1)
    ceil = date(today.year + 2, 12, 31)
    candidates: list[tuple[date, str]] = []
    for text in texts:
        for line in _lines(text):
            if len(line) > 200:
                line = line[:200]
            found: date | None = None
            m = _RANGE_RE.search(line)
            if m:
                found = _mk(m.group(4), m.group(5), m.group(6))
            if found is None:
                m = _RANGE_SHORT_RE.search(line)
                if m:
                    start_year = int(m.group(1))
                    found = _mk(start_year, m.group(4), m.group(5)) or _mk(start_year + 1, m.group(4), m.group(5))
            if found is None:
                m = _UNTIL_RE.search(line)
                if m:
                    found = _mk(m.group(1), m.group(2), m.group(3))
            if found is None:
                m = _BY_RE.search(line)
                if m:
                    found = _mk(m.group(1), m.group(2), m.group(3))
            if found is None:
                m = _MONTHDAY_RE.search(line)
                if m:
                    year = today.year
                    guess = _mk(year, m.group(1), m.group(2))
                    if guess and guess < today:
                        guess = _mk(year + 1, m.group(1), m.group(2))
                    found = guess
            if found is None:
                continue
            if not (floor <= found <= ceil):
                continue
            # '신청·접수·모집' 문맥이 있는 줄만 인정한다 (사업기간·행사일 오인 방지)
            if not _APPLY_HINT.search(line):
                continue
            candidates.append((found, line))
    if not candidates:
        return None, ""
    # 마감일은 범위의 끝이므로 가장 늦은 날짜를 쓴다.
    candidates.sort(key=lambda pair: pair[0])
    return candidates[-1]


def title_says_closed(title: str) -> bool:
    return bool(CLOSED_TITLE_RE.search(title or ""))


def decide(item: dict, today: date) -> dict:
    """공고 하나의 상태를 판정해 item 에 반영하고 요약 dict 를 돌려준다."""
    title = str(item.get("title") or "")
    source = str(item.get("source") or "")
    deadline = parse_date(item.get("deadline"))
    source_kind = "api" if deadline else ""
    if deadline and item.get("deadline_source") == "text":
        source_kind = "text"  # 이미 본문에서 뽑아 둔 값 — 재실행해도 근거를 유지한다

    # 3년 넘게 남은 '마감일'은 접수 마감이 아니라 사업 운영기간으로 보고, 본문에서 실제 접수기간을 다시 찾는다.
    if deadline is not None and (deadline - today).days > 900:
        item["program_end"] = deadline.isoformat()
        deadline = None

    if deadline is None:
        deadline, evidence = deadline_from_text(
            str(item.get("support") or ""), str(item.get("summary") or ""), title, today=today
        )
        if deadline is not None:
            source_kind = "text"
            item["deadline_evidence"] = evidence[:120]

    if deadline is not None:
        item["deadline"] = deadline.isoformat()
        item["dday"] = (deadline - today).days
        if source_kind == "text":
            item["deadline_est"] = True
        else:
            item.pop("deadline_est", None)
        # 제목에 (종료)·(접수 마감)이 붙은 공고는 기관이 스스로 마감을 표시한 것으로 본다.
        # 마감일 필드가 남아 있어도 접수는 끝난 상태이므로 노출하지 않는다.
        if title_says_closed(title) or (deadline - today).days < 0:
            status = "closed"
        else:
            status = "open"
        item["deadline_source"] = source_kind
    else:
        item.pop("deadline", None)
        item.pop("dday", None)
        item.pop("deadline_source", None)
        if title_says_closed(title):
            status = "closed"
        elif ALWAYS_HINT.search(f"{item.get('summary') or ''} {item.get('support') or ''}"):
            status = "always"
        elif item.get("is_always") and source in SOURCE_ALWAYS:
            status = "always"
        else:
            status = "unknown"

    item["status"] = status
    if status in ("open", "always"):
        item["is_always"] = status == "always"
    else:
        item.pop("is_always", None)
    if status == "closed":
        item.pop("is_always", None)
    return {"status": status, "deadline_source": source_kind}


STATUS_LABELS = {
    "open": "접수 중",
    "always": "상시 서비스",
    "unknown": "마감일 미상·기관 확인",
    "closed": "접수 종료",
}


def apply_curation(items: list[dict], today: date) -> dict:
    from collections import Counter

    counts: Counter[str] = Counter()
    for item in items:
        if not isinstance(item, dict):
            continue
        info = decide(item, today)
        counts[info["status"]] += 1
    return dict(counts)


def is_active(item: dict) -> bool:
    """목록·정적 페이지에 노출할 공고인지 (종료 제외)."""
    return item.get("status") != "closed"


if __name__ == "__main__":  # 간단 확인용
    import json
    import sys
    from pathlib import Path

    path = Path(__file__).resolve().parent.parent / "public" / "data" / "policies.json"
    rows = json.loads(path.read_text(encoding="utf-8"))
    print(apply_curation(rows, date.today()))
    sys.exit(0)
