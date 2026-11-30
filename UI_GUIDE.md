# UI_GUIDE

초심찾기 도로교통법의 화면 기준.

근거 코드는 `app/globals.css`(색 토큰)와 `components/shared/`(공용 컴포넌트).
코드와 이 문서는 함께 고친다.

---

## 1. 방향 — "차분한 자연색"

- 따뜻한 미색 바탕 위에, **옅은 자연색으로 칠한 둥근 카드**를 얹는다.
- 주색은 **세이지 그린**, 보조는 더스티 블루·샌드·모브 같은 낮은 채도의 색.
- 시험 공부 앱이라도 화면은 조용하게: 큰 여백, 둥근 모서리, 거의 없는 그림자.
- **금지:** 그라데이션 면(아이콘·버튼·막대 포함), glass morphism(반투명·블러), gradient text, 네온 글로우, 이모지 아이콘.
  유일한 예외는 페이지 바탕의 아주 옅은 원형 그라데이션(`body`).
- **애니메이션:** fade in, slide up만. 회전은 로딩 스피너에만.
- 모바일 우선, 한 줄(single column) 화면.
- **분위기는 부드럽게, 글자는 또렷하게.** 모든 글자는 놓이는 면 위에서 4.5:1 이상(§2 표의 값은 이 기준을 통과한 것만 있다).

## 2. 색

`app/globals.css`의 `@theme` 토큰. 컴포넌트에서는 색 값(`#e6e0d5`)이나 Tailwind 기본 팔레트(`slate-500`, `violet-600`)를
직접 쓰지 않고 **토큰 클래스**를 쓴다: `bg-surface`, `border-border`, `text-muted`, `bg-brand-strong`, `bg-tile-green` …

### 바탕과 면

| 토큰 | 값 | 쓰임 |
|---|---|---|
| `background` | `#f4f1ea` | 페이지 바탕 (따뜻한 미색) |
| `surface` | `#fcfbf8` | 중립 카드, 시트, 탭바, 입력칸. 항상 불투명 |
| `surface-alt` | `#f0ece4` | 보조 면: 해설 상자, 상황 설명, hover 바탕, 제출 후 나머지 선택지 |
| `border` | `#e6e0d5` | 중립 카드 테두리, 구분선, 진행 막대 바탕 |
| `border-strong` | `#d4ccbe` | 시트 손잡이, 보조 버튼 테두리 |

페이지 바탕(`body`): `radial-gradient(120% 70% at 85% 0%, #e9eee6 0%, #f4f1ea 50%, #f6f3ed 100%)` — 오른쪽 위가 살짝 세이지빛.

### 글자

| 토큰 | 값 | 쓰임 | 대비 |
|---|---|---|---|
| `foreground` | `#26302b` | 제목, 카드 제목, 본문 강조 | 바탕 12:1 |
| `foreground-soft` | `#3a4540` | 헤더 아이콘, 보조 버튼 글자 | 바탕 8.8:1 |
| `muted` | `#4f5a54` | 부제, 설명. **색 카드 위 글자는 이것** | 바탕 6.4:1, 색 카드 5.6:1+ |
| `subtle` | `#5f6a64` | 보조 라벨, 비활성. **바탕·중립 카드 위에서만** | 바탕 5.0:1 (색 카드 위 4.4:1 — 쓰지 않는다) |

### 브랜드 (세이지 그린)

| 토큰 | 값 | 쓰임 |
|---|---|---|
| `brand` | `#7d9b88` | 아이콘, 진행 막대 채움, 옅은 테두리. **글자에는 쓰지 않는다** |
| `brand-strong` | `#4a6b59` | Primary 버튼 바탕(흰 글자 5.9:1), 브랜드 글자("초심찾기"), 선택 테두리 |
| `brand-deep` | `#3c5949` | Primary hover, 선택 상태 글자, 현재 탭 |
| `brand-tint` | `#e3ebe2` | 선택 바탕, 현재 탭 알약, 포커스 링 바탕 |

포커스 표시: `focus-visible:ring-2 ring-brand` (입력칸은 `focus:border-brand-strong focus:ring-brand-tint`).

### 의미 색

각 의미 색은 세 단계: **fill**(아이콘·테두리·면) / **tint**(옅은 바탕) / **ink**(글자, tint·카드 위 5:1 이상).

