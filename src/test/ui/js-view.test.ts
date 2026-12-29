import { DEFAULT_SETTINGS, DataviewSettings } from "settings";
import type { DataviewApi } from "api/plugin-api";
import { DataviewInlineJSRenderer, DataviewJSRenderer } from "ui/views/js-view";

function makeApi(settings: DataviewSettings): DataviewApi {
    return {
        index: { pages: new Map(), revision: 0 },
        app: { workspace: { on: () => ({}) } },
        settings,
    } as unknown as DataviewApi;
}

describe("DataviewJSRenderer", () => {
    beforeAll(() => {
        (HTMLElement.prototype as any).createEl = function (tag: string, options?: { cls?: string[]; text?: string }) {
            const el = document.createElement(tag);
            if (options?.cls) el.classList.add(...options.cls);
            if (options?.text !== undefined) el.textContent = options.text;
            this.appendChild(el);
            return el;
        };
        (HTMLElement.prototype as any).createSpan = function (options?: { cls?: string[]; text?: string }) {
            return (this as any).createEl("span", options);
        };
        (HTMLElement.prototype as any).appendText = function (text: string) {
            this.appendChild(document.createTextNode(text));
        };
    });

    afterEach(() => {
        delete (globalThis as any).__dataviewTestComponents;
        delete (globalThis as any).__dataviewTestRuns;
        delete (globalThis as any).__dataviewTestFirst;
        delete (globalThis as any).__dataviewTestSecond;
    });

    test("unloads the previous run's components when re-rendering", async () => {
        const settings = { ...DEFAULT_SETTINGS, enableDataviewJs: true };
        const container = document.createElement("div");
        (container as any).onNodeInserted = () => ({});
        (container as any).isShown = () => true;
        const renderer = new DataviewJSRenderer(
            makeApi(settings),
            `
                globalThis.__dataviewTestRuns = (globalThis.__dataviewTestRuns ?? 0) + 1;
                globalThis.__dataviewTestComponents = globalThis.__dataviewTestComponents ?? [];
                globalThis.__dataviewTestComponents.push(dv.component);
                dv.paragraph("run " + globalThis.__dataviewTestRuns);
            `,
            container,
            "test.md"
        );

        renderer.load();
        await new Promise(resolve => setTimeout(resolve, 0));
        const firstComponent = (globalThis as any).__dataviewTestComponents[0];
        expect((firstComponent as any)._loaded).toBe(true);
        expect((firstComponent as any)._children).toHaveLength(1);

        await renderer.render();
        await new Promise(resolve => setTimeout(resolve, 0));
        const components = (globalThis as any).__dataviewTestComponents;

        expect(components).toHaveLength(2);
        expect(components[0]).not.toBe(components[1]);
        expect((firstComponent as any)._loaded).toBe(false);
        expect((firstComponent as any)._children[0]._loaded).toBe(false);
        expect((renderer as any)._children).toHaveLength(1);
        expect(container.textContent).toBe("run 2");
    });

    test("unloads the failing run's component when evaluation errors", async () => {
        const settings = { ...DEFAULT_SETTINGS, enableDataviewJs: true };
        const container = document.createElement("div");
        (container as any).onNodeInserted = () => ({});
        (container as any).isShown = () => true;
        const renderer = new DataviewJSRenderer(makeApi(settings), `throw new Error("boom");`, container, "test.md");

        renderer.load();
        await new Promise(resolve => setTimeout(resolve, 0));

        expect((renderer as any)._children).toHaveLength(0);
        expect(container.textContent).toContain("boom");
    });

    test("keeps a newer run's component when a superseded run fails", async () => {
        const settings = { ...DEFAULT_SETTINGS, enableDataviewJs: true };
        const container = document.createElement("div");
        (container as any).onNodeInserted = () => ({});
        (container as any).isShown = () => true;
        let rejectFirst!: (error: Error) => void;
        let resolveSecond!: () => void;
        (globalThis as any).__dataviewTestFirst = new Promise((_, reject) => {
            rejectFirst = reject;
        });
        (globalThis as any).__dataviewTestSecond = new Promise<void>(resolve => {
            resolveSecond = resolve;
        });
        const renderer = new DataviewJSRenderer(
            makeApi(settings),
            `
                globalThis.__dataviewTestRuns = (globalThis.__dataviewTestRuns ?? 0) + 1;
                globalThis.__dataviewTestComponents = globalThis.__dataviewTestComponents ?? [];
                globalThis.__dataviewTestComponents.push(dv.component);
                if (globalThis.__dataviewTestRuns === 1) {
                    await globalThis.__dataviewTestFirst;
                } else {
                    await globalThis.__dataviewTestSecond;
                    dv.paragraph("second");
                }
            `,
            container,
            "test.md"
        );

        renderer.load();
        const secondRender = renderer.render();
        rejectFirst(new Error("stale failure"));
        await new Promise(resolve => setTimeout(resolve, 0));
        resolveSecond();
        await secondRender;
        await new Promise(resolve => setTimeout(resolve, 0));

        const [firstComponent, secondComponent] = (globalThis as any).__dataviewTestComponents;
        expect((firstComponent as any)._loaded).toBe(false);
        expect((secondComponent as any)._loaded).toBe(true);
        expect((secondComponent as any)._children).toHaveLength(1);
        expect((renderer as any)._children).toHaveLength(1);
        expect((renderer as any)._children[0]).toBe(secondComponent);
        expect(container.textContent).toBe("second");
    });

    test("unloads the previous run's components for inline JS queries", async () => {
        const settings = { ...DEFAULT_SETTINGS, enableDataviewJs: true, enableInlineDataviewJs: true };
        const root = document.createElement("div");
        const container = document.createElement("div");
        const target = document.createElement("code");
        root.appendChild(container);
        container.appendChild(target);
        (container as any).onNodeInserted = () => ({});
        (container as any).isShown = () => true;
        const renderer = new DataviewInlineJSRenderer(
            makeApi(settings),
            `
                globalThis.__dataviewTestRuns = (globalThis.__dataviewTestRuns ?? 0) + 1;
                globalThis.__dataviewTestComponents = globalThis.__dataviewTestComponents ?? [];
                globalThis.__dataviewTestComponents.push(dv.component);
                dv.paragraph("run " + globalThis.__dataviewTestRuns);
            `,
            container,
            target,
            "test.md"
        );

        renderer.load();
        await new Promise(resolve => setTimeout(resolve, 0));
        const firstComponent = (globalThis as any).__dataviewTestComponents[0];
        expect((firstComponent as any)._loaded).toBe(true);
        expect((firstComponent as any)._children).toHaveLength(1);

        await renderer.render();
        await new Promise(resolve => setTimeout(resolve, 0));
        const components = (globalThis as any).__dataviewTestComponents;

        expect(components).toHaveLength(2);
        expect(components[0]).not.toBe(components[1]);
        expect((firstComponent as any)._loaded).toBe(false);
        expect((firstComponent as any)._children[0]._loaded).toBe(false);
        expect((renderer as any)._children).toHaveLength(1);
        expect(container.textContent).toBe("run 2");
    });
});
