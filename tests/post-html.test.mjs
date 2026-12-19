import test from "node:test";
import assert from "node:assert/strict";
import { sanitizePostHtml } from "../src/lib/post-html.ts";
import { readChartData, timeAxis } from "../src/lib/post-chart.ts";

test("chart tables survive editor and reader sanitization with their figures and sources", () => {
  const html =
    '<figure class="post-chart-line" data-chart-max="30"><figcaption><strong>Adoption</strong> <a href="https://example.org/study">Source</a></figcaption><table><thead><tr><th scope="col">Period ending</th><th scope="col">Share</th></tr></thead><tbody><tr><th scope="row">2026-12-01</th><td>24.7%</td></tr></tbody></table></figure>';
  assert.equal(sanitizePostHtml(sanitizePostHtml(html), true), html);
});

test("chart scales and dates use the tabulated values and reject incomplete or incompatible series", () => {
  const rows = [
    ["2026-11-01", "17.3%"],
    ["2026-11-15", "24.7%"],
  ];
  const chart = readChartData(rows, "30");
  assert.equal(chart.max, 30);
  assert.equal(chart.points[1].display, "24.7%");
  assert.equal(readChartData(rows, undefined).max, 100);
  assert.equal(
    timeAxis(chart.points)[1] - timeAxis(chart.points)[0],
    14 * 86400000,
  );
  assert.equal(
    readChartData(
      [
        ["Careers", "16"],
        ["AI", "4"],
      ],
      "23",
    ).max,
    23,
  );
  for (const invalid of [
    [
      ["a", "50%"],
      ["b", "2"],
    ],
    [["a", "102%"]],
    [["a", ""]],
    [["a", "12 and 13"]],
  ]) {
    assert.equal(readChartData(invalid, undefined), null);
  }
  assert.equal(readChartData(rows, "20"), null);
  assert.equal(timeAxis([...chart.points].reverse()), null);
  assert.equal(
    timeAxis([{ label: "2026-02-30" }, { label: "2026-03-02" }]),
    null,
  );
});

test("reader image variants preserve the protected route and reject authored srcset", () => {
  const path = `/media/${"a".repeat(64)}`;
  const input = `<img src="${path}/1600.webp" srcset="https://evil.example/track 2x" alt="Cover" /><img src="https://example.com/photo.webp" srcset="https://evil.example/track 2x" />`;
  const stored = sanitizePostHtml(input);
  assert.ok(stored.includes(`src="${path}/1600.webp"`));
  assert.doesNotMatch(stored, /srcset|evil\.example/);
  const rendered = sanitizePostHtml(stored, true);
  assert.ok(rendered.includes(`src="${path}/800.webp"`));
  assert.ok(rendered.includes(`${path}/400.webp 400w`));
  assert.ok(rendered.includes(`${path}/1600.webp 1600w`));
  assert.ok(rendered.includes('src="https://example.com/photo.webp"'));
  assert.doesNotMatch(rendered, /evil\.example/);
  assert.equal(sanitizePostHtml(rendered, true), rendered);
});

test("legacy paragraph lists become real list items without changing nested prose", () => {
  const html = sanitizePostHtml(
    '<p>Before</p><ul><p>First <strong>point</strong><br />continued</p><li><p>Existing item</p><ul><p>Nested point</p></ul></li><p>Last <img src="/sample.webp" alt="sample" /> point</p></ul><ol start="4"><p>Fourth</p></ol><p>After</p>',
  );
  assert.match(
    html,
    /<ul><li>First <strong>point<\/strong><br \/>continued<\/li>/,
  );
  assert.match(
    html,
    /<li><p>Existing item<\/p><ul><li>Nested point<\/li><\/ul><\/li>/,
  );
  assert.match(html, /<li>Last <img[^>]*\/> point<\/li>/);
  assert.match(html, /<ol start="4"><li>Fourth<\/li><\/ol><p>After<\/p>/);
  assert.equal(sanitizePostHtml(html), html);
});

test("post formatting keeps semantic blocks and only approved layout classes", () => {
  const source =
    '<aside class="post-callout cms-sidebar" aria-label="Key idea"><p>A <strong>useful</strong> note.</p></aside><div class="post-image-mosaic fixed"><figure><img src="/media/sample/800.webp" alt="A sample" /><figcaption>A caption</figcaption></figure></div><ol start="4"><li value="6"><em>Six</em> and <s>old</s></li></ol><blockquote><p>A quotation.</p><cite>Its source</cite></blockquote><table><tr><th colspan="2">Heading</th></tr><tr><td rowspan="2">Value</td></tr></table>';
  const html = sanitizePostHtml(source);
  assert.match(html, /class="post-callout" aria-label="Key idea"/);
  assert.match(html, /class="post-image-mosaic"/);
  assert.match(html, /alt="A sample" loading="lazy"/);
  for (const expected of [
    "<strong>useful</strong>",
    "<figcaption>A caption</figcaption>",
    '<ol start="4">',
    '<li value="6">',
    "<em>Six</em>",
    "<s>old</s>",
    "<cite>Its source</cite>",
    'colspan="2"',
    'rowspan="2"',
  ])
    assert.ok(html.includes(expected), expected);
  assert.doesNotMatch(html, /cms-sidebar|fixed/);
  assert.equal(
    sanitizePostHtml(html),
    html,
    "Repeated CMS/import sanitizing must not change approved blocks",
  );
});

test("post layouts cannot introduce executable markup or arbitrary presentation", () => {
  const html = sanitizePostHtml(
    '<aside class="post-callout" style="position:fixed" onclick="steal()"><script>steal()</script><p>Safe</p><img src="javascript:steal()" onerror="steal()" /></aside><div class="cms-workspace post-image-grid"><a href="javascript:steal()">Link</a><iframe src="https://example.com"></iframe></div>',
  );
  assert.match(html, /<p>Safe<\/p>/);
  assert.match(html, /class="post-image-grid"/);
  assert.doesNotMatch(
    html,
    /steal|javascript:|onclick|onerror|style=|iframe|cms-workspace/,
  );
});