| 의미 | fill | tint | ink | 쓰임 |
|---|---|---|---|---|
| `success` | `#5f9a7a` | `#e1eee5` | `#2f6249` | 정답, 완료, 높은 정답률 |
| `danger` | `#b8473d` | `#f7e2df` | `#9b3a31` | 오답, 약점, 오류 문구, 카운트 뱃지(흰 글자), 시간 부족 |
| `warning` | `#d29a45` | `#f5e9d4` | `#7a5216` | 복수 정답, 즐겨찾기 별, 중간 정답률, 주의 문구 |
| `info` | `#6f93b0` | `#e0e9f0` | `#3f6380` | 문제 번호 뱃지 |

규칙: 글자는 `text-*-ink`, 아이콘·별은 `text-*`(fill), 바탕은 `bg-*-tint`, 테두리는 `border-*`.

### 분류 색 (카드·아이콘 원)

메뉴·분야·주제를 구분하는 7색. 이름은 코드의 `TileColor` 그대로. 바탕(`tile-<색>`)과 아이콘·글자(`tile-<색>-ink`) 한 쌍.

| color | 느낌 | `tile-<색>` | `tile-<색>-ink` | 대표 쓰임 |
|---|---|---|---|---|
| `green` | 세이지 | `#e0e9df` | `#456650` | 학습하기, 보행자, 친환경 |
| `violet` | 모브 | `#e8e2ea` | `#66577a` | 문제 풀기, 통계, 음주 |
| `indigo` | 더스티 네이비 | `#dfe3ee` | `#4a5b82` | 면허시험 순서, 순서대로 풀기 |
| `rose` | 더스티 로즈 | `#f3e0dc` | `#94483f` | 오답, 속도, 사고 |
| `amber` | 샌드 | `#f2e5d3` | `#80542a` | 즐겨찾기, 신호 |
| `blue` | 더스티 블루 | `#dde8f0` | `#3f6886` | 모의고사, 표지, 인사 카드 |
| `teal` | 유칼립투스 | `#d9e9e4` | `#3a6b61` | 준비물, 이력, 전체 통계 |

## 3. 글자

- 라틴은 **Geist**, 한글은 **Noto Sans KR** (둘 다 `next/font/google`, `app/layout.tsx`).
  `--font-sans: var(--font-geist-sans), var(--font-noto-sans-kr)`. 숫자 고정폭은 **Geist Mono**.
- 숫자(진도·정답률·카운트·타이머)에는 `tabular-nums`.

| 쓰임 | 클래스 |
|---|---|
| 홈 큰 제목 | `text-2xl font-bold` |
| 화면 제목(헤더 가운데), 시트 제목, 인사 카드 | `text-lg font-bold` / 인사 카드 `font-semibold` |
| 섹션 제목("공부하기") | `text-base font-semibold` |
| 통계 숫자 | `text-xl font-bold tabular-nums` |
| 카드·행 제목 | `text-base font-semibold` |
| 문제 문장 | `text-base font-medium leading-relaxed` |
| 선택지, 시트 부제, 해설 본문 | `text-sm` |
| 카드 부제, 라벨, 뱃지, 탭 이름 | `text-xs` |

## 4. 간격·모서리·그림자

- **화면 틀:** `mx-auto w-full max-w-md px-4` (최대 448px, 좌우 16px). 위아래 `py-6`, 풀이 화면 `py-8`.
- **블록 사이:** 홈 `space-y-6`, 허브 `space-y-5`, 섹션 제목과 내용 `space-y-3`, 목록 `space-y-2.5`.
- **카드 격자:** `grid grid-cols-2 gap-3`.
- **안쪽 여백:** 카드 `p-5`, 행 `p-4`, 인사 카드 `px-5 py-6`.

| 모서리 | 쓰임 |
|---|---|
| `rounded-3xl` (24px) | 카드(Card, MenuCard, 인사 카드), 시트 위쪽 |
| `rounded-2xl` (16px) | 행(OptionRow 등) |
| `rounded-xl` (12px) | 입력칸 |
| `rounded-lg` (8px) | 선택지, 해설 상자, 아이콘 버튼 |
| `rounded-md` (6px) | 뱃지 |
| `rounded-full` | 아이콘 원, 버튼, 탭 알약, 카운트 뱃지, 진행 막대 |

그림자: 중립 카드만 `shadow-sm shadow-foreground/5`(거의 안 보일 만큼). **색 카드는 그림자 없음** — hover는 `brightness-[0.97]`로 살짝 어둡게.

