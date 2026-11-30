# UI_GUIDE

초심찾기 도로교통법의 화면 기준.

> 이 문서는 원래 코드 주석(`UI_GUIDE …`)이 가리키던 문서가 저장소에 없어서,
> **현재 코드에서 거꾸로 읽어 내 다시 쓴 것**이다. 근거는 `app/globals.css`와
> `components/shared/`. 코드와 이 문서가 다르면 지금은 코드가 맞다 — 고칠 때는 둘을 같이 고친다.

---

## 1. 원칙

- **라이트 테마 하나.** 라벤더 바탕 위에 불투명한 흰 카드.
- **금지:** glass morphism(반투명·블러 면), gradient text(글자 그라데이션), 네온 글로우.
- **그라데이션은 두 곳에만:** 아이콘 타일, 진행 막대(브랜드 면). 카드·버튼·배경 면에는 쓰지 않는다
  (페이지 배경의 은은한 원형 그라데이션은 예외 — `globals.css`의 `body`).
- **애니메이션:** fade in, slide up만. 회전은 로딩 스피너에만.
- 모바일 우선. 한 줄(single column) 화면.

## 2. 색

`app/globals.css`의 `@theme` 토큰. 컴포넌트에서는 `border-[#ebe9f5]`처럼 값을 직접 쓰지 않고
토큰 클래스를 쓴다: `border-border`, `divide-border`, `bg-border`, `bg-surface-alt`, `bg-brand`, `text-muted`, `text-subtle`.

### 바탕과 면

| 토큰 | 값 | 쓰임 |
|---|---|---|
| `background` | `#f3f2fb` | 페이지 바탕 (라벤더) |
| `surface` | `#ffffff` | 카드·타일·시트. 항상 불투명 |
| `surface-alt` | `#f5f4fb` | 보조 면: 해설 상자, 상황 설명, hover 바탕 |
| `border` | `#ebe9f5` | 카드 테두리, 구분선, 진행 막대 바탕 |

페이지 바탕(`body`):

```css
background: radial-gradient(120% 80% at 80% 0%, #eceaf9 0%, #f3f2fb 45%, #f6f6fb 100%);
background-attachment: fixed;
```

### 글자

| 토큰 | 값 | Tailwind | 쓰임 |
|---|---|---|---|
| `foreground` | `#0f172a` | `text-slate-900` | 제목, 본문 강조, 카드 제목 |
| `muted` | `#475569` | `text-muted` | 부제, 본문 설명 |
| `subtle` | `#606b7e` | `text-subtle` | 보조 라벨, 아이콘, 비활성 |
| — | `#334155` | `text-slate-700` | 뒤로가기 등 헤더 아이콘 버튼 |

`muted`·`subtle`은 흰 바탕과 라벤더 바탕(`#f3f2fb`) 모두에서 4.5:1 이상이다.
회색 글자는 `text-slate-400`/`text-slate-500`을 직접 쓰지 말고 이 토큰을 쓴다.

### 브랜드

| 토큰 | 값 | Tailwind | 쓰임 |
|---|---|---|---|
| `brand` | `#8b5cf6` | `violet-500` | 강조 아이콘, 채움 면 (흰 바탕 4.2:1이라 글자에는 쓰지 않는다) |
| `brand-strong` | `#7c3aed` | `violet-600` | Primary 버튼 바탕, 텍스트 버튼, 눈썹 라벨("초심찾기") |

선택 상태: `violet-50` 바탕 + `violet-400` 테두리 + `violet-700` 글자.

### 의미 색

| 토큰 | 값 | 쓰임 |
|---|---|---|
| `success` | `#10b981` (emerald-500) | 정답, 완료 |
| `success-strong` | `#059669` (emerald-600) | 정답 강조 |
| `danger` | `#ef4444` (red-500) | 오답, 약점, 카운트 뱃지, 시간 부족(1분 이하) |
| `warning` | `#f59e0b` (amber-500) | 복수 정답 표시, 즐겨찾기 별, 정답률 아이콘 |
| `info` | `#3b82f6` (blue-500) | 문제 번호 뱃지 |

의미 색을 **글자**로 쓸 때는 500 단계가 흰 바탕에서 4.5:1에 못 미치므로 700 단계를 쓴다
(정답률 숫자: 80% 이상 `emerald-700`, 60% 이상 `amber-700`, 그 아래 `rose-700`, 기록 없음 `subtle` /
오류 문구·오답률 숫자·시간 부족 타이머 `red-700` / 학습 카드 태그는 Badge처럼 500/15 바탕 + 700 글자).
500 단계는 아이콘, 채움 면, 테두리에 쓴다.

## 3. 글자

- 글꼴: 라틴은 **Geist**, 한글은 **Noto Sans KR** (둘 다 `next/font/google`, `app/layout.tsx`).
  `--font-sans: var(--font-geist-sans), var(--font-noto-sans-kr)` — Geist에 없는 한글 글자는 Noto Sans KR로 나온다.
  Noto Sans KR은 `preload: false`로, 화면에 쓰인 글자 범위만 받는다.
