# 집계 도구 (aggregate)

`wrong_answer_logs`(Firestore, 익명) 전체를 읽어 **questionId별 오답 횟수**를 세고
**Top 50**을 뽑아 repo 루트의 `aggregates.json`으로 출력하는 독립 Node 도구입니다.
Next 앱과 분리되어 있으며, GitHub Action이 예약 실행합니다.

## 로컬 실행

```bash
cd tool
npm install
FIREBASE_SERVICE_ACCOUNT="$(cat key.json)" npm run aggregate
```

- `key.json`은 Firebase 서비스 계정 키입니다.
- 인증은 환경변수 `FIREBASE_SERVICE_ACCOUNT`(서비스 계정 JSON 문자열)로만 합니다.

## 출력 (`aggregates.json`)

```json
{
  "updatedAt": "<ISO8601>",
  "totalWrongLogs": 1234,
  "top": [{ "questionId": "<id>", "wrongCount": 42 }]
}
```

- 출력에는 **questionId·wrongCount만** 담깁니다. `selectedIds`·`createdAt` 등
  원시 로그나 개인 식별 정보는 출력하지 않습니다.

## 보안

- **서비스 계정 키(`key.json`)는 절대 커밋하지 마세요.** 환경변수로만 주입합니다.
- `tool/key.json`, `tool/node_modules`는 `.gitignore`에 등록되어 있습니다.

---

# 문서 수 확인 (count-docs)

`answer_logs`·`survey_responses`·`sessions`·`question_sets`의 문서 수와,
`answer_logs`의 이번 달·오늘(KST) 건수를 출력합니다. **읽기 전용**입니다 —
개수만 세고(count 집계, 1,000건당 읽기 1회) 아무것도 쓰거나 지우지 않습니다.

관리자 화면의 조회는 범위 안의 문서를 전부 읽으므로, 이 건수가 곧 조회 한 번의
읽기 수입니다. 예를 들어 "전체 기간" 오답 통계 = `answer_logs` 전체 건수.

```bash
FIREBASE_SERVICE_ACCOUNT="$(cat key.json)" npm run count-docs
```

---

# 답안 로그 초기화 (reset-answer-logs)

문제 세트를 교체해 **같은 `questionId`가 다른 문제를 가리키게 됐을 때**,
`answer_logs`를 비워 오답률을 처음부터 다시 쌓는 도구입니다. 되돌릴 수 없으므로
기본 동작은 세어 보기만 하는 예행연습이고, 실제 삭제는 `--confirm`이 필요합니다.

```bash
cd tool
FIREBASE_SERVICE_ACCOUNT="$(cat key.json)" npm run reset-answer-logs
# 건수를 확인한 뒤
FIREBASE_SERVICE_ACCOUNT="$(cat key.json)" node reset-answer-logs.mjs --confirm
```

삭제 후 **반드시** `npm run aggregate`를 이어서 실행해 `aggregates.json`을
갱신하세요. 그러지 않으면 통계 화면이 옛 Top 50을 계속 보여줍니다.

클라이언트 쪽 개인 기록(통계·오답노트·즐겨찾기·푼 문제)은 이 도구와 무관하게
`lib/services/dataVersionService.ts`가 기기별로 1회 비웁니다.

---

# 출제 세트·회차 초기화 (reset-registry)

`question_sets`(출제 세트 보관함) · `sessions`(발급된 회차/QR) ·
`survey_responses`(만족도 응답)를 전부 삭제합니다.

세트와 회차는 출제 문제를 **문제번호 값으로** 박아 둡니다(`picks`). 문제 세트를
교체하면 같은 번호가 다른 문제를 가리키므로, 예전에 고른 목록은 엉뚱한 문제를
출제합니다. 회차 문서를 지우면 그 회차의 만족도 응답은 어디에도 묶이지 않는
고아 문서가 되므로 함께 지웁니다(앱의 `deleteSession`도 같이 지웁니다).

`reset-answer-logs`와 **둘 다** 돌리면 앱의 회차 연쇄 삭제와 같은 결과가 됩니다.

```bash
cd tool
FIREBASE_SERVICE_ACCOUNT="$(cat key.json)" npm run reset-registry
# 컬렉션별 건수를 확인한 뒤
FIREBASE_SERVICE_ACCOUNT="$(cat key.json)" node reset-registry.mjs --confirm
```

되돌릴 수 없습니다. 기본 동작은 건수만 세는 예행연습이고, 실제 삭제는
`--confirm`이 필요합니다. 인증·세기·비우기는 `firestore-admin.mjs`에 모여
있고 두 초기화 도구가 같은 로직을 씁니다.

## 키 없이 실행하기 (reset-data 워크플로)

서비스 계정 키는 리포지토리 시크릿 `FIREBASE_SERVICE_ACCOUNT`로만 존재합니다.
키를 기기로 내려받지 않고 초기화하려면 **Actions → reset-data → Run workflow**를
씁니다(예약 실행 없음, 수동 전용).

