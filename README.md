# 잔불의 대지 (Emberlands)

웹 브라우저에서 돌아가는 3D 성장형 액션 RPG. AI가 기획부터 개발까지 자율로 진행하는 프로젝트다.

- 기획: [`docs/GDD.md`](docs/GDD.md) · 결정 기록: [`docs/DECISIONS.md`](docs/DECISIONS.md) · 로드맵: [`docs/ROADMAP.md`](docs/ROADMAP.md)
- 현재 상태: [`docs/STATE.md`](docs/STATE.md) · 실행별 기록과 스크린샷: [`docs/runs/`](docs/runs/)

## 실행 방법
Node.js 20 이상 필요.

```bash
npm install
npm run dev        # 개발 서버 → 브라우저에서 표시되는 주소(보통 http://localhost:5173) 열기
```

빌드해서 확인하려면:

```bash
npm run build
npm run preview    # http://localhost:4173
```

처음부터 다시 하려면 주소 뒤에 `?fresh`를 붙인다(저장은 브라우저 localStorage에 자동으로 됨). 테스트용: `?class=tracker`(선택 화면 건너뛰기), `?demo`(시작 지점 근처에 적 배치).

## 온라인 협동 (선택)
서버는 Node WebSocket 한 개(계정·세이브·접속자 위치·채팅·적 담당·파티 보스전·PvP·이모트 중계). 접속자끼리는 서로 공격할 수 있고(설정에서 끌 수 있음, 져도 잃는 것 없음), 무료 호스팅용으로 `UPSTASH_REDIS_REST_URL`·`UPSTASH_REDIS_REST_TOKEN`이 있으면 계정·세이브를 Upstash에 저장한다(`render.yaml`, docs/MULTIPLAYER.md). 로컬에서는:

```bash
npm run build && npm run server   # http://localhost:8080 에서 게임과 서버를 같이 제공 (PORT, DATA_DIR 환경변수)
```

게임 안 설정에서 접속하면 된다. 설정 창의 "세이브 코드 복사/불러오기"로 저장을 글자 한 줄로 옮길 수도 있다(기기 이동·서버 저장 유실 대비). 서버를 따로 띄우지 않으면 혼자 플레이(오프라인)로 동작한다. 클라우드 배포용 `Dockerfile`·`fly.toml`은 있지만 실제 배포는 해 본 적 없다. 균열 안의 적은 아직 동기화되지 않고 접속자 위치만 보인다.

## 배포
- `auto-dev`에 push하면 `.github/workflows/pages.yml`이 테스트·빌드 후 `gh-pages` 브랜치에 올린다(저장소 Settings → Pages에서 Branch를 `gh-pages`로). GitHub Pages는 서버가 없어서 온라인 협동은 안 된다.
- `dist/`를 그대로 어떤 정적 호스팅에 올려도 혼자 플레이는 된다(`vite.config.ts`의 `base: "./"`).

## 조작
| 키 | 동작 |
|---|---|
| WASD | 이동 (카메라 기준) |
| 좌클릭 / J | 공격 — 이어 누르면 3타 콤보(3타는 마무리 일격, 입력은 미리 눌러 둬도 이어진다) |
| 우클릭 / K 길게 | 강공격 차지 (놓으면 공격, 적 경직을 크게 깎음) |
| Space | 회피 구르기 (짧은 무적) |
| Tab | 가까운 적 고정 |
| Q / E, 휠클릭 드래그 | 카메라 회전 · 휠: 거리 |
| 1~4 | 클래스 스킬 (잔불 게이지 소모) |
| H | 물약 마시기 (재사용 8초) |
| T | 밝힌 봉화 곁에서 빠른이동(거리 비례 골드) |
| Enter | 채팅(온라인 접속 중) |
| F | 봉화 점화 / 쉬기 / 잔불 각인 · NPC 대화 |
| C | 능력치·칭호 창 (얻은 칭호를 눌러 선택: 이름 옆·협동 이름표에 표시, 경험치·골드·최대 HP·이동 속도 중 하나가 +2~4%) |
| B | 몬스터 도감 (처치할수록 정보가 열리고, 완성하면 그 몬스터에게 피해 +5%, 한 지역을 다 채우면 골드·경험치 +2%) |
| I | 장비·가방 창 |

## 개발 명령
```bash
npm test           # 로직 단위 테스트 (Vitest)
npm run typecheck  # 타입 검사
npm run build && node scripts/screenshot.mjs shots   # 헤드리스 브라우저로 플레이 장면 스크린샷 + 기능 검증
```

## 검증 스크립트 (`scripts/`, 빌드 후 실행, Playwright 필요)
`screenshot.mjs`(전체 회귀) · `models-sheet.mjs`(모델 시트: `<출력폴더> <id…>`, `player:<직업>`·`npc:<id>`) · `perf-check.mjs`(장소별 삼각형·draw call) · `village-check.mjs` · `patrol-check.mjs` · `walk-check.mjs` · `chatter-check.mjs` · `specfx-check.mjs` · `slash-check.mjs` · `nova-check.mjs` · `touch-check.mjs` · `acct-touch-check.mjs` · `online-check.mjs`·`boss-coop-check.mjs`·`rift-coop-check.mjs`·`handoff-check.mjs`(서버 필요, 2클라)

## 에셋
모든 그래픽은 코드로 만든 도형, 효과음은 WebAudio로 절차 생성한다. 외부 에셋 없음.