- 숫자 고정폭이 필요하면 **Geist Mono**.
- 숫자(진도·정답률·카운트·타이머)에는 `tabular-nums`.

| 쓰임 | 클래스 |
|---|---|
| 홈 큰 제목 | `text-2xl font-bold` |
| 화면 제목(헤더 가운데), 시트 제목 | `text-lg font-bold` |
| 통계 숫자 | `text-xl font-bold tabular-nums` |
| 카드·행 제목 | `text-base font-semibold` |
| 문제 문장 | `text-base font-medium leading-relaxed` |
| 선택지, 시트 부제, 해설 본문 | `text-sm` |
| 카드 부제, 라벨, 뱃지 | `text-xs` (라벨은 `font-medium`) |

## 4. 간격·모서리·그림자

- **화면 틀:** `mx-auto w-full max-w-md px-4` (최대 448px, 좌우 16px). 위아래 `py-6`, 풀이 화면 `py-8`.
- **블록 사이:** 홈 `space-y-6`, 허브 `space-y-5`, 목록 `space-y-2` ~ `space-y-3`.
- **카드 격자:** `grid grid-cols-2 gap-3`.
- **안쪽 여백:** 카드 `p-5`, 행 `p-4`.

| 모서리 | 쓰임 |
|---|---|
| `rounded-2xl` (16px) | 카드, 행, 시트 위쪽 |
| `rounded-xl` (12px) | 아이콘 타일(md), 버튼, 입력칸 |
| `rounded-lg` (8px) | 선택지, 아이콘 타일(sm), 해설 상자, 아이콘 버튼 |
| `rounded-md` (6px) | 뱃지 |
| `rounded-full` | 카운트 뱃지, 진행 막대, 원형 버튼 |

그림자: 흰 카드·행은 모두 `shadow-sm`, 누를 수 있으면 hover에 `shadow-md`. 그 외 그림자는 쓰지 않는다.

## 5. 아이콘

- **lucide-react**만 쓴다. `strokeWidth={1.5}` 고정.
- 크기: 타일 안 24px, 행 끝 화살표·헤더 보조 20px, 라벨 옆 14px.
- 이모지 아이콘 금지.

## 6. 컴포넌트 (`components/shared/`)

### Card
`rounded-2xl border border-border bg-white p-5 shadow-sm`

### IconTile
아이콘이나 숫자를 담는 그라데이션 타일. 흰 글자.

- 크기: `md` 44px `rounded-xl` (기본) / `sm` 36px `rounded-lg` (번호 등)
- 색: `bg-gradient-to-br`, 각 색 400 → 500

| color | 그라데이션 | 대표 쓰임 |
|---|---|---|
| `green` | emerald-400 → emerald-500 | 학습하기, 보행자 |
| `violet` | violet-400 → violet-500 | 문제 풀기, 통계 |
| `indigo` | indigo-400 → indigo-500 | 면허시험 순서, 순서대로 풀기 |
| `rose` | rose-400 → rose-500 | 오답, 속도 |
| `amber` | amber-400 → **orange-500** | 즐겨찾기, 신호 |
| `blue` | blue-400 → blue-500 | 모의고사, 표지 |
| `teal` | teal-400 → teal-500 | 준비물, 이력 |

클래스는 리터럴 매핑으로만 쓴다. `from-${color}-400`처럼 조합하면 Tailwind가 클래스를 못 찾는다.

### 목록형 카드·행 — 같은 뼈대

아이콘 타일 + 제목(`text-base font-semibold`) + 부제(`text-xs`/`text-sm text-muted`). 모두 `shadow-sm`.

| 컴포넌트 | 모양 | 오른쪽 끝 | 쓰임 |
|---|---|---|---|
| `MenuCard` | 세로 카드, `p-5` | (선택) 빨강 카운트 뱃지 | 홈·허브 2열 격자 |
| `OptionRow` | 가로 행, `p-4` | `ChevronRight` › | 바텀시트 선택지 |
| `ExternalLinkRow` | 가로 행, `p-4` | `ArrowUpRight` ↗, 새 탭 | 외부 사이트 |
| `TopicRow` | 가로 행, sm 타일에 `01` 번호 | `ChevronRight` › | 학습 주제 목록 |

`onClick`/`href`가 없으면 누를 수 없는 정적 `div`로 그린다.

### Button
기본 `inline-flex rounded-lg font-medium`, 포커스 `ring-2 ring-violet-500`, 비활성 `opacity-50`.

| variant | 모양 |
|---|---|
| `primary` (기본) | `rounded-xl bg-violet-600 text-white`, hover `violet-700` |
| `secondary` | `rounded-xl border bg-white text-slate-700`, hover `surface-alt` |
| `ghost` | 장식 없는 텍스트, `text-violet-600` |

