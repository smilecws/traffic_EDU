/**
 * 문제 분야(13분류) — value는 public/data/questions_kor.json의 `category` 값과
 * **정확히 일치**해야 한다. (필터링 시 q.category === value 로 비교하므로 오타 시 매칭 실패)
 *
 * 2026-11-30 문제 데이터 교체로 기존 3분류(question_types.json: 법규/사진·상황/
 * 동영상)를 대체했다. 원본 JSON이 문항마다 분야를 들고 있으므로 별도 매핑
 * 파일이 필요 없고, 신규 문항도 매핑 누락 없이 바로 분류된다.
 *
 * 배열 순서가 화면 노출 순서다 — 교재 흐름(신호→표지→통행→속도→보행자…)을
 * 따르고, 출제 형식으로 묶인 두 분야(사진/동영상)를 끝에 둔다.
 */
export interface QuestionCategoryOption {
  value: string;
  /** 화면 표시용 짧은 라벨 */
  label: string;
}

export const QUESTION_CATEGORIES: QuestionCategoryOption[] = [
  { value: "신호/교차로", label: "신호·교차로" },
  { value: "안전표지/노면표시", label: "안전표지·노면표시" },
  { value: "차로/통행방법", label: "차로·통행방법" },
  { value: "속도/과속", label: "속도·과속" },
  { value: "보행자/교통약자", label: "보행자·교통약자" },
  { value: "이륜차/자전거/PM", label: "이륜차·자전거·PM" },
  { value: "음주/약물/과로", label: "음주·약물·과로" },
  { value: "사고/응급조치/보험", label: "사고·응급조치·보험" },
  { value: "면허/행정처분/처벌", label: "면허·행정처분" },
  { value: "자동차 구조/장치", label: "자동차 구조·장치" },
  { value: "친환경/전기수소차", label: "친환경·전기수소차" },
  { value: "사진 및 상황문제", label: "사진 및 상황" },
  { value: "동영상문제", label: "동영상" },
];