- `confirm`에 정확히 `RESET`을 입력해야 움직입니다. 그냥 Run을 누르면 멈춥니다.
- `answer_logs` / `registry`를 따로 켜고 끌 수 있습니다.
- `answer_logs`를 비우면 **같은 실행 안에서** `aggregate`를 다시 돌려
  `aggregates.json`을 재발행합니다. 그러지 않으면 다음 예약 집계(KST 06:00)까지
  학습통계가 옛 Top 50을 계속 보여줍니다.

기기별 개인 기록(통계·오답노트·즐겨찾기·푼 문제)은 이 워크플로와 무관하게
`lib/services/dataVersionService.ts`가 다음 접속 때 1회 비웁니다.

---

# 발표용 시연 데이터 (seed-demo-stats)

2026년 11월치 **교육 회차 11건 + 답안 로그 238건 + 만족도 응답 108건**을 합성해
Firestore에 넣습니다. 관리자 화면(`/admin`)의 오답률 목록·분야 차트·만족도 집계·CSV
내보내기가 빈 화면이 아닌 상태로 보이게 하는 용도입니다.

> **여기서 나오는 숫자는 만들어 낸 값입니다.** 실제 교육에서 측정된 기록이 아니며,
> 그것으로 제시하면 듣는 쪽이 실측값으로 오해합니다. 자료에 쓸 때는 합성 데이터임을
> 밝혀 주세요.

```bash
cd tool
node seed-demo-stats.mjs                      # 무엇이 들어갈지만 출력 (키 불필요)
node seed-demo-stats.mjs --verbose            # 분야별·문항별로 뭐가 뜰지까지 미리보기
FIREBASE_SERVICE_ACCOUNT="$(cat key.json)" node seed-demo-stats.mjs --confirm
```

되돌리기:

```bash
FIREBASE_SERVICE_ACCOUNT="$(cat key.json)" node seed-demo-stats.mjs --remove --confirm
```

## 넣기 전에 — aggregate 워크플로를 끌 것

`aggregate.yml`은 매일 KST 06:00에 `answer_logs` **전체**를 집계해
`aggregates.json`을 발행하고, 그 파일은 교육생 화면의 "전체 사용자 오답률"로 그대로
나갑니다. 시연 데이터를 넣은 채 집계가 돌면 **합성된 숫자가 실제 교육생의 통계가
됩니다.** 청중에게는 합성임을 설명할 수 있지만 교육생에게는 그럴 수 없습니다.

```
Actions → aggregate → ⋯ → Disable workflow
```

발표가 끝나면 `--remove`로 지우고, 워크플로를 다시 켠 뒤 한 번 수동 실행(Run
workflow)해 공개 집계를 실제 데이터 기준으로 되돌립니다.

## 되돌리기가 되는 이유 — 고정 시드

회차 코드를 난수로 뽑으면 실행할 때마다 달라져서 "내가 넣은 것만" 골라 지울 수
없습니다. 그래서 코드 생성에 **고정 시드 PRNG**를 씁니다. `--remove`는 같은 시드로
계획을 다시 세워 그 코드들만 지우므로, 실제 교육으로 쌓인 기록은 건드리지 않습니다.

- 기본 시드는 `20261130` 하나입니다. `--seed=<정수>`로 바꿀 수 있습니다.
- **넣을 때 쓴 시드로 지워야 합니다.** 다른 시드로 지우면 없는 코드를 찾다 끝납니다.

## 키 없이 실행하기 (seed-demo-stats 워크플로)

서비스 계정 키는 리포지토리 시크릿으로만 존재하므로, `reset-data`와 같은 방식으로
**Actions → seed-demo-stats → Run workflow**를 씁니다.

- `confirm`에 정확히 `DEMO-DATA`를 입력해야 움직입니다.
- `action`으로 `seed`(넣기) / `remove`(되돌리기)를 고릅니다.
- `seed`는 **aggregate 워크플로가 꺼져 있어야** 진행됩니다. 켜져 있으면 워크플로가
  스스로 멈추고 끄는 방법을 안내합니다(`allow_active_aggregate`로 강행 가능).
- `remove` + `republish_aggregates`를 켜면 같은 실행에서 `aggregates.json`을 실제
  데이터 기준으로 다시 발행합니다.

## 데이터가 그럴듯한 이유

| 요소 | 어떻게 |
| --- | --- |
| 회차 날짜 | 2026년 11월 평일에만, 주 2~3회 (서울·춘천 혼재) |
| 회차별 오답률 | 교육반 성격별 계수(`cohort`) — 보수교육 24~33%, 신규 종사자 37~43% |
| 분야별 오답률 | 분야 가산치(`CATEGORY_BIAS`) — 사진·상황 44% … 음주·약물 18% |
| 문항별 오답률 | 분야 가산치 + 문항 고유 잡음. 같은 분야 안에서도 유난히 틀리는 문항이 생김 |
| 응답 수 | 지정 출제 회차 3건은 **전원이 같은 40문항**을 풀어 분모가 28~52건으로 두꺼움 |
| 미완료 | 22%는 18~39문항에서 멈춤 — 로그에는 실제로 답한 문항만 들어감 |
| 만족도 | 5점 척도 4~5점 중심(일부 3, 드문 2), 설문 켠 회차의 약 72%가 응답 |
| 주관식 | 개인 식별 정보 없는 문구 풀에서 응답자의 약 28%에만 |