## 5. 아이콘

- **lucide-react**만. `strokeWidth={1.5}` 고정.
- 크기: 원 안 24px, 행 끝 화살표 18px(32px 원 안), 탭바 22px, 라벨 옆 14px.
- 색 카드 안에서는 그 카드의 `tile-<색>-ink`, 중립 면에서는 `brand`·의미 색 fill.

## 6. 컴포넌트 (`components/shared/`, `components/layout/`)

### Card — 중립 카드
`rounded-3xl border border-border bg-surface p-5 shadow-sm shadow-foreground/5`. 진도 요약, 문제 카드, 통계처럼 내용을 담는 곳.

### IconTile — 아이콘 원
`rounded-full`, `md` 44px / `sm` 36px. 그라데이션 없음.

| variant | 모양 | 어디에 |
|---|---|---|
| `tint` (기본) | `bg-tile-<색> text-tile-<색>-ink` | 중립 카드·바탕 위 |
| `onTint` | `bg-surface/70 text-tile-<색>-ink` | 같은 색으로 칠한 카드 안 |

클래스는 리터럴 매핑으로만(`bg-tile-${color}` 조합 금지 — Tailwind가 못 찾는다). 칠한 카드 바탕은 `tileSurfaceStyles`, 끝 아이콘 색은 `tileInkStyles`.

### 색 카드·행 — 같은 뼈대

분류 색으로 **카드 전체를 칠하고**, 안에 반투명 흰 원 아이콘 + 제목(`foreground`) + 부제(`muted`).

| 컴포넌트 | 모양 | 오른쪽 끝 | 쓰임 |
|---|---|---|---|
| `MenuCard` | 세로 카드, `rounded-3xl p-5` | (선택) `bg-danger` 카운트 뱃지 | 홈 2열 격자 (항목 4개 이하) |
| `OptionRow` | 가로 행, `rounded-2xl p-4` | (선택) 카운트 뱃지 + 32px 흰 원 안 › | 문제 풀기 허브 메뉴, 바텀시트 선택지 |
| `ExternalLinkRow` | 가로 행 | 32px 흰 원 안 ↗, 새 탭 | 외부 사이트 |
| `TopicRow` | 가로 행, sm 원에 `01` 번호 | 32px 흰 원 안 › | 학습 주제 목록 |

`onClick`/`href`가 없으면 누를 수 없는 정적 `div`.

격자와 행 고르기: 2열 격자 카드는 폭이 약 170px이라 제목·부제가 짧고 항목이 적을 때(홈 4개)만 쓴다.
항목이 많거나 부제가 길면 한 줄에 하나씩 행으로 둔다(문제 풀기 허브 7개).

### 인사 카드 (홈)
`rounded-3xl bg-tile-blue px-5 py-6 text-center`. 두 줄 인사 + 오늘 진도 한 줄(`푼 문제 N개 · 정답률 N%`, 기록이 없으면 시작 안내).

### Button
기본 `inline-flex font-medium`, 포커스 `ring-2 ring-brand`, 비활성 `opacity-50`.

| variant | 모양 |
|---|---|
| `primary` (기본) | `rounded-full bg-brand-strong text-white`, hover `brand-deep` |
| `secondary` | `rounded-full border border-border-strong bg-surface text-foreground-soft`, hover `surface-alt` |
| `ghost` | 장식 없는 텍스트, `text-brand-strong` |

크기: `sm` `px-3 py-1.5 text-sm` / `md`(기본) `px-4 py-2 text-sm` / `lg` `px-5 py-3 text-base`.

### Badge
`rounded-md px-2 py-0.5 text-xs font-medium`. `neutral`(surface-alt / muted), `success`·`danger`·`warning`·`info`는 각 `*-tint` 바탕 + `*-ink` 글자.

### ProgressBar
`h-2 rounded-full`, 바탕 `bg-border`, 채움 `bg-brand` 단색, 너비 변화 300ms. `role="progressbar"`와 `aria-value*` 필수.

### BottomSheet
- 막: `bg-foreground/40`, fade in 0.3s
- 패널: `max-w-md rounded-t-3xl bg-surface`, 최대 높이 `90dvh`, slide up 0.4s
- 손잡이 `h-1.5 w-10 bg-border-strong`, 제목 `text-lg font-bold`, 부제 `text-sm text-muted`
- 닫기(X)는 항상 위에 보이고 내용만 스크롤. 막 클릭·ESC로 닫힌다.

