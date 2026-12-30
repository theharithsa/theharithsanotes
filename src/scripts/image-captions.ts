import { Node, type Editor } from "@tiptap/core";
import Image from "@tiptap/extension-image";
import { chartClasses } from "../lib/post-chart.ts";

export const JournalFigure = Node.create({
  name: "journalFigure",
  group: "block",
  content: "block+",
  addAttributes: () => ({
    chartClass: {
      default: null,
      parseHTML: (element: HTMLElement) =>
        chartClasses.find((name) => element.classList.contains(name)) ?? null,
      renderHTML: (attrs) =>
        attrs.chartClass ? { class: attrs.chartClass } : {},
    },
    "data-chart-max": { default: null },
  }),
  parseHTML: () => [{ tag: "figure" }],
  renderHTML: ({ HTMLAttributes }) => ["figure", HTMLAttributes, 0],
});

export const JournalCaption = Node.create({
  name: "journalCaption",
  group: "block",
  content: "inline*",
  parseHTML: () => [{ tag: "figcaption" }],
  renderHTML: () => ["figcaption", 0],
});

export function editImageCaption(editor: Editor, position: number): boolean {
  if (!editor.isEditable) return false;

  return editor.commands.command(({ tr, commands }) => {
    const image = tr.doc.nodeAt(position);
    if (image?.type.name !== "image") return false;

    const figure = editor.schema.nodes.journalFigure;
    const caption = editor.schema.nodes.journalCaption;
    const location = tr.doc.resolve(position);
    const parent = location.parent;

    // Reuse a simple image figure, including captions from older imports.
    if (
      parent.type === figure &&
      !parent.attrs.chartClass &&
      parent.firstChild === image &&
      (parent.childCount === 1 ||
        (parent.childCount === 2 && parent.lastChild?.type === caption))
    ) {
      const afterImage = position + image.nodeSize;
      if (parent.childCount === 1) tr.insert(afterImage, caption.create());
      return commands.setTextSelection(afterImage + 1);
    }

    const index = location.index();
    if (!parent.canReplaceWith(index, index + 1, figure)) return false;
    tr.replaceWith(
      position,
      position + image.nodeSize,
      figure.create(null, [image, caption.create()]),
    );
    return commands.setTextSelection(position + image.nodeSize + 2);
  });
}

export const CaptionedImage = Image.extend({
  addNodeView() {
    return ({ editor, getPos, HTMLAttributes }) => {
      const dom = document.createElement("div");
      dom.className = "cms-image-node";
      dom.contentEditable = "false";
      const image = document.createElement("img");
      image.alt = "";
      for (const key of ["src", "alt", "title", "width", "height"]) {
        const value: unknown = HTMLAttributes[key];
        if (typeof value === "string" || typeof value === "number")
          image.setAttribute(key, String(value));
      }
      const action = document.createElement("button");
      action.type = "button";
      action.className = "cms-image-caption-action cms-quiet-button";
      action.textContent = "Image caption";
      action.hidden = true;
      action.addEventListener("mousedown", (event) => event.preventDefault());
      action.addEventListener("click", () => {
        const position = getPos();
        if (
          typeof position === "number" &&
          !editor.isDestroyed &&
          editImageCaption(editor, position)
        )
          editor.commands.focus();
      });
      image.addEventListener("click", () => {
        const position = getPos();
        if (typeof position === "number" && editor.isEditable)
          editor.chain().focus().setNodeSelection(position).run();
      });
      dom.append(image, action);

      return {
        dom,
        selectNode() {
          dom.classList.add("ProseMirror-selectednode");
          action.hidden = !editor.isEditable;
        },
        deselectNode() {
          dom.classList.remove("ProseMirror-selectednode");
          action.hidden = true;
        },
        stopEvent: (event) =>
          event.target instanceof HTMLElement && action.contains(event.target),
      };
    };
  },
});
