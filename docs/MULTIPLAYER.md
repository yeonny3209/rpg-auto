# 멀티플레이 (M8)

## 구조
- `server/app.mjs` — HTTP: 계정(`/api/register|login|logout`), 서버 세이브(`/api/save`), `/api/ping`, 그리고 `dist/` 정적 서빙. 의존성 없음.
- `server/index.mjs` — 실행 진입점. 환경변수 `PORT`(기본 8080), `DATA_DIR`(기본 `./server-data`).
- 클라이언트 `src/game/account.ts` — 서버가 응답할 때만 "☁ 계정" 버튼이 보임(GitHub Pages에선 숨김 = 솔로).
- 세이브: localStorage가 1차, 로그인 중이면 5초 디바운스로 서버에 업로드. 로그인 시 **서버 세이브가 기준**이고 이 기기의 솔로 진행은 `emberlands.save.solo`로 백업된다.

## 내 컴퓨터에서 돌려 보기
```
npm ci
npm run build
npm run server        # http://localhost:8080
```
브라우저 두 개(또는 시크릿 창)에서 열어 가입/로그인해 보면 된다. 검증 스크립트: `node scripts/online-check.mjs shots`.

## 클라우드 배포 (Fly.io 예시) — 직접 해야 하는 부분
> 이 저장소의 자동 개발 환경은 외부 서비스에 접속할 수 없어서 아래 배포는 **아직 한 번도 실행해 보지 않았다**. 막히면 에러 메시지를 알려 줘.
> 다만 Dockerfile 실행 단계(`dist`+`server`+`npm ci --omit=dev --ignore-scripts` → `node server/index.mjs`)를 임시 폴더에서 그대로 흉내 내 봤고, `/api/ping`과 정적 `index.html`이 정상 응답했다(2026-11-30). 이미지 빌드·Fly 배포 자체는 미검증.
1. Fly.io 가입 + `flyctl` 설치 (결제 카드 등록이 필요함, 소규모는 월 몇 달러 이하).
2. `fly.toml`의 `app` 이름을 바꾼다.
3. `fly launch --no-deploy --copy-config` → 영구 볼륨 생성: `fly volumes create emberdata --size 1 --region nrt`
4. `fly deploy` → 나온 주소(`https://앱이름.fly.dev`)로 접속하면 게임과 계정이 같은 주소에서 돈다.
5. 친구들에게 그 주소를 공유.

**영구 볼륨이 필수다.** 임시 디스크만 쓰는 호스팅(예: Render 무료 플랜)은 재배포/재시작 때 `accounts.json`이 사라져 계정·세이브가 날아간다.

## Render(무료) + Upstash — 카드 없이 공개 서버 (직접 해야 하는 부분)
> 코드는 로컬에서 가짜 Upstash 서버로 검증했다(재시작 뒤에도 계정 유지, `tests/store.test.ts`). **실제 Render·Upstash 배포는 한 번도 실행해 보지 않았고, 두 서비스의 무료 한도·카드 필요 여부는 확인하지 못했다.** 가입 화면에서 직접 확인할 것.
- 저장소 선택(`server/store.mjs`): 환경변수 `UPSTASH_REDIS_REST_URL`과 `UPSTASH_REDIS_REST_TOKEN`이 **둘 다** 있으면 Upstash Redis(REST)에, 없으면 `DATA_DIR` 파일에 저장. 키는 `emberlands:accounts`, `emberlands:world`.
1. Upstash 가입 → Redis 데이터베이스 생성(지역은 가까운 곳) → 상세 화면의 **REST** 항목에서 `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` 복사.
2. Render 가입 → New → Web Service(또는 Blueprint) → GitHub의 `yeonny3209/rpg-auto` 연결, 브랜치 `auto-dev`(또는 합쳐 둔 브랜치), Runtime **Docker**, 플랜 **Free**. Blueprint를 쓰면 저장소의 `render.yaml`을 읽는다.
3. Environment에 위 두 값을 넣고 배포. 나온 `https://….onrender.com` 주소가 게임 + 서버다.
4. 한계: 무료 서버는 한동안 접속이 없으면 잠들고 다음 접속자가 첫 로딩에 오래 기다린다. 잠들면 실시간 연결이 끊기고 서버 메모리의 처치 횟수는 초기화된다(계정·세이브·봉화는 Upstash에 남음).

GitHub Pages 주소에서 쓰고 싶다면 `https://yeonny3209.github.io/rpg-auto/?server=https://앱이름.fly.dev` 로 한 번 열면 서버 주소를 기억한다(https/localhost 주소만 허용).

