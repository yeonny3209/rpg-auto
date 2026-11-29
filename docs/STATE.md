# 현재 상태

마지막 실행: 2026-11-29 15:00 KST (15번째 실행) — 상세: `docs/runs/2026-11-29_1500/summary.md`

## 완료된 것
- 기획 문서 3종, 프로젝트 뼈대, 테스트·스크린샷 스크립트
- ROADMAP M0·M1 전부, M2 전부(클래스 3종, 잔불 게이지·스킬, 인벤토리·장비·저장), M3 전부(M3-2·M3-9 포함), M4-1~M4-6, M5-1, M5-2, M5-3, M6 전부(M6-1~M6-4), M7-1, M7-3(기본)
- 이번 실행(15시): 모델링 — 플레이어(사람 모양+걷기)·NPC 5명·마을 소품(village.ts)·봉화·숲 나무 3단·적 이동 흔들림
- 이전 실행(12시): M6-3 이번 주 균열, M6-4 회차(NG+, 저장 v9), 적 13종 개별 모델링(models.ts) — 사용자 요청: 모델은 직접 하나하나 제대로
- 이전 실행(09시): M6-1 재의 균열(rift.ts·균열지기 세라·아레나 emberRift·단계 1~100 스케일링·보상·기록), M6-2 열기 4종
- 이전 실행(06시): M7-1 설정 창, M7-3 터치 조작, 지역 특성(사막 열기)·지역별 지형 기복, 보스 파편 탄 다중 타깃
- 이전 실행(03시): M5-3 지역 3 유리 사막(적 3종·보스 유리 거상·재료·레시피·봉화·3장 퀘스트·의뢰·장식·통로 일반화)
- 이전 실행(00시): 숲 장식(발광 버섯·웅덩이)·통로 관문(forestDecor.ts), 보스 돌진 다중 타깃
- 이전 실행(21시): 숲 전용 재료·레시피·권장 레벨·숲 의뢰, 보스 전조 mirror
- 이전 실행(18시): M8-3 함께 사냥(적 담당 클라이언트, 시드 배치, 피격 전달, 기여자 보상, 접속자 피격 전달)
- 이전 실행(15시): 멀티플레이 M8-1(계정·서버 세이브·로그인 화면)·M8-2(접속자 표시·채팅·봉화 공유)
- 이전 실행(12시): 지역 2 가라앉은 숲(regions), 숲 적 3종·보스 늪의 어미, 2장 퀘스트, 봉화 빠른이동(T)
- 이전 실행(09시): 전문화 6갈래(저장 v8), 의뢰 게시판(경비대장 오르카), 아이템 SVG 아이콘, 상점 품절
- 이전 실행: 소모품·재료 가방(저장 v7), 물약(H), 대장장이 제작, 미니보스 재티 파수꾼(보스 일반화), 스킬 수련, 클래스 변경, 소품 배치+고목

## 코드 구조
- `src/logic/` — 렌더링 무관 로직 (테스트 대상): progression, combat, stamina, collision, poise, spawn, stats, items, embers, save(v8), classes, skills, quests, terrain, tutorial, boss, shop, darkness, enhance, bag, crafting, skillLevel, scatter, specs, bounty, regions, travel, settings, touch (+ src/game/forestDecor.ts, desertDecor.ts)
- `src/game/` — Three.js·DOM 쪽
  - `core.ts` 렌더러·씬·플레이어 상태·저장/불러오기·토스트/떠오르는 글자 (다른 모듈이 모두 여기서 가져감)
  - `player.ts` 입력 동작·공격·스킬 시전·피격/사망, `enemies.ts` 적 AI·투사체, `input.ts` 키/마우스
  - `sanctuary.ts` 봉화·잔불 각인·사망 흔적, `loot.ts` 바닥 전리품, `camera.ts` 추적·가림 처리
  - `hud.ts` HUD·미니맵·스킬바, `settings.ts` 설정 창, `touch.ts` 터치 UI, `panels.ts` 능력치/장비 창, `classSelect.ts` 시작 화면
  - `npcs.ts` 마을 NPC, `dialog.ts` 대화창(+거래·강화·제작·수련·클래스 변경 화면), `questflow.ts` 퀘스트 보고·보상·목록, `tutorial.ts` 안내 상자
  - `world.ts` 지형·장식, `beacons.ts`, `actors.ts`(메시), `fx.ts`, `sfx.ts`
  - `models.ts` 적 13종 손모델, `npcModels.ts` NPC 5명, `village.ts` 마을 소품, `rift.ts` 재의 균열 진행(웨이브·보상·HUD), `riftDecor.ts` 아레나 장식
