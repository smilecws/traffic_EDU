import { describe, expect, it } from "vitest";
import { diffLines, extractLines, renderChanges } from "../check-prep-guide.mjs";

const page = (body, head = "") =>
  `<html><body>${head}<div class="conts-detail-wrap">${body}</div><!-- e : contents--><footer>바닥글</footer></body></html>`;

const BODY = `
  <dl><dt><strong>학과 시험</strong></dt>
  <dd><strong>수수료 :</strong> 10,000원, 원동기 8,000원</dd>
  <dd><b>접수</b><ul><li>인터넷 예약 : 불가</li></ul></dd></dl>
  <script>var x = 1;</script><!-- 주석 -->`;

describe("extractLines", () => {
  it("본문만 줄 단위 텍스트로 뽑는다", () => {
    const lines = extractLines(page(BODY, "<header>머리글</header>"));
    expect(lines).toEqual([
      "학과 시험",
      "수수료 : 10,000원, 원동기 8,000원",
      "접수",
      "인터넷 예약 : 불가",
    ]);
  });

  it("공백·엔티티 차이는 무시하고 해석한다", () => {
    const lines = extractLines(page("<li>  A&nbsp;&amp;   B \n</li>"));
    expect(lines).toEqual(["A & B"]);
  });

  it("본문 표식이 없으면 빈 배열(= 조회 실패로 다룸)", () => {
    expect(extractLines("<html>차단됨</html>")).toEqual([]);
  });
});

describe("diffLines", () => {
  it("바뀐 줄을 삭제/추가로 나눈다", () => {
    const d = diffLines(["a", "인터넷 예약 : 가능", "c"], ["a", "인터넷 예약 : 불가", "c"]);
    expect(d.removed).toEqual(["인터넷 예약 : 가능"]);
    expect(d.added).toEqual(["인터넷 예약 : 불가"]);
  });

  it("같으면 비어 있다", () => {
    expect(diffLines(["a", "b"], ["a", "b"])).toEqual({ added: [], removed: [] });
  });

  it("중복 줄은 개수까지 센다", () => {
    const d = diffLines(["신분증, 응시원서"], ["신분증, 응시원서", "신분증, 응시원서"]);
    expect(d.added).toEqual(["신분증, 응시원서"]);
    expect(d.removed).toEqual([]);
  });
});

describe("renderChanges", () => {
  it("삭제·추가 내용을 모두 담는다", () => {
    const md = renderChanges({ added: ["새 줄"], removed: ["옛 줄"] });
    expect(md).toContain("- 옛 줄");
    expect(md).toContain("- 새 줄");
  });
});