## PvP (전체 PvP, 구현됨)
- **규칙(사용자가 정함)**: 어디서든 접속자끼리 서로 공격할 수 있다. 피해는 PvP 전용(`data/pvp.json`): 방어 감쇠 후 `dmgMul`(0.25)을 곱하고 한 방은 최대 체력의 `perHitCap`(30%)까지. **져도 잔불·아이템·경험치를 잃지 않고** 봉화에서 `respawnSec`(2.5초) 뒤 일어난다. 이겨도 보상은 없다.
- **흐름**: 공격자의 `strike()`가 같은 사거리·각도 안의 접속자에게 `{t:"pvp",to,amount(원피해, 방어 무시),crit,heavy}`를 보낸다 → 서버가 맞은 사람에게만 `{t:"pvp",from,amount}`로 전달(초당 14회까지, 자기 자신·없는 사람은 무시) → 맞은 사람이 자기 방어력·구르기 무적을 적용해 피해를 입는다(`logic/pvp.ts`). 쓰러지면 `pvpkill`을 보내고 서버가 전원에게 `{t:"pvpkill",killer,victim}` 안내를 뿌린다.
- **치팅**: 서버는 중계만 하므로 조작된 클라이언트는 막지 못한다(지인용으로 합의).
- **주의**: 기본 공격·부채꼴·원형 스킬 모두 접속자를 맞힌다. 함께 사냥할 때 범위 스킬이 친구에게도 들어간다. 설정(⚙, O키)에서 **PvP를 끌 수 있다**(기본 켜짐): 끄면 내가 남을 못 때리고 남도 나를 못 때린다. 켜짐/꺼짐은 `pos`의 `pv`로 서버를 거쳐 모두에게 알려지고, 맞는 쪽도 한 번 더 확인한다.
- **이모트**: 인사(G)·절(B)·환호(V)·빙글(N)·경례(M)·앉기(U)·가리키기(Y)·춤(L) 또는 채팅창에 `/인사` 같은 명령(`/도움`으로 목록). 공격 모션 시스템을 그대로 써서(`em_*` 모션, 타격 없음) `mv` 메시지로 다른 접속자에게 보인다. 움직이거나 공격·스킬·회피하면 끊긴다. 데이터: `data/emotes.json`, 모션: `data/attackMotion.json`.
- **부활 보호·안내**: PvP로 쓰러진 뒤 부활하면 `data/pvp.json`의 `spawnProtectSec`(2초) 동안 피해를 받지 않는다(회피와 같은 무적 처리). 서버 접속 시 PvP가 켜져 있으면 안내 토스트가 한 번 뜬다.
- **전적·무기 표시**: 이번 접속의 처치/쓰러짐/연속 처치는 클라이언트가 `pvpkill` 방송으로 세어 설정 창에 보여 준다(저장 안 함, `logic/pvpRecord.ts`). 위치 메시지의 `wg`(0~4, 장착 무기 희귀도)로 다른 접속자 화면에서도 칼날 빛·보석·룬이 보인다(서버는 0~4로 자르기만). `wb`(0~7, 장착 무기 종류 번호)로 칼날 모양도 같이 보인다. `ti`(-1~99, 선택한 칭호 번호 = `data/titles.json` 순서, -1은 없음)는 이름표 위에 「칭호」로 표시된다 — 칭호는 순서가 곧 번호라 중간에 끼워 넣지 말고 뒤에 추가한다. 밀물/썰물은 서버 메시지 없이 같은 UTC 시계로 각자 계산한다(`logic/tide.ts`).
- 검증: `tests/pvp.test.ts`, `tests/presence.test.ts`, `scripts/pvp-check.mjs`(두 접속자: 피해 → 쓰러짐 → 잔불 유지 → 부활).

## 보안 메모
- 비밀번호는 scrypt(솔트)로 해시, 로그인 8회 실패 시 1분 차단, 세션 30일.
- 계정 복구/비밀번호 변경 기능은 없다(소규모 지인용). 필요하면 `accounts.json`을 직접 고친다.
- 서버는 세이브를 JSON 형식과 크기(200KB)만 검사한다. 즉 **클라이언트를 조작한 세이브를 막지 않는다** — 협동 게임이라 지금은 허용. 경쟁 요소가 생기면 서버 검증(M8-3)이 필요.

