import EventEmitter from "events";

/** Basic obsidian abstraction for any file or folder in a vault. */
export abstract class TAbstractFile {
    /**
     * @public
     */
    vault: Vault;
    /**
     * @public
     */
    path: string;
    /**
     * @public
     */
    name: string;
    /**
     * @public
     */
    parent: TFolder;
}

/** Tracks file created/modified time as well as file system size. */
export interface FileStats {
    /** @public */
    ctime: number;
    /** @public */
    mtime: number;
    /** @public */
    size: number;
}

/** A regular file in the vault. */
export class TFile extends TAbstractFile {
    stat: FileStats;
    basename: string;
    extension: string;
}

/** A folder in the vault. */
export class TFolder extends TAbstractFile {
    children: TAbstractFile[];

    isRoot(): boolean {
        return false;
    }
}

export class Vault extends EventEmitter {
    getFiles() {
        return [];
    }
    trigger(name: string, ...data: any[]): void {
        this.emit(name, ...data);
    }
}

export class Component {
    private _loaded = false;
    private _children: Component[] = [];

    load(): void {
        if (this._loaded) return;
        this._loaded = true;
        this.onload();
        for (const child of this._children) child.load();
    }

    onload(): void {}

    unload(): void {
        if (!this._loaded) return;
        this._loaded = false;
        for (const child of this._children) child.unload();
        this.onunload();
    }

    onunload(): void {}

    addChild<T extends Component>(component: T): T {
        this._children.push(component);
        if (this._loaded) component.load();
        return component;
    }

    removeChild<T extends Component>(component: T): T {
        const index = this._children.indexOf(component);
        if (index >= 0) {
            this._children.splice(index, 1);
            component.unload();
        }
        return component;
    }

    registerEvent() {}

    register(_callback: () => any) {}
}

export class MarkdownRenderChild extends Component {
    constructor(public containerEl: HTMLElement) {
        super();
    }
}

export class MarkdownRenderer {
    static async render(
        _app: unknown,
        markdown: string,
        el: HTMLElement,
        _sourcePath: string,
        component: Component
    ): Promise<void> {
        el.textContent = markdown;
        component.addChild(new MarkdownRenderChild(el));
    }

    static renderMarkdown(markdown: string, el: HTMLElement, sourcePath: string, component: Component): Promise<void> {
        return MarkdownRenderer.render(undefined, markdown, el, sourcePath, component);
    }
}
