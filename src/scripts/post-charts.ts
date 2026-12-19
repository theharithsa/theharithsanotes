import {
  chartClasses,
  readChartData,
  timeAxis,
  type ArticleChart,
} from "../lib/post-chart";

function el<Tag extends keyof HTMLElementTagNameMap>(
  tag: Tag,
  className = "",
  text = "",
) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function bars({ points, max, unit }: ArticleChart) {
  const list = el("dl", "article-bars");
  for (const point of points) {
    const row = el("div");
    const value = el("dd", "", point.display);
    const track = el("span", "article-bar-track");
    track.setAttribute("aria-hidden", "true");
    const fill = el("span");
    fill.style.inlineSize = String((100 * point.value) / max) + "%";
    track.append(fill);
    value.append(track);
    row.append(el("dt", "", point.label), value);
    list.append(row);
  }
  const panel = el("div");
  panel.append(
    list,
    el("p", "article-chart-scale", "Scale from 0 to " + max + unit),
  );
  return panel;
}

function trend({ points, max, unit }: ArticleChart, heading: string) {
  const dates = timeAxis(points);
  if (!dates) return null;
  const width = 600,
    height = 150;
  const positions = dates.map((time, i) => ({
    x: (width * (time - dates[0])) / (dates[dates.length - 1] - dates[0]),
    y: height * (1 - points[i].value / max),
  }));
  const wholeDate = new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  const dateLabels = dates.map((date) => wholeDate.format(date));
  const month = new Intl.DateTimeFormat("en", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  const ns = "http://www.w3.org/2000/svg";
  const plot = document.createElementNS(ns, "svg");
  plot.setAttribute("viewBox", `0 0 ${width} ${height}`);
  plot.setAttribute("preserveAspectRatio", "none");
  plot.setAttribute("role", "img");
  plot.setAttribute(
    "aria-label",
    `${heading}. From ${points[0].display} to ${points[points.length - 1].display}.`,
  );
  const trace = document.createElementNS(ns, "polyline");
  trace.setAttribute("points", positions.map((p) => `${p.x},${p.y}`).join(" "));
  plot.append(trace);
  const guide = document.createElementNS(ns, "line");
  guide.setAttribute("y1", "0");
  guide.setAttribute("y2", String(height));
  plot.append(guide);
  const surface = el("div", "article-trend-surface");
  const dot = el("span", "article-trend-dot");
  dot.setAttribute("aria-hidden", "true");
  surface.append(plot, dot);
  const chart = el("div", "article-trend");
  const ticks = el("div", "article-trend-ticks");
  ticks.setAttribute("aria-hidden", "true");
  for (const tick of [max, max / 2, 0])
    ticks.append(el("span", "", String(tick) + unit));
  const timeline = el("div", "article-trend-dates");
  timeline.append(
    el("span", "", month.format(dates[0])),
    el("span", "", month.format(dates[dates.length - 1])),
  );
  chart.append(ticks, surface, timeline);

  const select = el("input");
  select.type = "range";
  select.min = "0";
  select.max = String(points.length - 1);
  select.setAttribute("aria-label", "Explore " + heading);
  const current = el("span", "article-trend-value");
  const controls = el("div", "article-trend-controls");
  controls.append(current, select);
  function show(index: number) {
    const position = positions[index];
    const value = dateLabels[index] + " · " + points[index].display;
    select.value = String(index);
    select.setAttribute("aria-valuetext", value);
    current.textContent = value;
    guide.setAttribute("x1", String(position.x));
    guide.setAttribute("x2", String(position.x));
    dot.style.left = String((100 * position.x) / width) + "%";
    dot.style.top = String((100 * position.y) / height) + "%";
  }
  function pointAt(event: PointerEvent) {
    const box = surface.getBoundingClientRect();
    if (!box.width) return;
    const x = ((event.clientX - box.left) * width) / box.width;
    const index = positions.reduce(
      (best, p, i) =>
        Math.abs(p.x - x) < Math.abs(positions[best].x - x) ? i : best,
      0,
    );
    show(index);
  }
  select.addEventListener("input", () => show(select.valueAsNumber));
  surface.addEventListener("pointerdown", pointAt);
  surface.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") pointAt(e);
  });
  show(points.length - 1);
  const panel = el("div");
  panel.append(chart, controls);
  return panel;
}

/** The original table remains readable without JS and available after enhancement. */
export function enhancePostCharts(root: ParentNode) {
  const selector = chartClasses
    .map((name) => `.post-body figure.${name}`)
    .join(",");
  for (const figure of root.querySelectorAll<HTMLElement>(selector)) {
    const table = figure.querySelector<HTMLTableElement>(":scope > table");
    if (!table || table.rows.length < 2 || table.rows.length > 201) continue;
    if (
      table.rows[0].cells.length !== 2 ||
      !Array.from(table.rows[0].cells).every((cell) => cell.tagName === "TH")
    )
      continue;
    const rows = Array.from(table.rows)
      .slice(1)
      .map((row) => Array.from(row.cells, (cell) => cell.textContent.trim()));
    const data = readChartData(rows, figure.dataset.chartMax);
    if (!data) continue;
    const heading =
      figure.querySelector("figcaption strong")?.textContent ||
      "the time series";
    const graph = figure.classList.contains("post-chart-line")
      ? trend(data, heading)
      : bars(data);
    if (!graph) continue;
    const details = el("details", "article-chart-data");
    details.append(el("summary", "", "View data table"));
    table.before(graph, details);
    details.append(table);
  }
}
