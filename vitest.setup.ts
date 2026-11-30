// @testing-library/jest-dom 매처(toBeInTheDocument, toBeDisabled 등)를 등록한다.
// devDependencies에 이미 들어 있었지만 setupFiles에 연결돼 있지 않아 쓰이지 않았다.
import "@testing-library/jest-dom/vitest";
import { configure } from "@testing-library/react";

/**
 * `findBy...`와 `waitFor`의 대기 시간을 5초로 늘린다(기본 1초).
 *
 * 데이터를 받아 그리는 컴포넌트 테스트(react-query + fetch)는 1초 안에 못 끝날
 * 때가 있다. 기계가 바쁠 때만 터지므로 "코드가 깨졌다"와 구별되지 않고,
 * 실제로 한 번 그렇게 오진했다 — 개발 서버가 재컴파일하는 동안 전체 스위트를
 * 돌렸더니 SessionCalendar 테스트만 절반쯤 실패했다.
 *
 * 통과를 기다리는 시간이 길어지는 게 아니라, **실패를 확정하는** 시간이
 * 길어질 뿐이다. 통과하는 테스트는 조건이 맞는 즉시 끝난다.
 */
configure({ asyncUtilTimeout: 5000 });
