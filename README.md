This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## 로컬에서 전체 기능 테스트하기

앱의 회차·통계·설문은 모두 Firestore에 있다. 실제 프로젝트(`study-f9e80`)를 건드리지
않고 전부 돌려 보려면 **Firestore 에뮬레이터**를 띄운다.

```bash
# 1) 에뮬레이터 (별도 터미널, Java 필요)
firebase emulators:start --only firestore --project demo-traffic-edu

# 2) 개발 서버
npm run dev

# 3) 검사
npm run type-check   # 타입
npm run lint         # 정적 분석
npm test             # 단위 테스트 (vitest)
npm run test:e2e     # 브라우저 E2E (Playwright)
```

`.env.local`의 에뮬레이터 블록(`FIRESTORE_EMULATOR_HOST` 등)이 있으면 서버·브라우저가
실제 프로젝트 대신 에뮬레이터로 간다. 로컬에서 실제 프로젝트에 붙이려면 그 블록을
주석 처리하고 `study-f9e80` 값을 넣는다. 배포 환경에는 이 변수를 두지 않는다.

### E2E에 대해 알아 둘 것

- **주소는 `localhost:3000`이어야 한다.** `127.0.0.1`로 열면 Next 16이 dev 리소스를
  교차 출처로 보고 막아 JS가 아예 붙지 않는다(화면은 뜨지만 아무것도 눌리지 않는다).
- 테스트 파일은 `e2e/*.e2e.ts`다. `*.test.*`가 아니라서 `npm test`(vitest)가
  집어 가지 않는다.
- 시작 전에 `e2e/support/warmup.ts`가 에뮬레이터 데이터를 비우고 모든 라우트를 한 번
  받아 둔다. `next dev`의 첫 컴파일이 라우트당 5~17초라, 비워 두지 않으면 "앱이 멈췄다"와
  구분할 수 없다.
- 모의고사 40분 타이머는 Playwright의 시계 조작(`page.clock`)으로 검증한다.
