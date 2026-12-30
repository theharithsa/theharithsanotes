import test from "node:test";
import assert from "node:assert/strict";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import {
  CaptionedImage,
  JournalCaption,
  JournalFigure,
  editImageCaption,
} from "../src/scripts/image-captions.ts";
import { sanitizePostHtml } from "../src/lib/post-html.ts";

const image = {
  type: "image",
  attrs: { src: "https://example.com/photo.webp", alt: "A tree", width: 640 },
};

function withEditor(content, check) {
  const editor = new Editor({
    element: null,
    extensions: [StarterKit, CaptionedImage, JournalFigure, JournalCaption],
    content: { type: "doc", content },
  });
  try {
    check(editor);
  } finally {
    editor.destroy();
  }
}

test("the caption command wraps a bare image, focuses its caption and leaves neighboring prose intact", () => {
  const prose = {
    type: "paragraph",
    content: [{ type: "text", text: "Keep this paragraph." }],
  };
  withEditor([image, prose], (editor) => {
    assert.equal(editImageCaption(editor, 0), true);
    assert.equal(
      editor.state.selection.$from.parent.type.name,
      "journalCaption",
    );
    editor.commands.insertContent({ type: "text", text: "Under the tree" });
    const [figure, after] = editor.getJSON().content;
    assert.equal(figure.type, "journalFigure");
    assert.deepEqual(
      { ...figure.content[0].attrs },
      {
        src: image.attrs.src,
        alt: image.attrs.alt,
        title: null,
        width: 640,
        height: null,
      },
    );
    assert.equal(figure.content[1].content[0].text, "Under the tree");
    assert.deepEqual(after, prose);
  });
});

test("captioning a selected image reuses its existing figure and caption", () => {
  const caption = {
    type: "journalCaption",
    content: [{ type: "text", text: "Existing caption" }],
  };
  withEditor(
    [{ type: "journalFigure", content: [image, caption] }],
    (editor) => {
      const original = editor.getJSON();
      assert.equal(editImageCaption(editor, 1), true);
      assert.deepEqual(editor.getJSON(), original);
      assert.equal(
        editor.state.selection.$from.parent.textContent,
        "Existing caption",
      );
    },
  );
});

test("the reader sanitization preserves a figure caption as part of the article", () => {
  const html =
    '<figure><img src="https://example.com/photo.webp" alt="A tree"><figcaption>Under the tree</figcaption></figure>';
  for (const responsive of [false, true]) {
    const rendered = sanitizePostHtml(html, responsive);
    assert.match(
      rendered,
      /<figure><img[^>]*alt="A tree"[^>]*\/><figcaption>Under the tree<\/figcaption><\/figure>/,
    );
  }
});