## 실시간 접속 (M8-2, 구현됨)
- `server/presence.mjs` — WebSocket `/ws?token=…`(로그인 토큰 필수). 최대 10명, 같은 계정이 다시 접속하면 이전 연결을 끊음.
- 클라→서버: `pos`(x,z,ry,cls,lv,hp — 변화가 있을 때 10Hz, 가만히 있어도 1초에 1번), `chat`(120자, 0.8초에 1번), `beacon`(내가 밝힌 봉화 id).
- 서버→클라: `hello`(내 이름·접속자·밝혀진 봉화), `snap`(바뀐 접속자 위치, 10Hz), `leave`, `chat`, `beacon`, `kicked`, `full`.
- 서버는 **중계만** 한다: 좌표는 ±400으로 자르고 값 형식만 검사. 밝힌 봉화는 `DATA_DIR/world.json`에 보존(전원이 공유).
- 클라 `src/game/net.ts` — 다른 접속자는 캡슐 + 이름표 + HP 막대. Enter로 채팅. 다른 사람이 밝힌 봉화는 내 월드에서도 켜지고 퀘스트 진행만 인정(경험치 없음). 접속 시 내가 밝힌 봉화는 서버에 알려 월드에 합쳐진다.
- 검증: `tests/presence.test.ts`, `scripts/online-check.mjs`(가입→저장→새 기기 이어하기→두 계정 위치/채팅/봉화 공유→로그아웃).

## 함께 사냥 (M8-3, 구현됨 — B안: 담당 클라이언트)
- **적 배치는 시드 고정**(`rng32(20241128)`)이라 모든 클라이언트가 같은 인덱스(0~999)를 갖는다. 리스폰 위치는 `(idx, kills)` 시드.
- **담당(owner)**: 적을 처음 어그로/타격한 클라이언트가 `claim {i}`로 담당이 되어 AI를 돌리고 `es`(100ms)로 위치·hp·상태를 스트리밍한다. 다른 접속자는 보간해서 보여 주는 mirror. 서버는 이미 담당이 있으면 claim을 무시한다. 평온(wander)으로 돌아가거나 접속이 끊기면 `free`.
- **타격**: 담당이 아닌 사람의 타격은 `hit {i,amount,broke}`로 담당에게만 전달된다. 담당은 기여자(contrib)에 넣는다.
- **처치**: 담당이 `kill {i,by[]}`를 알리면 서버가 접속 중인 이름만 걸러 전체에 중계, 기여한 사람은 모두 경험치·골드·전리품·퀘스트 진행을 받는다(전리품도 각자).
- **접속자 피격**: 담당의 AI는 가장 가까운 접속자를 노린다. 근접/돌진은 `phit {to,amount,enemy}`로 맞은 사람에게, 원거리 탄은 연출만 쏘고 도착 시각에 `phit`을 보낸다.
- **한계(알려진 것)**: 보스는 항상 담당 본인만 노리고(내려찍기·돌진·파편 탄은 닿은 다른 접속자도 맞힘), 보스 내려찍기 전조는 mirror에도 보이나 돌진·탄 전조는 없다. 담당 인계 때 위치가 튄다. 처치 횟수는 서버가 기억해 hello로 알려 주지만 서버 재시작 때는 초기화된다. 서버는 중계만 하므로 클라이언트 조작에 열려 있다. 5~10명 부하·지연은 미검증.

## 다음 단계
- M8-4 파티 보스(보스 mirror·전조·다중 타깃), 실제 클라우드 배포 점검(사용자가 Fly.io 시도하면 막히는 곳 해결)

- 보스 장판(`pool`): 담당 클라가 `{t:"pool",x,z,r,delay,mul,enemy}`를 보내면 서버가 값을 검사해(숫자 범위·enemy 이름 형식) 보낸 사람 빼고 전달. 받은 쪽은 화면에 같이 그리고 터질 때 **자기 캐릭터 기준으로** 맞는 판정을 한다. 검증: `tests/presence.test.ts`, `scripts/boss-coop-check.mjs`.
- 공격·스킬 모션(`mv`): 내가 모션을 시작하면 `{t:"mv",id,tempo}`를 보내고, 서버는 id 형식(`xx_name`)·tempo(0.4~3)를 검사해 `{t:"mv",name,id,tempo}`로 보낸 사람 빼고 전달. 받은 쪽은 그 사람 몸(`net.ts stepRemoteMotion`)에 같은 키프레임과 궤적 리본을 재생한다(위치는 `pos`가 따로 맞춤, 판정은 각자). 검증: `tests/presence.test.ts`, `scripts/motion-coop-check.mjs`.
