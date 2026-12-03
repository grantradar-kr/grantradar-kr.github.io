#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""기존 public/data/policies.json 에 큐레이션(상태·마감일 보강)을 적용한다.

    python3 pipeline/curate_existing.py            # 적용
    python3 pipeline/curate_existing.py --dry-run   # 결과만 확인

수집기를 다시 돌리지 않아도 오늘 기준으로 상태를 맞출 때 쓴다.
종료(closed)로 판정된 공고는 목록에서 빠지고, meta.json 집계도 갱신한다.
"""
from __future__ import annotations

import argparse
import json
import shutil
import sys
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from curation import STATUS_LABELS, apply_curation, parse_date  # noqa: E402

APP = Path(__file__).resolve().parent.parent
DATA = APP / "public" / "data"
KST = timezone(timedelta(hours=9))


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    today = datetime.now(KST).date()
    path = DATA / "policies.json"
    meta_path = DATA / "meta.json"
    rows = json.loads(path.read_text(encoding="utf-8"))
    original_total = len(rows)

    # 1) 마감일 재계산 + 상태 판정
    counts = apply_curation(rows, today)
    kept = [it for it in rows if it.get("status") != "closed"]
    dropped = original_total - len(kept)

    by_status = Counter(str(it.get("status")) for it in kept)
    estimated = sum(1 for it in kept if it.get("deadline_est"))
    from_text = sum(1 for it in kept if it.get("deadline_source") == "text")

    print(f"기준일 {today} · 전체 {original_total:,}건")
    print(f"  상태 분포(정리 전): {counts}")
    print(f"  접수 종료 제외: {dropped:,}건 → 남은 {len(kept):,}건")
    print(f"  상태 분포(노출): {dict(by_status)}  (라벨: {', '.join(STATUS_LABELS.values())})")
    print(f"  마감일 보유: {sum(1 for it in kept if it.get('deadline')):,}건 중 본문 추출 {from_text:,}건")
    print(f"  본문 추출 표시(deadline_est): {estimated:,}건")

    if args.dry_run:
        return 0

    backup = APP / "pipeline" / ".cache" / f"policies_backup_{datetime.now(KST):%Y%m%d_%H%M%S}.json"
    backup.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(path, backup)

    path.write_text(json.dumps(kept, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    meta = json.loads(meta_path.read_text(encoding="utf-8")) if meta_path.exists() else {}
    meta["curated_at"] = datetime.now(KST).isoformat(timespec="seconds")
    meta["total"] = len(kept)
    meta["closed_filtered"] = dropped
    counts_meta = meta.setdefault("counts", {})
    counts_meta["always"] = sum(1 for it in kept if it.get("is_always"))
    counts_meta["with_deadline"] = sum(1 for it in kept if it.get("deadline"))
    counts_meta["status"] = dict(by_status)
    counts_meta["urgent7"] = sum(
        1 for it in kept if isinstance(it.get("dday"), int) and 0 <= it["dday"] <= 7
    )
    meta["data_bytes"] = path.stat().st_size
    meta_path.write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"  저장 완료 — {path.relative_to(APP)} ({path.stat().st_size / 1048576:.2f} MB), 백업 {backup.name}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
