#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""IndexNow 즉시 색인 핑 — Bing·네이버·Yandex·Seznam 등 참여 엔진에 URL 변경을 알린다.

키 파일 {SITE}/{KEY}.txt 가 배포되어 있어야 한다(build_content.py 가 public/ 에 생성).
사용:
    python3 pipeline/indexnow_ping.py                # 핵심 URL 전체
    python3 pipeline/indexnow_ping.py --dry-run      # 전송 없이 URL만 확인
    python3 pipeline/indexnow_ping.py --urls A B     # 지정 URL만
"""
from __future__ import annotations

import argparse
import json
import sys
import urllib.error
import urllib.request

SITE = "https://grantradar-kr.github.io"
KEY = "b7f3e9c2a45d4f1e8c6a2b9d3e7f0c14"
ENDPOINT = "https://api.indexnow.org/indexnow"

CORE_URLS = [
    f"{SITE}/",
    f"{SITE}/calculators/",
    f"{SITE}/calculators/year-end-tax.html",
    f"{SITE}/calculators/monthly-rent.html",
    f"{SITE}/calculators/eitc.html",
    f"{SITE}/calculators/unemployment-benefit.html",
    f"{SITE}/calculators/median-income.html",
    f"{SITE}/guides/",
    f"{SITE}/guides/year-end-tax-checklist.html",
    f"{SITE}/guides/card-deduction-guide.html",
    f"{SITE}/guides/year-end-tax-refund.html",
    f"{SITE}/guides/monthly-rent-tax-credit.html",
    f"{SITE}/guides/energy-voucher-winter.html",
    f"{SITE}/guides/earned-income-tax-credit.html",
    f"{SITE}/guides/unemployment-benefit.html",
    f"{SITE}/guides/median-income.html",
    f"{SITE}/categories/",
]


def ping(urls: list[str], key_location: str, dry_run: bool) -> int:
    payload = {
        "host": SITE.split("//", 1)[1],
        "key": KEY,
        "keyLocation": key_location,
        "urlList": urls,
    }
    body = json.dumps(payload).encode("utf-8")
    print(f"URL {len(urls)}개 · keyLocation {key_location}")
    if dry_run:
        for url in urls:
            print("  ·", url)
        return 0
    request = urllib.request.Request(
        ENDPOINT,
        data=body,
        headers={"Content-Type": "application/json; charset=utf-8", "User-Agent": "GrantRadarKR-IndexNow/1.0"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            code = response.status
            text = response.read().decode("utf-8", "replace").strip()
    except urllib.error.HTTPError as error:
        code = error.code
        text = error.read().decode("utf-8", "replace").strip()
    except Exception as error:  # noqa: BLE001
        print(f"전송 실패: {error}")
        return 2
    print(f"HTTP {code} {text or '(본문 없음)'}")
    # 200/202 = 접수, 4xx = 키 파일·URL 형식 문제
    return 0 if code in (200, 202) else 1


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--urls", nargs="*", default=None)
    parser.add_argument("--from-sitemap", action="store_true", help="public/sitemap.xml 의 URL 전체를 전송")
    args = parser.parse_args()
    urls = args.urls or CORE_URLS
    if args.from_sitemap:
        import re
        from pathlib import Path

        sitemap = Path(__file__).resolve().parent.parent / "public" / "sitemap.xml"
        urls = re.findall(r"<loc>([^<]+)</loc>", sitemap.read_text(encoding="utf-8"))
    return ping(urls, f"{SITE}/{KEY}.txt", args.dry_run)


if __name__ == "__main__":
    sys.exit(main())
