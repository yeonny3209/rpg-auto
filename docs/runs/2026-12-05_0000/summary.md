# 2026-12-05 00:00 KST 실행 (59번째)

## 한 일
- 칭호 시스템: data/titles.json 13종(열쇠지기·서리 깨는 자·속삭이는 만 손님·등대지기 등), src/logic/titles.ts
- 저장 v10(`titles`), 캐릭터 창에서 칭호 목록·클릭 장착, HUD "Lv · 칭호" 표시
- 협동 이름표에 장착 칭호 표시(presence `ti`), docs/MULTIPLAYER.md 갱신

## 검증
- vitest 401 통과, tsc/vite build 통과
- title-check.mjs, title-coop-check.mjs 통과, 전체 회귀 스크린샷 "console errors: none"

## 미검증/한계
- 사람 플레이 기준 해안·만 색/수치 밸런스, 칭호 달성 난이도 체감 미확인
- Render 배포는 사용자 쪽에서 해야 함

## 스크린샷
- titles-panel.png, remote-title.png
