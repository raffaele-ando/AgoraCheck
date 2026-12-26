/**
 * Tipi minimi per la sola porzione di Playwright usata dagli script di
 * manutenzione in questa cartella (rigenerazione di icone e loghi).
 *
 * Playwright non è una dipendenza del progetto — pesa centinaia di MB e serve
 * a poche persone, di rado — quindi non c'è il pacchetto reale da cui prendere
 * i tipi. Chi deve lanciare questi script lo installa al momento
 * (`npm i -D playwright`); questo file esiste solo perché `tsc --noEmit`
 * continui a funzionare (e questi script restino TypeScript vero, non solo
 * JavaScript rinominato) anche quando playwright NON è installato.
 *
 * Copre solo le chiamate che questi script usano davvero: non è, e non vuole
 * essere, un sostituto dei tipi ufficiali.
 */
declare module "playwright" {
  type Nome = { name?: string | RegExp; exact?: boolean };
  type Attesa = { timeout?: number };
  export interface Locator {
    screenshot(options?: { path?: string; omitBackground?: boolean }): Promise<Buffer>;
    first(): Locator;
    last(): Locator;
    nth(i: number): Locator;
    filter(o: { visible?: boolean; hasText?: string | RegExp }): Locator;
    locator(selector: string, o?: { hasText?: string | RegExp }): Locator;
    getByRole(role: string, o?: Nome): Locator;
    getByLabel(t: string | RegExp, o?: { exact?: boolean }): Locator;
    count(): Promise<number>;
    click(o?: Attesa): Promise<void>;
    tap(o?: Attesa): Promise<void>;
    dblclick(): Promise<void>;
    focus(): Promise<void>;
    fill(t: string): Promise<void>;
    press(k: string): Promise<void>;
    selectOption(v: string | { index: number }): Promise<string[]>;
    setInputFiles(f: string): Promise<void>;
    waitFor(o?: { state?: "visible" | "hidden" } & Attesa): Promise<void>;
    isVisible(): Promise<boolean>;
    isDisabled(): Promise<boolean>;
    innerText(): Promise<string>;
    inputValue(): Promise<string>;
    allInnerTexts(): Promise<string[]>;
    getAttribute(n: string): Promise<string | null>;
    boundingBox(): Promise<{ x: number; y: number; width: number; height: number } | null>;
    evaluate<T>(f: (e: HTMLElement) => T): Promise<T>;
    evaluateAll<T>(f: (e: HTMLElement[]) => T): Promise<T>;
  }
  export interface Download {
    suggestedFilename(): string;
    path(): Promise<string>;
  }
  export interface Page {
    goto(url: string): Promise<unknown>;
    goBack(): Promise<unknown>;
    reload(): Promise<unknown>;
    url(): string;
    setContent(html: string): Promise<void>;
    locator(selector: string, o?: { hasText?: string | RegExp }): Locator;
    getByRole(role: string, o?: Nome): Locator;
    getByLabel(t: string | RegExp, o?: { exact?: boolean }): Locator;
    evaluate<T>(f: () => T | Promise<T>): Promise<T>;
    evaluate<T, Arg>(f: (arg: Arg) => T | Promise<T>, arg: Arg): Promise<T>;
    waitForTimeout(ms: number): Promise<void>;
    setDefaultTimeout(ms: number): void;
    screenshot(o?: { path?: string }): Promise<Buffer>;
    on(e: "pageerror", f: (e: Error) => void): void;
    on(e: "download", f: (d: Download) => void): void;
    on(e: "dialog", f: (d: { message(): string; dismiss(): Promise<void> }) => void): void;
    context(): BrowserContext;
    keyboard: { press(k: string): Promise<void>; type(t: string, o?: { delay?: number }): Promise<void> };
    mouse: {
      move(x: number, y: number, o?: { steps?: number }): Promise<void>;
      down(): Promise<void>;
      up(): Promise<void>;
    };
    clock: { install(o: { time: Date }): Promise<void> };
    close(): Promise<void>;
  }
  export interface BrowserContext {
    newPage(): Promise<Page>;
    newCDPSession(p: Page): Promise<{ send(m: string, o?: object): Promise<unknown> }>;
    addInitScript<A>(f: (a: A) => void, a: A): Promise<void>;
    addInitScript(s: { content: string }): Promise<void>;
    close(): Promise<void>;
  }
  export interface Schermo {
    viewport?: { width: number; height: number };
    deviceScaleFactor?: number;
    hasTouch?: boolean;
    isMobile?: boolean;
    permissions?: string[];
    acceptDownloads?: boolean;
  }
  export interface Browser {
    newPage(options?: Schermo): Promise<Page>;
    newContext(options?: Schermo): Promise<BrowserContext>;
    close(): Promise<void>;
  }
  export const chromium: { launch(options?: { executablePath?: string; args?: string[] }): Promise<Browser> };
}
