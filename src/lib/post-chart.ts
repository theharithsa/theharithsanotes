export const chartClasses = ["post-chart-bars", "post-chart-line"];

export interface ChartPoint {
  label: string;
  value: number;
  display: string;
}

/** Read the two visible table columns. A malformed figure stays a plain table. */
export function readChartData(rows: string[][], limit: string | undefined) {
  if (!rows.length || rows.length > 200) return null;
  const points: ChartPoint[] = [];
  const percent = rows[0][1]?.trim().endsWith("%") ?? false;
  for (const row of rows) {
    const label = row[0]?.trim();
    const display = row[1]?.trim();
    if (
      row.length !== 2 ||
      !label ||
      !display ||
      !/^\d+(?:\.\d+)?%?$/.test(display) ||
      display.endsWith("%") !== percent
    )
      return null;
    const value = Number(display.replace("%", ""));
    if (!Number.isFinite(value) || (percent && value > 100)) return null;
    points.push({ label, value, display });
  }
  const peak = Math.max(...points.map((p) => p.value));
  const max =
    limit === undefined ? (percent ? 100 : Math.max(1, peak)) : Number(limit);
  if (!Number.isFinite(max) || max <= 0 || max < peak || (percent && max > 100))
    return null;
  return { points, max, unit: percent ? "%" : "" };
}

export type ArticleChart = NonNullable<ReturnType<typeof readChartData>>;

/** UTC endpoints keep irregularly spaced reporting dates in their real positions. */
export function timeAxis(points: ChartPoint[]): number[] | null {
  if (points.length < 2) return null;
  const dates: number[] = [];
  for (const { label } of points) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(label)) return null;
    const time = Date.parse(label + "T00:00:00Z");
    if (
      !Number.isFinite(time) ||
      new Date(time).toISOString().slice(0, 10) !== label ||
      (dates.length && time <= dates[dates.length - 1])
    )
      return null;
    dates.push(time);
  }
  return dates;
}
