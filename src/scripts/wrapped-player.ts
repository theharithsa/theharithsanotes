const millisecondsPerStory = 5_000;

function mountPlayer(player: HTMLElement): void {
  const stories = Array.from(
    player.querySelectorAll<HTMLElement>("[data-story]"),
  );
  const stage = player.querySelector<HTMLElement>("[data-stage]");
  const controls = player.querySelector<HTMLElement>("[data-controls]");
  const start = player.querySelector<HTMLButtonElement>("[data-start]");
  const previous = player.querySelector<HTMLButtonElement>("[data-previous]");
  const next = player.querySelector<HTMLButtonElement>("[data-next]");
  const play = player.querySelector<HTMLButtonElement>("[data-play]");
  const sound = player.querySelector<HTMLButtonElement>("[data-sound]");
  const select = player.querySelector<HTMLSelectElement>("[data-select]");
  const fullscreen =
    player.querySelector<HTMLButtonElement>("[data-fullscreen]");
  const share = player.querySelector<HTMLButtonElement>("[data-share]");
  const poster = player.querySelector<HTMLAnchorElement>("[data-download]");
  const audio = player.querySelector<HTMLAudioElement>("[data-soundtrack]");
  const announcement = player.querySelector<HTMLElement>("[data-announcement]");
  const feedback = player.querySelector<HTMLElement>("[data-feedback]");
  if (
    !stories.length ||
    !stage ||
    !controls ||
    !start ||
    !previous ||
    !next ||
    !play ||
    !sound ||
    !select ||
    !fullscreen ||
    !share ||
    !poster ||
    !audio ||
    !announcement ||
    !feedback
  )
    return;

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let index = 0;
  let playing = false;
  let soundOn = false;
  let onScreen = true;
  let remaining = millisecondsPerStory;
  let timer: number | undefined;
  let scheduledAt = 0;
  let touchStart: { x: number; y: number } | undefined;

  function setFeedback(message: string): void {
    feedback!.textContent = message;
    feedback!.hidden = !message;
  }

  function stopClock(): void {
    if (timer !== undefined) {
      clearTimeout(timer);
      remaining = Math.max(0, remaining - (performance.now() - scheduledAt));
      timer = undefined;
    }
    audio!.pause();
  }

  function syncClock(): void {
    if (!playing || document.hidden || !onScreen) {
      stopClock();
      return;
    }
    if (timer === undefined) {
      scheduledAt = performance.now();
      timer = window.setTimeout(() => {
        timer = undefined;
        if (index === stories.length - 1) {
          playing = false;
          remaining = millisecondsPerStory;
          renderControls();
          audio!.pause();
          return;
        }
        showStory(index + 1);
      }, remaining);
    }
    if (!soundOn || !audio!.paused) return;

    const soundtrack = audio!.dataset.src;
    if (!soundtrack) return;
    if (!audio!.hasAttribute("src")) audio!.src = soundtrack;
    audio!.currentTime =
      (index * millisecondsPerStory +
        millisecondsPerStory -
        remaining +
        (performance.now() - scheduledAt)) /
      1_000;
    void audio!.play().catch(() => {
      if (!playing || !soundOn || document.hidden || !onScreen) return;
      soundOn = false;
      renderControls();
      setFeedback("Sound is unavailable. The story is still playing.");
    });
  }

  function renderControls(): void {
    previous!.disabled = index === 0;
    next!.disabled = index === stories.length - 1;
    select!.value = String(index + 1);
    play!.textContent = playing ? "Pause" : "Play";
    sound!.setAttribute("aria-pressed", String(soundOn));
    const posterSource = stories[index].dataset.poster;
    if (posterSource) {
      poster!.href = posterSource;
      poster!.download = "coding-wrapped-2026-" + stories[index].id + ".png";
    }
  }

  function setPlaying(value: boolean): void {
    playing = value;
    renderControls();
    syncClock();
  }

  function loadArt(story: HTMLElement | undefined): void {
    const art = story?.querySelector<HTMLImageElement>("[data-art]");
    if (art?.dataset.art && !art.hasAttribute("src")) art.src = art.dataset.art;
  }

  function showStory(target: number, jump = false, updateUrl = true): void {
    if (target < 0 || target >= stories.length) return;
    const former = stories[index];
    const restoreFocus = former.contains(document.activeElement);
    stopClock();
    former.hidden = true;
    delete former.dataset.enter;
    index = target;
    remaining = millisecondsPerStory;
    const story = stories[index];
    story.hidden = false;
    story.dataset.enter = "";
    loadArt(story);
    loadArt(stories[index + 1]);
    setFeedback("");
    if (updateUrl) history.replaceState(history.state, "", "#" + story.id);
    if (restoreFocus || jump) story.focus({ preventScroll: true });
    if (jump) story.scrollIntoView({ block: "start" });
    if (!playing) {
      const title = story
        .querySelector("h1,h2")
        ?.textContent?.replace(/\s+/g, " ")
        .trim();
      announcement!.textContent =
        "Story " + (index + 1) + " of " + stories.length + ". " + (title ?? "");
    }
    renderControls();
    syncClock();
  }

  function move(target: number): void {
    if (target < 0 || target >= stories.length) return;
    setPlaying(false);
    showStory(target);
  }

  function applyHash(jump: boolean): void {
    const target = stories.findIndex(
      (story) => "#" + story.id === location.hash,
    );
    if (target < 0) {
      if (jump) setPlaying(false);
      return;
    }
    setPlaying(false);
    showStory(target, jump, false);
  }

  start.addEventListener("click", () => {
    playing = !motion.matches;
    showStory(1);
  });
  previous.addEventListener("click", () => move(index - 1));
  next.addEventListener("click", () => move(index + 1));
  play.addEventListener("click", () => setPlaying(!playing));
  select.addEventListener("change", () => move(Number(select.value) - 1));
  player.querySelector("[data-replay]")?.addEventListener("click", () => {
    playing = !motion.matches;
    showStory(0);
  });
  sound.addEventListener("click", () => {
    soundOn = !soundOn;
    if (!soundOn) audio.pause();
    renderControls();
    syncClock();
  });
  window.addEventListener("hashchange", () => applyHash(true));
  document.addEventListener("visibilitychange", syncClock);

  player.addEventListener("keydown", (event) => {
    const target = event.target;
    if (target instanceof Element && target.closest("select,input,textarea"))
      return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      move(index + (event.key === "ArrowRight" ? 1 : -1));
    }
    if (
      event.code === "Space" &&
      target instanceof Element &&
      !target.closest("a,button")
    ) {
      event.preventDefault();
      setPlaying(!playing);
    }
  });

  stage.addEventListener(
    "touchstart",
    (event) => {
      if (event.touches.length !== 1) {
        touchStart = undefined;
        return;
      }
      const touch = event.touches[0];
      touchStart = { x: touch.clientX, y: touch.clientY };
    },
    { passive: true },
  );
  stage.addEventListener("touchcancel", () => {
    touchStart = undefined;
  });
  stage.addEventListener(
    "touchend",
    (event) => {
      if (!touchStart || !event.changedTouches.length) return;
      const touch = event.changedTouches[0];
      const dx = touch.clientX - touchStart.x;
      const dy = touch.clientY - touchStart.y;
      touchStart = undefined;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        move(index + (dx < 0 ? 1 : -1));
      }
    },
    { passive: true },
  );

  new IntersectionObserver(
    ([entry]) => {
      onScreen = entry.isIntersecting;
      syncClock();
    },
    { threshold: 0.2 },
  ).observe(stage);

  if (document.fullscreenEnabled && player.requestFullscreen) {
    fullscreen.hidden = false;
    fullscreen.addEventListener("click", async () => {
      try {
        if (document.fullscreenElement === player)
          await document.exitFullscreen();
        else await player.requestFullscreen();
      } catch {
        setFeedback("Full screen is unavailable in this browser.");
      }
    });
    document.addEventListener("fullscreenchange", () => {
      fullscreen.textContent =
        document.fullscreenElement === player
          ? "Exit full screen"
          : "Full screen";
    });
  }

  share.addEventListener("click", async () => {
    setPlaying(false);
    const url = new URL(location.href);
    url.hash = stories[index].id;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: "Coding Wrapped 2026", url: url.href });
      } else {
        await navigator.clipboard.writeText(url.href);
        setFeedback("Story link copied.");
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      history.replaceState(history.state, "", url);
      setFeedback("Copy the story link from the address bar.");
    }
  });

  poster.addEventListener("click", () => setPlaying(false));

  if (motion.matches) start.textContent = "Start reading";
  controls.hidden = false;
  start.hidden = false;
  renderControls();
  applyHash(false);
  if (index > 0)
    requestAnimationFrame(() =>
      stories[index].scrollIntoView({ block: "start" }),
    );
}

const player = document.querySelector<HTMLElement>("[data-wrapped-player]");
if (player) mountPlayer(player);
