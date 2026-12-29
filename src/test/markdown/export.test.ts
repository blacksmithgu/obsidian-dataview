import { DEFAULT_SETTINGS } from "settings";
import { markdownTable } from "ui/export/markdown";

jest.mock("ui/views/task-view", () => ({}));

describe("markdownTable", () => {
    test("keeps multiline headers and list entries in one row", () => {
        const table = markdownTable(["A\r\nB"], [[["a\nb", "c\rd"]]]);
        const lines = table.trimEnd().split("\n");

        expect(lines).toHaveLength(3);
        expect(lines[0]).toContain("A<br>B");
        expect(lines[2]).toContain("<ul><li>a<br>b</li><li>c<br>d</li></ul>");
    });

    test("uses spaces instead of HTML when exporting plain Markdown", () => {
        const table = markdownTable(["A\nB"], [["a\r\nb|c"]], { ...DEFAULT_SETTINGS, allowHtml: false });

        expect(table.trimEnd().split("\n")).toHaveLength(3);
        expect(table).toContain("A B");
        expect(table).toContain("a b\\|c");
        expect(table).not.toContain("<br>");
    });
});