| size | 클래스 |
|---|---|
| `sm` | `px-3 py-1.5 text-sm` |
| `md` (기본) | `px-4 py-2 text-sm` |
| `lg` | `px-5 py-3 text-base` |

### Badge
`rounded-md px-2 py-0.5 text-xs font-medium`. 색 500을 15%로 깐 바탕 + 같은 계열의 진한 글자(4.5:1 이상).

| variant | 바탕 | 글자 |
|---|---|---|
| `neutral` | slate-100 | slate-600 |
| `success` | emerald-500/15 | emerald-700 |
| `danger` | red-500/15 | red-700 |
| `warning` | amber-500/15 | amber-800 |
| `info` | blue-500/15 | blue-700 |

### ProgressBar
`h-2 rounded-full`, 바탕 `bg-border`, 채움 `bg-gradient-to-r from-violet-500 to-indigo-500`,
너비 변화 300ms. `role="progressbar"`와 `aria-value*` 필수.

### BottomSheet
- 막: `fixed inset-0 bg-black/40`, fade in 0.3s
- 패널: `max-w-md rounded-t-2xl bg-white`, 최대 높이 `90dvh`, slide up 0.4s
- 손잡이 `h-1.5 w-10 bg-slate-300`, 제목 `text-lg font-bold`, 부제 `text-sm text-muted`
- 닫기(X)는 스크롤과 상관없이 항상 위에 보인다. 내용만 안에서 스크롤.
- 막 클릭·ESC로 닫힌다.

### PageHeader
← 버튼(44px) + 가운데 제목(`text-lg font-bold`) + 균형용 빈 44px.
앱 안에서 왔으면 뒤로, 링크·QR로 바로 들어왔으면 `parentHref`로 간다.

### Spinner
lucide `Loader2`, 20px, `animate-spin text-subtle`, `role="status"`. 유일한 회전 애니메이션.

## 7. 퀴즈 선택지 상태 (`components/quiz/AnswerButton.tsx`)

`rounded-lg border px-4 py-3 text-sm`, 여러 개 고를 수 있다(토글).

| 상태 | 테두리 | 바탕 | 글자 | 아이콘 |
|---|---|---|---|---|
| 기본 | `border` | white | slate-900 | — |
| 선택 (제출 전) | violet-400 | violet-50 | violet-700 | ✓ |
| 정답 (제출 후) | emerald-400 | emerald-50 | emerald-700 | ✓ |
| 내가 고른 오답 | red-400 | red-50 | red-700 | ✕ |
| 나머지 (제출 후) | `border` | `surface-alt` | `subtle` | — |

색만으로 구분하지 않도록 ✓/✕ 아이콘을 함께 쓴다.

## 8. 애니메이션 (`globals.css`)

| 이름 | 동작 | 쓰임 |
|---|---|---|
| `fade-in` | opacity 0 → 1 | 시트 막 (0.3s ease-in) |
| `slide-up` | opacity 0 → 1, 8px 아래에서 위로 | 시트 패널 (0.4s ease-out) |
| `spin` | 회전 | Spinner만 |
| transition | `transition-colors`, `transition-shadow`, `transition-[width]` | hover, 진행 막대 |

## 9. 접근성

- 누르는 곳은 44px 이상 (헤더 버튼 `h-11 w-11`).
- 아이콘만 있는 버튼에는 `aria-label` ("뒤로 가기", "더보기", "닫기", "즐겨찾기 추가").
- 토글에는 `aria-pressed` (선택지, 즐겨찾기 별).
- 포커스 표시는 모두 `focus-visible:ring-2 ring-violet-500` (사진 위 닫기 버튼만 흰색).
- 진행 막대 `role="progressbar"`, 시트 `role="dialog" aria-modal`, 로딩 `role="status"`.

---

## 부록: 정리 기록

처음 문서를 쓸 때 코드와 어긋났던 5가지는 고쳤다.

1. 컴포넌트에 직접 쓰던 색 값(`#ebe9f5`, `#f5f4fb` 등)을 토큰 클래스로 바꿨다.
2. 초록이던 포커스 테두리(즐겨찾기 버튼, 사진 확대, 전체 통계 별)를 보라로 맞췄다.
3. 행 컴포넌트(`OptionRow`, `ExternalLinkRow`, `TopicRow`)에도 `shadow-sm`을 넣었다.
4. 회색 글자 토큰을 진하게 바꿨다(`muted` `#64748b`→`#475569`, `subtle` `#94a3b8`→`#606b7e`). Badge 글자도 진한 단계로 바꿨다.
5. 한글 글꼴을 Noto Sans KR로 정했다.

6. 통계·결과 화면의 정답률 숫자를 700 단계로 바꿨다(`emerald-500` 2.5:1 → `emerald-700` 5.5:1).
7. 남은 연한 의미 색 글자(오류 문구, 오답률, 타이머, 학습 카드 태그, "초심찾기" 라벨)도 같은 규칙으로 바꿨다. 아이콘은 500 단계 그대로.
