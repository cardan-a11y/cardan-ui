# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: test/browser/contrast.spec.ts >> token contrast: template
- Location: test/browser/contrast.spec.ts:5:1

# Error details

```
TypeError: Invalid URL
```

# Test source

```ts
  14  |  * `otherOrigins.answer()`. Nothing leaves the page for a third party in a
  15  |  * test; the server's own requests (Nitro) are not seen here. The layer's specs
  16  |  * get it from ./test.ts; a project wraps its own `test`:
  17  |  *
  18  |  * ```ts
  19  |  * export const test = withOtherOrigins(withConsole(base, expect), expect);
  20  |  *
  21  |  * test('…', async ({ page, otherOrigins }) => {
  22  |  *   otherOrigins.answer((url) => url.host === 'pay.example.com', { body: 'Paid' });
  23  |  * });
  24  |  * ```
  25  |  *
  26  |  * A route of the page (`page.route()`, as withApi() installs) runs before
  27  |  * this one, so its own answers win. A project's own backend on another
  28  |  * origin, such as a stand-in the suite starts, goes through with `allow`:
  29  |  *
  30  |  * ```ts
  31  |  * withOtherOrigins(base, expect, {
  32  |  *   allow: (url) => url.origin === 'http://localhost:8001',
  33  |  * });
  34  |  * ```
  35  |  */
  36  | 
  37  | export interface OtherOriginsOptions {
  38  |   /** Whether a request's URL is the project's own: it goes through, unrecorded */
  39  |   allow?: (url: URL) => boolean;
  40  | }
  41  | 
  42  | export type OriginAnswer = {
  43  |   status?: number;
  44  |   body?: string | Buffer;
  45  |   contentType?: string;
  46  | };
  47  | 
  48  | export class OtherOrigins {
  49  |   /** What was aborted, as `GET https://…`; fails the test */
  50  |   readonly unanswered: string[] = [];
  51  |   private answers: {
  52  |     match: (url: URL) => boolean;
  53  |     answer: OriginAnswer;
  54  |     label: string;
  55  |     count: number;
  56  |   }[] = [];
  57  | 
  58  |   /**
  59  |    * Answers the requests that match, at least one of which must come: one
  60  |    * that never came fails the test, so a request that is gone leaves the test
  61  |    */
  62  |   answer(
  63  |     match: (url: URL) => boolean,
  64  |     answer: OriginAnswer = {},
  65  |     label = String(match),
  66  |   ) {
  67  |     this.answers.push({ match, answer, label, count: 0 });
  68  |   }
  69  | 
  70  |   /** @internal The answer for a request, or undefined after recording it */
  71  |   answerFor(request: Request): OriginAnswer | undefined {
  72  |     const url = new URL(request.url());
  73  |     const found = this.answers.find((a) => a.match(url));
  74  |     if (found) {
  75  |       found.count++;
  76  |       return found.answer;
  77  |     }
  78  |     this.unanswered.push(`${request.method()} ${request.url()}`);
  79  |     return undefined;
  80  |   }
  81  | 
  82  |   /** What fails the test so far, which no longer counts: for a test that checks it itself */
  83  |   take(): string[] {
  84  |     const problems = this.problems();
  85  |     this.unanswered.splice(0);
  86  |     this.answers = [];
  87  |     return problems;
  88  |   }
  89  | 
  90  |   /** What fails the test */
  91  |   problems(): string[] {
  92  |     return [
  93  |       ...this.unanswered,
  94  |       ...this.answers
  95  |         .filter((a) => a.count === 0)
  96  |         .map((a) => `an answered origin was never asked: ${a.label}`),
  97  |     ];
  98  |   }
  99  | }
  100 | 
  101 | /** The project's `test` with an `otherOrigins` fixture that every test gets */
  102 | export function withOtherOrigins<
  103 |   T extends PlaywrightTestArgs & PlaywrightTestOptions,
  104 |   W extends PlaywrightWorkerArgs & PlaywrightWorkerOptions,
  105 | >(base: TestType<T, W>, expect: Expect, options: OtherOriginsOptions = {}) {
  106 |   // As in withApi(): extend the base as Playwright's own, give back the caller's
  107 |   const plain = base as unknown as TestType<
  108 |     PlaywrightTestArgs & PlaywrightTestOptions,
  109 |     PlaywrightWorkerArgs & PlaywrightWorkerOptions
  110 |   >;
  111 |   return plain.extend<{ otherOrigins: OtherOrigins }>({
  112 |     otherOrigins: [
  113 |       async ({ context, baseURL }, use) => {
> 114 |         const origin = new URL(baseURL!).origin;
      |                        ^ TypeError: Invalid URL
  115 |         const guard = new OtherOrigins();
  116 |         await context.route(
  117 |           (url) =>
  118 |             url.origin !== origin &&
  119 |             /^https?:$/.test(url.protocol) &&
  120 |             !options.allow?.(url),
  121 |           (route) => {
  122 |             const answer = guard.answerFor(route.request());
  123 |             if (!answer) return route.abort('blockedbyclient');
  124 |             return route.fulfill({
  125 |               status: answer.status ?? 200,
  126 |               contentType: answer.contentType,
  127 |               // A fetch from the page may read it
  128 |               headers: { 'Access-Control-Allow-Origin': '*' },
  129 |               body: answer.body ?? '',
  130 |             });
  131 |           },
  132 |         );
  133 |         await use(guard);
  134 |         expect(
  135 |           guard.problems(),
  136 |           'requests to other origins no test answered',
  137 |         ).toEqual([]);
  138 |       },
  139 |       { auto: true },
  140 |     ],
  141 |   }) as unknown as TestType<T & { otherOrigins: OtherOrigins }, W>;
  142 | }
  143 | 
```