### BottomNav — 하단 탭바 (`components/layout/BottomNav.tsx`)
- 홈·통계·오답노트·즐겨찾기 4칸. `app/layout.tsx`에 한 번 두고, **그 네 화면(과 하위 경로)에서만** 보인다.
  문제 풀이·모의고사·학습·관리자 화면에서는 숨긴다 — 풀다가 잘못 눌러 나가지 않게.
- `fixed bottom-0 bg-surface border-t border-border`, 높이 만큼 빈 칸(`h-20`)을 두어 내용이 가리지 않게.
- 현재 탭: 아이콘 뒤 `bg-brand-tint` 알약 + `text-brand-deep font-semibold`. 나머지 `text-subtle`.

### PageHeader
← 버튼(44px) + 가운데 제목(`text-lg font-bold`) + 균형용 빈 44px.
앱 안에서 왔으면 뒤로, 링크·QR로 바로 들어왔으면 `parentHref`로 간다.

### Spinner
lucide `Loader2`, 20px, `animate-spin text-subtle`, `role="status"`. 유일한 회전 애니메이션.

## 7. 퀴즈 선택지 상태 (`components/quiz/AnswerButton.tsx`)

`rounded-lg border px-4 py-3 text-sm`, 여러 개 고를 수 있다(토글).

| 상태 | 테두리 | 바탕 | 글자 | 아이콘 |
|---|---|---|---|---|
| 기본 | `border` | `surface` | `foreground` | — |
| 선택 (제출 전) | `brand-strong` | `brand-tint` | `brand-deep` | ✓ |
| 정답 (제출 후) | `success` | `success-tint` | `success-ink` | ✓ |
| 내가 고른 오답 | `danger` | `danger-tint` | `danger-ink` | ✕ |
| 나머지 (제출 후) | `border` | `surface-alt` | `subtle` | — |

색만으로 구분하지 않도록 ✓/✕ 아이콘을 함께 쓴다.

정답률 숫자 색: 80% 이상 `success-ink`, 60% 이상 `warning-ink`, 그 아래 `danger-ink`, 기록 없음 `subtle`.

## 8. 애니메이션 (`globals.css`)

| 이름 | 동작 | 쓰임 |
|---|---|---|
| `fade-in` | opacity 0 → 1 | 시트 막 (0.3s ease-in) |
| `slide-up` | opacity 0 → 1, 8px 아래에서 위로 | 시트 패널 (0.4s ease-out) |
| `spin` | 회전 | Spinner만 |
| transition | `transition-colors`, `transition-[filter]`, `transition-[width]` | hover, 색 카드, 진행 막대 |

## 9. 접근성

- 누르는 곳은 44px 이상 (헤더 버튼 `h-11 w-11`, 탭 `min-h-14`).
- 아이콘만 있는 버튼에는 `aria-label` ("뒤로 가기", "더보기", "닫기", "즐겨찾기 추가").
- 토글에는 `aria-pressed`, 현재 탭에는 `aria-current="page"`.
- 진행 막대 `role="progressbar"`, 시트 `role="dialog" aria-modal`, 로딩 `role="status"`, 탭바 `<nav aria-label="주요 메뉴">`.
- 글자 대비 4.5:1 이상 — 새 색을 더할 때는 놓일 면(바탕·카드·색 카드) 위에서 모두 확인한다.

---

## 부록: 기록

- **처음 정리** — 원래 `UI_GUIDE.md`가 저장소에 없어서 코드에서 기준을 읽어 다시 썼다(라벤더·보라 팔레트).
- **정리 1차** — 색 값 직접 사용을 토큰으로, 포커스 테두리·그림자 통일, 회색 글자 대비 개선, 한글 글꼴 Noto Sans KR 지정.
- **정리 2차** — 의미 색 글자를 진한 단계로(정답률 숫자, 오류 문구, 학습 카드 태그).
- **"차분한 자연색" 개편** — 라벤더·보라에서 미색·세이지 팔레트로. 그라데이션 아이콘 타일을 옅은 원으로, 흰 카드 목록을 색 카드로,
  버튼을 알약 모양으로. 홈에 인사 카드·섹션 제목, 하단 탭바 추가. Tailwind 기본 팔레트 직접 사용을 모두 토큰으로 바꿨다
  (관리자 달력의 회차 강조 `amber`만 예외).
