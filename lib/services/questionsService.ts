import type { Choice, Question } from "@/lib/types";

/** 원본 JSON(public/data/questions_kor.json) 스키마 — snake_case 유지. */
interface RawQuestion {
  question_number: number;
  question: string;
  choices: Record<string, string>;
  answers: number[];
  explanation: string;
  image: string[] | null;
  image_explanation: string[] | null;
  explanation_image: string[] | null;
  video: string | null;
  /** 문제 분야(13분류) — 원본이 문항마다 들고 있다. lib/data/questionCategories.ts 참고. */
  category: string;
}

/** 원본 상대경로(questions_images/...)를 public 서빙 경로(/...)로 변환. */
function toPublicPath(p: string): string {
  return p.startsWith("/") ? p : `/${p}`;
}

/** 원본 한 건을 앱 도메인 타입(Question)으로 정규화한다. */
function normalize(raw: RawQuestion): Question {
  const choices: Choice[] = Object.entries(raw.choices)
    .map(([key, text]) => ({ id: Number(key), text }))
    .sort((a, b) => a.id - b.id);

  return {
    id: String(raw.question_number),
    number: raw.question_number,
    category: raw.category,
    question: raw.question,
    choices,
    answerIds: raw.answers,
    explanation: raw.explanation,
    images: raw.image?.map(toPublicPath),
    imageNotes: raw.image_explanation ?? undefined,
    explanationImages: raw.explanation_image?.map(toPublicPath),
    video: raw.video ? toPublicPath(raw.video) : undefined,
  };
}

/**
 * 정적 문제 데이터(questions_kor.json)를 로드해 정규화한다.
 * 분야(category)가 원본에 들어 있으므로 보조 매핑 파일을 읽지 않는다.
 */
export async function loadQuestions(): Promise<Question[]> {
  const questionsRes = await fetch("/data/questions_kor.json");

  if (!questionsRes.ok) {
    throw new Error(`문제 데이터 로드 실패: ${questionsRes.status}`);
  }

  const raw = (await questionsRes.json()) as RawQuestion[];

  return raw.map(normalize);
}
