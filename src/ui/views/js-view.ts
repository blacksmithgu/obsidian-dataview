import { Component } from "obsidian";
import { asyncEvalInContext, DataviewInlineApi } from "api/inline-api";
import { renderErrorPre, renderValue } from "ui/render";
import { DataviewRefreshableRenderer } from "ui/refreshable-view";
import { DataviewApi } from "api/plugin-api";

export class DataviewJSRenderer extends DataviewRefreshableRenderer {
    static PREAMBLE: string = "const dataview = this;const dv = this;";

    private renderComponent?: Component;

    constructor(public api: DataviewApi, public script: string, public container: HTMLElement, public origin: string) {
        super(container, api.index, api.app, api.settings);
    }

    private clearRenderComponent() {
        if (this.renderComponent) this.disposeRenderComponent(this.renderComponent);
    }

    /** Unloads and detaches the active run's component; returns whether it was still the active run. */
    private disposeRenderComponent(component: Component): boolean {
        if (this.renderComponent !== component) return false;
        this.renderComponent = undefined;
        this.removeChild(component);
        return true;
    }

    async render() {
        this.clearRenderComponent();
        this.container.innerHTML = "";
        if (!this.settings.enableDataviewJs) {
            this.containerEl.innerHTML = "";
            renderErrorPre(
                this.container,
                "Dataview JS queries are disabled. You can enable them in the Dataview settings."
            );
            return;
        }

        const component = this.addChild(new Component());
        this.renderComponent = component;

        // Assume that the code is javascript, and try to eval it.
        try {
            await asyncEvalInContext(
                DataviewJSRenderer.PREAMBLE + this.script,
                new DataviewInlineApi(this.api, component, this.container, this.origin)
            );
        } catch (e) {
            if (!this.disposeRenderComponent(component)) return;
            this.containerEl.innerHTML = "";
            renderErrorPre(this.container, "Evaluation Error: " + e.stack);
        }
    }
}

/** Inline JS renderer accessible using '=$' by default. */
export class DataviewInlineJSRenderer extends DataviewRefreshableRenderer {
    static PREAMBLE: string = "const dataview = this;const dv=this;";

    // The box that the error is rendered in, if relevant.
    errorbox?: HTMLElement;

    private renderComponent?: Component;

    constructor(
        public api: DataviewApi,
        public script: string,
        public container: HTMLElement,
        public target: HTMLElement,
        public origin: string
    ) {
        super(container, api.index, api.app, api.settings);
    }

    private clearRenderComponent() {
        if (this.renderComponent) this.disposeRenderComponent(this.renderComponent);
    }

    /** Unloads and detaches the active run's component; returns whether it was still the active run. */
    private disposeRenderComponent(component: Component): boolean {
        if (this.renderComponent !== component) return false;
        this.renderComponent = undefined;
        this.removeChild(component);
        return true;
    }

    async render() {
        this.errorbox?.remove();
        this.clearRenderComponent();
        if (!this.settings.enableDataviewJs || !this.settings.enableInlineDataviewJs) {
            let temp = document.createElement("span");
            temp.innerText = "(disabled; enable in settings)";
            this.target.replaceWith(temp);
            this.target = temp;
            return;
        }

        const component = this.addChild(new Component());
        this.renderComponent = component;

        // Assume that the code is javascript, and try to eval it.
        try {
            let temp = document.createElement("span");
            let result = await asyncEvalInContext(
                DataviewInlineJSRenderer.PREAMBLE + this.script,
                new DataviewInlineApi(this.api, component, temp, this.origin)
            );
            this.target.replaceWith(temp);
            this.target = temp;
            if (result === undefined) return;

            renderValue(this.api.app, result, temp, this.origin, component, this.settings, false);
        } catch (e) {
            if (!this.disposeRenderComponent(component)) return;
            this.errorbox = this.container.createEl("div");
            renderErrorPre(this.errorbox, "Dataview (for inline JS query '" + this.script + "'): " + e);
        }
    }
}
