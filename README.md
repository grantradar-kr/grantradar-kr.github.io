# 보조금 레이더 · GrantRadar KR — 배포 저장소

이 저장소는 **보조금 레이더**(https://grantradar-kr.github.io)의 **배포 전용 저장소**입니다.

- 서비스: https://grantradar-kr.github.io
- 실제로 서빙되는 파일은 **`site` 브랜치**에 있습니다(GitHub Pages → Deploy from a branch → `site` / root).
- 이 브랜치(`main`)에는 소스 코드가 없습니다. 수집 파이프라인·매칭 엔진·웹앱 소스·배포 워크플로는 **비공개 저장소**(`grantradar-kr/grantradar-src`)에서 관리됩니다.
- `site` 브랜치 내용은 비공개 저장소의 빌드 파이프라인이 하루 두 번(06:00·18:00 KST) 자동 생성·푸시합니다. **직접 수정하지 마세요** — 다음 배포에서 덮어써집니다.

문의: eldbs9180@gmail.com