관리자 화면의 **"최소 응답 수"를 10건으로 올리면** 지정 출제 문항만 남아
`71% (22/31)`처럼 분모가 두꺼운 목록이 됩니다. 기본값(2~3건)에서는 응답 3~5건짜리
문항이 오답률 100%로 상위에 올라오는데, 랜덤 출제 데이터의 실제 모습이긴 하지만
발표 화면으로는 `--verbose`로 미리 보고 임계값을 조정하는 편이 낫습니다.

## 문제 세트 교체와의 관계

답안 로그는 문제를 **문제번호 값으로** 가리킵니다(`items[].q`). 2026-11-30에 문제
데이터를 교체했으므로 여기서 만드는 번호는 모두 **교체 후 현재 세트**를 가리킵니다.
관리자 화면이 현재 세트로 조인해 문제 본문을 보여주므로 그래야 화면이 맞아떨어집니다.
앞으로 세트를 또 교체하면 이 데이터도 의미를 잃습니다(`reset-answer-logs` 참고).

---

# 관리자 화면(/admin) 설정

회차별 통계 화면은 **공유 비밀번호 1개**로 들어갑니다. 비밀번호 검증과 Firestore
읽기는 모두 서버 라우트(`app/api/admin/`)에서 하므로, 브라우저에는 비밀번호도
서비스 계정 키도 내려가지 않습니다. Firestore 보안 규칙은 읽기를 계속 전면
차단한 상태로 둡니다.

## 필요한 환경변수 (Vercel → Settings → Environment Variables)

| 이름 | 값 | 비고 |
| --- | --- | --- |
| `ADMIN_PASSWORD` | 관리자 비밀번호 | 8자 이상 권장. `NEXT_PUBLIC_` 붙이지 말 것 |
| `FIREBASE_SERVICE_ACCOUNT` | 서비스 계정 JSON **전문** | 집계 workflow와 같은 값 |

- 두 값 모두 **서버 전용**입니다. `NEXT_PUBLIC_` 접두사를 붙이면 브라우저에
  노출되므로 절대 붙이지 마세요.
- 설정 후 **재배포**해야 반영됩니다.
- 비밀번호를 바꾸면 기존 세션(12시간 쿠키)은 전부 무효화됩니다.
- 로컬 개발은 `.env.local`에 같은 두 값을 넣으면 됩니다(커밋 금지).

## 색인

회차 조회는 `g` + `createdAt` 복합 색인을 씁니다.

```bash
firebase deploy --only firestore:rules,firestore:indexes
```

# 학습자료 변환 (카드뉴스 HWP → study JSON)

학습하기 탭의 원천 데이터(`public/data/study/*.json`)는 **카드뉴스 HWP 검토본**에서
생성합니다. 의존성 없이 Node만으로 돌아갑니다.

```bash
# 1) HWP(한글 5.0) → 평문 원문. 원문은 저장소에 커밋해 다음 개정본과 diff한다.
node tool/hwp-to-text.mjs "<카드뉴스.hwp>" tool/source/cardnews.md

# 2) 원문 → JSON. 먼저 드라이런으로 리포트만 확인하고,
node tool/cardnews-to-study.mjs
#    이상이 없으면 기록한다(public/data/study/1~16.json, index.json).
node tool/cardnews-to-study.mjs --write
```

## 변환 규칙

| 원문 | JSON |
| --- | --- |
| `대주제: …` | 파일 1개(`{id}.json`) + `index.json` 항목 |
| `소주제 A/1: …` | `sub_topics[]` — marker는 등장 순서대로 A, B, C 재부여 |
| `카드 N: 제목 (배지: 01 · 법 / 상단라벨: … / 부제: …)` | `cards[]`의 title·badge·label·subtitle |
| `[본문]` | `body` |
| `[핵심정리]` 불릿 | `key_points[]` |
| 마크다운 표, `[표/비교정리]` | `comparison_tables[]` |

- `<br>`·`**굵게**`·머리말 `#`은 제거합니다(렌더러가 평문만 출력).
- 구분행(`| :--- |`)이 다시 나오면 **새 표**로 끊습니다(원문에 표 두 개가 맞붙은 곳이 있음).
- 헤더가 전부 같은 표(`| 항목 | 항목 |`)는 비교표가 아니라 2단 목록이므로 `key_points`로 폅니다.

## 리포트

드라이런·기록 모두 아래를 출력하므로 반영 전에 확인하세요.

- 주제별 소주제/카드/표/핵심정리 개수
- **파싱 경고** — 표 열 수 불일치, 알 수 없는 섹션 마커 등
- **스키마 점검** — 빈 제목·배지·라벨, 본문에 메타가 섞인 카드, 중복 marker/number
- **현행 대비 변경** — 현재 `public/data/study`와 대조한 카드 추가(+)/삭제(-) 목록
