function setupCalendar(root: HTMLElement): void {
  const selector = root.querySelector<HTMLSelectElement>(
    "[data-calendar-filter]",
  );
  const filters = root.querySelector<HTMLElement>("[data-calendar-controls]");
  const calendar = root.querySelector<HTMLElement>("[data-calendar]");
  const output = root.querySelector<HTMLOutputElement>(
    "[data-calendar-output]",
  );
  if (!selector || !filters || !calendar || !output) return;

  const months = Array.from(
    calendar.querySelectorAll<HTMLElement>("[data-month]"),
  );
  const days = Array.from(
    calendar.querySelectorAll<HTMLButtonElement>("[data-day]"),
  );
  let visible = days;
  let tabStop = visible[0];

  function showDay(day: HTMLButtonElement): void {
    output!.value =
      day.dataset.date + " — " + day.dataset.count + " contributions";
  }

  function focusDay(day: HTMLButtonElement): void {
    tabStop.tabIndex = -1;
    tabStop = day;
    tabStop.tabIndex = 0;
    showDay(tabStop);
  }

  days.forEach((day, index) => {
    day.tabIndex = index === 0 ? 0 : -1;
  });
  filters.hidden = false;
  selector.addEventListener("change", () => {
    for (const month of months) {
      month.hidden =
        selector.value !== "all" && month.dataset.month !== selector.value;
    }
    visible = days.filter((day) => !day.closest("[hidden]"));
    focusDay(visible[0]);
  });

  calendar.addEventListener("pointerover", (event) => {
    if (event.target instanceof HTMLButtonElement) showDay(event.target);
  });
  calendar.addEventListener("focusin", (event) => {
    if (event.target instanceof HTMLButtonElement) focusDay(event.target);
  });
  calendar.addEventListener("click", (event) => {
    if (event.target instanceof HTMLButtonElement) focusDay(event.target);
  });
  calendar.addEventListener("keydown", (event) => {
    if (!(event.target instanceof HTMLButtonElement)) return;
    const offsets: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
    };
    const offset = offsets[event.key];
    if (!offset) return;
    event.preventDefault();
    const index = visible.indexOf(event.target) + offset;
    visible[Math.min(visible.length - 1, Math.max(0, index))].focus();
  });
}

function setupRepositories(root: HTMLElement): void {
  const controls = root.querySelector<HTMLElement>("[data-repo-controls]");
  const search = root.querySelector<HTMLInputElement>("[data-repo-search]");
  const sort = root.querySelector<HTMLSelectElement>("[data-repo-sort]");
  const owner = root.querySelector<HTMLSelectElement>("[data-repo-owner]");
  const category = root.querySelector<HTMLSelectElement>("[data-repo-filter]");
  const tbody = root.querySelector<HTMLTableSectionElement>("[data-repo-rows]");
  const status = root.querySelector<HTMLElement>("[data-repo-status]");
  const download = root.querySelector<HTMLButtonElement>("[data-csv]");
  if (
    !controls ||
    !search ||
    !sort ||
    !owner ||
    !category ||
    !tbody ||
    !status ||
    !download
  )
    return;

  const all = Array.from(tbody.rows);
  let visible = all;

  function update(): void {
    const needle = search!.value.trim().toLowerCase();
    const metric = sort!.value;
    visible = all
      .filter(
        ({ dataset }) =>
          (dataset.repo ?? "").toLowerCase().includes(needle) &&
          (!owner!.value || dataset.owner === owner!.value) &&
          (category!.value !== "created" || Number(dataset.created) > 0) &&
          (category!.value !== "external" || dataset.owner !== "theharithsa"),
      )
      .sort(
        (left, right) =>
          Number(right.dataset[metric]) - Number(left.dataset[metric]) ||
          (left.dataset.repo ?? "").localeCompare(right.dataset.repo ?? ""),
      );
    tbody!.replaceChildren(...visible);
    status!.textContent = visible.length
      ? visible.length +
        (visible.length === 1 ? " repository shown" : " repositories shown")
      : "No repositories match.";
    download!.disabled = visible.length === 0;
  }

  controls.hidden = false;
  download.hidden = false;
  search.addEventListener("input", update);
  controls.addEventListener("change", update);
  download.addEventListener("click", () => {
    const columns = [
      "repo",
      "commits",
      "issues",
      "pulls",
      "reviews",
      "created",
      "total",
    ];
    const header =
      "Repository,Commits,Issues,Pull requests,PR reviews,Created,Identified contributions";
    const rows = visible.map(({ dataset }) =>
      columns
        .map((key) => '"' + (dataset[key] ?? "").replace(/"/g, '""') + '"')
        .join(","),
    );
    const blob = new Blob([[header, ...rows].join("\r\n") + "\r\n"], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "coding-wrapped-2026-repositories.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
  });
}

const insights = document.querySelector<HTMLElement>("[data-wrapped-insights]");
if (insights) {
  setupCalendar(insights);
  setupRepositories(insights);
}