- `src/main.ts` — 프레임 루프 + `window.__game` 디버그 핸들 (약 90줄)
- `data/*.json` — 밸런스·콘텐츠 수치 (progression, combat, enemies, items, world[지형 포함], classes, skills, quests, npcs, tutorial, bosses, shop, enhance, materials, recipes, skillLevels, specs, bounties, regions)

## 알려진 문제 / 미검증
- 멀티플레이: 실제 클라우드 배포 미검증, 5~10명 부하·지연 미검증, 서버는 중계만이라 치팅 가능, 보스는 담당 본인만 노림(docs/MULTIPLAYER.md)
- 실제 GPU 성능, 사람 손 조작감, 효과음은 미검증 (헤드리스 소프트웨어 렌더링으로만 확인). 헤드리스는 프레임이 느려 시간 의존 검증이 흔들릴 수 있음
- 스킬·클래스·보스·드롭·제작·수련 비용 수치는 모두 첫 값. 밸런스 테스트는 단순 모델(레벨5 ≈6분, 레벨8 ≈22분 추정)
- 사막(지역 3) 수치·분위기는 모두 첫 값, 거상 전투 체감 미검증. 터치 UI는 Chromium 에뮬레이션만 확인(실제 태블릿 미검증)
- 지역별 지형 기복을 키운 뒤 카메라·조작 불편은 사람 플레이 필요(data/regions.json relief로 조절)
- 보스 구역은 어둠이 짙어(받는 피해 약 +28%) 보스가 너무 셀 수 있음 — `data/world.json darkness`
- 상점 품절은 세션 한정(저장 안 됨, 새로고침하면 재고 복구). 아이콘은 종류별 단색 SVG(희귀도는 색)
- 지역 2(숲): 전투·보스 체감 미검증
- 적 모델: 사람 눈 평가 필요, 정지 포즈(애니메이션 없음), 어두운 지역에서 일부 윤곽이 안 읽힘
- NG+: 회차가 다른 사람과 함께 사냥하면 적 체력 표시 어긋남 가능
- 재의 균열: 난이도 곡선·보상은 첫 값(디버그 킬로만 돌파 검증). 방은 같은 아레나의 웨이브. 균열 적은 협동 동기화 안 됨. 기록은 로컬(`emberlands.rift`)

## 다음 실행이 할 일
-1. **모델링(사용자 요청, 계속)** — 남은 것: 직업별 무기 모양·이펙트 분화, 적 팔 부품 구동(다리는 완료), 마을 건물 세부. 확인은 `node scripts/models-sheet.mjs <폴더>`
0. **M8-4 남은 것** — 담당 인계 보간, 늦게 들어온 사람 시점 점검. 서버 변경은 tests/presence.test.ts + scripts/online-check.mjs에 시나리오 추가
1. 클라우드 배포 점검(사용자가 Fly.io 배포를 시도하면 막히는 곳 해결) — docs/MULTIPLAYER.md
2. 터치 모드 후속: 터치 기기 입력(로그인·채팅) 점검
3. 밸런스 재점검(사람 플레이 필요, 균열 단계별 시간 포함), M5-4 지역 4 얼어붙은 성채 / M6-3 주간 세계 보스
4. 전문화 스킬 연출·효과 구분, 의뢰 종류 추가


- 최근 실행(2026-11-30 06시): M5-5 재의 심연 + 엔딩 완료 → 메인 스토리(main1~17) 1부 완결. 다음: 성채/심연 보스 전용 연출, 무기 모양 분화, 밸런스·사람 플레이 검증.
