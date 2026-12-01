import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { CategoryWrongRateChart } from "@/components/stats/CategoryWrongRateChart";
import type { GlobalCategoryEntry } from "@/lib/types";
import { QUESTION_CATEGORIES } from "@/lib/data/questionCategories";

const entry = (
  category: string,
  attempts: number,
  wrong: number,
): GlobalCategoryEntry => ({
  category,
  attempts,
  wrong,
  wrongRate: wrong / attempts,
});

describe("CategoryWrongRateChart", () => {
  it("주제 목록이 비면 안내만 띄운다", () => {
    render(<CategoryWrongRateChart categories={[]} minAttempts={3} />);

    expect(
      screen.getByText(/아직 주제별로 보여 줄 만큼 응답이 모이지 않았습니다/),
    ).toBeInTheDocument();
    expect(screen.getByText(/3회 이상 응답이 쌓이면/)).toBeInTheDocument();
  });

  it("minAttempts가 없으면 기준 문구 없이 안내한다", () => {
    render(<CategoryWrongRateChart categories={[]} />);

    expect(screen.queryByText(/이상 응답이 쌓이면/)).not.toBeInTheDocument();
  });

  it("주제 이름을 짧은 라벨로 바꿔 보여 준다", () => {
    render(
      <CategoryWrongRateChart categories={[entry("신호/교차로", 10, 4)]} />,
    );

    expect(screen.getByText("신호·교차로")).toBeInTheDocument();
  });

  it("목록에 없는 주제는 원래 이름을 그대로 쓴다", () => {
    render(<CategoryWrongRateChart categories={[entry("새분야", 10, 4)]} />);

    expect(screen.getByText("새분야")).toBeInTheDocument();
  });

  it("오답률을 퍼센트로 적는다", () => {
    render(
      <CategoryWrongRateChart categories={[entry("신호/교차로", 10, 4)]} />,
    );

    expect(screen.getByText("40%")).toBeInTheDocument();
  });

  it("호버 없이도 읽히게 응답·오답 수를 글자로 적는다", () => {
    render(
      <CategoryWrongRateChart categories={[entry("신호/교차로", 10, 4)]} />,
    );

    expect(screen.getByText("응답 10회 중 4회 오답")).toBeInTheDocument();
  });

  it("막대에 분야와 오답률을 담은 접근성 이름을 붙인다", () => {
    render(
      <CategoryWrongRateChart categories={[entry("속도/과속", 8, 6)]} />,
    );

    expect(
      screen.getByRole("img", { name: "속도·과속 오답률 75퍼센트" }),
    ).toBeInTheDocument();
  });

  it("받은 순서를 그대로 그린다 — 정렬은 집계 쪽 책임이다", () => {
    render(
      <CategoryWrongRateChart
        categories={[
          entry("속도/과속", 10, 9),
          entry("신호/교차로", 10, 3),
          entry("차로/통행방법", 10, 1),
        ]}
      />,
    );

    const labels = screen
      .getAllByRole("img")
      .map((el) => el.getAttribute("aria-label"));
    expect(labels).toEqual([
      "속도·과속 오답률 90퍼센트",
      "신호·교차로 오답률 30퍼센트",
      "차로·통행방법 오답률 10퍼센트",
    ]);
  });

  it("막대 길이는 오답률 비율을 그대로 쓴다", () => {
    const { container } = render(
      <CategoryWrongRateChart categories={[entry("속도/과속", 4, 1)]} />,
    );
    const fill = container.querySelector<HTMLElement>('[style*="width"]');

    expect(fill?.style.width).toBe("25%");
  });

  it("계열이 하나뿐이라 범례를 두지 않는다", () => {
    render(
      <CategoryWrongRateChart categories={[entry("신호/교차로", 10, 4)]} />,
    );

    expect(screen.queryByText(/범례/)).not.toBeInTheDocument();
  });
});

describe("CategoryWrongRateChart 기하 방어", () => {
  it("비율이 1을 넘어도 막대가 트랙을 넘지 않는다", () => {
    const { container } = render(
      <CategoryWrongRateChart
        categories={[
          { category: "속도/과속", attempts: 4, wrong: 9, wrongRate: 2.25 },
        ]}
      />,
    );
    const fill = container.querySelector<HTMLElement>('[style*="width"]');

    expect(fill?.style.width).toBe("100%");
  });

  it("음수 비율이 들어와도 막대가 사라지기만 한다", () => {
    const { container } = render(
      <CategoryWrongRateChart
        categories={[
          { category: "속도/과속", attempts: 4, wrong: 0, wrongRate: -0.5 },
        ]}
      />,
    );
    const fill = container.querySelector<HTMLElement>('[style*="width"]');

    expect(fill?.style.width).toBe("0%");
  });

  it("긴 분야 이름은 잘라 내 한 줄을 유지한다 — 수치를 밀어내지 않게", () => {
    const { container } = render(
      <CategoryWrongRateChart
        categories={[{ category: "안전표지/노면표시", attempts: 10, wrong: 5, wrongRate: 0.5 }]}
      />,
    );

    const name = screen.getByText("안전표지·노면표시");
    expect(name.className).toContain("truncate");
    // 수치는 줄어들지 않아야 한다.
    expect(container.querySelector(".shrink-0.text-sm")).not.toBeNull();
  });

  it("13개 분야를 모두 그려도 행이 빠지지 않는다", () => {
    const all = QUESTION_CATEGORIES.map((c, i) => ({
      category: c.value,
      attempts: 20,
      wrong: 20 - i,
      wrongRate: (20 - i) / 20,
    }));
    render(<CategoryWrongRateChart categories={all} />);

    expect(screen.getAllByRole("img")).toHaveLength(13);
  });
});
