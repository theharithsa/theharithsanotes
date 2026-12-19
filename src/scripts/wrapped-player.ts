const millisecondsPerStory = 5_000;

function mountPlayer(player: HTMLElement): void {
  const stories = Array.from(
    player.querySelectorAll<HTMLElement>("[data-story]"),
  );
  const stage = player.querySelector<HTMLElement>("[data-stage]");
  const controls = player.querySelector<HTMLElement>("[data-controls]");
  const startSound =
    player.querySelector<HTMLButtonElement>("[data-start-sound]");
  const startMuted =
    player.querySelector<HTMLButtonElement>("[data-start-muted]");
  const previous = player.querySelector<HTMLButtonElement>("[data-previous]");
  const next = player.querySelector<HTMLButtonElement>("[data-next]");
  const play = player.querySelector<HTMLButtonElement>("[data-play]");
  const progress = player.querySelector<HTMLElement>("[data-progress]");
  const more = player.querySelector<HTMLButtonElement>("[data-more]");
  const options = player.querySelector<HTMLElement>("[data-options]");
  const sound = player.querySelector<HTMLButtonElement>("[data-sound]");
  const soundState = player.querySelector<HTMLElement>("[data-sound-state]");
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
    !startSound ||
    !startMuted ||
    !previous ||
    !next ||
    !play ||
    !progress ||
    !more ||
    !options ||
    !sound ||
    !soundState ||
    !select ||
    !fullscreen ||
    !share ||
    !poster ||
    !audio ||
    !announcement ||
    !feedback
  )
    return;

  const splash = document.querySelector<HTMLDialogElement>(
    "[data-wrapped-splash]",
  );
  const splashSound = splash?.querySelector<HTMLButtonElement>(
    "[data-splash-sound]",
  );
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const supportsPopover = Object.hasOwn(HTMLElement.prototype, "popover");
  let index = 0;
  let playing = false;
  let soundOn = false;
  let openingRequest = 0;
  let openingPending = false;
  let openingAnimations: Animation[] = [];
  let onScreen = true;
  let remaining = millisecondsPerStory;
  let timer: number | undefined;
  let scheduledAt = 0;
  let touchStart: { x: number; y: number } | undefined;

  function setFeedback(message: string): void {
    feedback!.textContent = message;
    feedback!.hidden = !message;
  }

  function clearOpeningAnimation(): void {
    for (const animation of openingAnimations) animation.cancel();
    openingAnimations = [];
  }

  function animateOpening(): void {
    clearOpeningAnimation();
    if (motion.matches) return;
    if (splash?.open) {
      splash.dispatchEvent(new Event("wrapped:intro"));
      return;
    }
    const cover = stories[0];
    const titles = Array.from(cover.querySelectorAll(".wrapped-lockup > span"));
    const cues = [
      ...titles.map((element, order) => ({
        element,
        delay: order * 500,
        duration: 470,
        from: { opacity: 0, translate: "0 34%", clipPath: "inset(64% 0 0)" },
        to: { opacity: 1, translate: "0 0", clipPath: "inset(-20% -4%)" },
      })),
      {
        element: cover.querySelector(".wrapped-art-halo"),
        delay: 120,
        duration: 850,
        from: { opacity: 0, scale: ".55", rotate: "-18deg" },
        to: { opacity: 0.85, scale: "1", rotate: "0deg" },
      },
      {
        element: cover.querySelector(".wrapped-art-print"),
        delay: 500,
        duration: 630,
        from: {
          opacity: 0,
          translate: "15% 12%",
          scale: ".72",
          rotate: "-11deg",
        },
        to: { opacity: 1, translate: "0 0", scale: "1", rotate: "0deg" },
      },
      {
        element: cover.querySelector(".wrapped-lede"),
        delay: 1_250,
        duration: 410,
        from: { opacity: 0, translate: "0 28%" },
        to: { opacity: 1, translate: "0 0" },
      },
    ];
    for (const cue of cues) {
      if (!cue.element) continue;
      openingAnimations.push(
        cue.element.animate([cue.from, cue.to], {
          delay: cue.delay,
          duration: cue.duration,
          easing: "cubic-bezier(.2,.75,.27,1)",
          fill: "backwards",
        }),
      );
    }
  }

  function stopClock(pauseAudio = true): void {
    if (timer !== undefined) {
      clearTimeout(timer);
      remaining = Math.max(0, remaining - (performance.now() - scheduledAt));
      timer = undefined;
    }
    if (pauseAudio) audio!.pause();
  }

  function syncClock(): void {
    if (openingPending) return;
    if (!playing || document.hidden || !onScreen) {
      stopClock();
      return;
    }
    if (timer === undefined) {
      scheduledAt = performance.now();
      timer = window.setTimeout(() => {
        timer = undefined;
        if (soundOn && !audio!.paused && !audio!.ended) {
          const untilBoundary =
            (index + 1) * millisecondsPerStory - audio!.currentTime * 1_000;
          if (untilBoundary > 50) {
            remaining = Math.min(millisecondsPerStory, untilBoundary);
            syncClock();
            return;
          }
        }
        if (index === stories.length - 1) {
          playing = false;
          remaining = millisecondsPerStory;
          renderControls();
          audio!.pause();
          return;
        }
        showStory(index + 1, false, true, true);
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
    progress!.textContent =
      String(index + 1).padStart(2, "0") + " / " + stories.length;
    const active = playing || openingPending;
    const action = active ? "Pause" : "Play";
    play!.toggleAttribute("data-playing", active);
    play!.setAttribute("aria-label", action);
    play!.title = action + " (space)";
    startSound!.disabled = openingPending;
    if (splashSound) {
      splashSound.disabled = openingPending;
      splashSound.hidden = soundOn;
    }
    stories[0].toggleAttribute("data-loading-sound", openingPending);
    sound!.setAttribute("aria-pressed", String(soundOn));
    soundState!.textContent = soundOn ? "On" : "Off";
    const posterSource = stories[index].dataset.poster;
    if (posterSource) {
      poster!.href = posterSource;
      poster!.download = "coding-wrapped-2026-" + stories[index].id + ".png";
    }
  }

  function setPlaying(value: boolean): void {
    if (openingPending) {
      openingRequest++;
      openingPending = false;
      setFeedback("");
    }
    playing = value;
    renderControls();
    syncClock();
  }

  function loadArt(story: HTMLElement | undefined): void {
    const art = story?.querySelector<HTMLImageElement>("[data-art]");
    if (art?.dataset.art && !art.hasAttribute("src")) art.src = art.dataset.art;
  }

  function showStory(
    target: number,
    jump = false,
    updateUrl = true,
    keepSound = false,
  ): void {
    if (target < 0 || target >= stories.length) return;
    const former = stories[index];
    const restoreFocus = former.contains(document.activeElement);
    stopClock(!keepSound);
    if (target !== 0) clearOpeningAnimation();
    former.hidden = true;
    delete former.dataset.enter;
    index = target;
    remaining =
      keepSound && soundOn && !audio!.paused
        ? Math.max(
            0,
            Math.min(
              millisecondsPerStory,
              (index + 1) * millisecondsPerStory - audio!.currentTime * 1_000,
            ),
          )
        : millisecondsPerStory;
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

  async function beginOpening(
    withSound: boolean,
    fromBanner = false,
  ): Promise<void> {
    const jump = index !== 0;
    setPlaying(false);
    clearOpeningAnimation();
    soundOn = false;
    showStory(0, jump, !fromBanner);
    if (!withSound || (fromBanner && motion.matches) || document.hidden) {
      animateOpening();
      if (!fromBanner && !motion.matches && !document.hidden) setPlaying(true);
      return;
    }

    const soundtrack = audio!.dataset.src;
    if (!soundtrack) return;
    const request = ++openingRequest;
    openingPending = true;
    renderControls();
    setFeedback("Loading soundtrack…");
    const timeout = window.setTimeout(() => {
      if (request !== openingRequest || !openingPending) return;
      setPlaying(false);
      animateOpening();
      setFeedback("The soundtrack is taking a while. Try again or play muted.");
    }, 8_000);
    try {
      if (!audio!.hasAttribute("src")) audio!.src = soundtrack;
      audio!.currentTime = 0;
      await audio!.play();
      if (request !== openingRequest) return;
      openingPending = false;
      soundOn = true;
      remaining = Math.max(
        0,
        millisecondsPerStory - audio!.currentTime * 1_000,
      );
      setFeedback("");
      animateOpening();
      setPlaying(true);
    } catch (error) {
      if (request !== openingRequest) return;
      openingPending = false;
      renderControls();
      animateOpening();
      if (
        fromBanner &&
        error instanceof DOMException &&
        error.name === "NotAllowedError"
      ) {
        setFeedback("Select Play with sound to start the soundtrack.");
      } else {
        setFeedback("The soundtrack is unavailable. You can still play muted.");
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  function setFallbackOptions(open: boolean): void {
    options!.hidden = !open;
    more!.setAttribute("aria-expanded", String(open));
  }

  function closeOptions(): void {
    if (supportsPopover) {
      options!.hidePopover();
      return;
    }
    const returnFocus = options!.contains(document.activeElement);
    setFallbackOptions(false);
    if (returnFocus) more!.focus();
  }

  if (!supportsPopover) {
    setFallbackOptions(false);
    more.setAttribute("aria-controls", options.id);
    more.addEventListener("click", () => setFallbackOptions(options.hidden));
    document.addEventListener("pointerdown", (event) => {
      if (
        event.target instanceof Node &&
        !more.parentElement?.contains(event.target)
      )
        closeOptions();
    });
    player.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !options.hidden) closeOptions();
    });
  }

  startSound.addEventListener("click", () => void beginOpening(true));
  splashSound?.addEventListener("click", () => void beginOpening(true, true));
  startMuted.addEventListener("click", () => void beginOpening(false));
  previous.addEventListener("click", () => move(index - 1));
  next.addEventListener("click", () => move(index + 1));
  play.addEventListener("click", () =>
    setPlaying(!(playing || openingPending)),
  );
  select.addEventListener("change", () => {
    closeOptions();
    move(Number(select.value) - 1);
  });
  player.querySelector("[data-replay]")?.addEventListener("click", () => {
    void beginOpening(soundOn);
  });
  sound.addEventListener("click", () => {
    if (openingPending) {
      setPlaying(false);
      return;
    }
    soundOn = !soundOn;
    if (!soundOn) audio.pause();
    renderControls();
    syncClock();
  });
  window.addEventListener("hashchange", () => applyHash(true));
  document.addEventListener("visibilitychange", () => {
    if (openingPending && document.hidden) setPlaying(false);
    else syncClock();
  });
  motion.addEventListener("change", () => {
    if (motion.matches) clearOpeningAnimation();
  });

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
      setPlaying(!(playing || openingPending));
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
      if (openingPending && !onScreen) setPlaying(false);
      else syncClock();
    },
    { threshold: 0.2 },
  ).observe(stage);

  if (document.fullscreenEnabled && player.requestFullscreen) {
    fullscreen.hidden = false;
    fullscreen.addEventListener("click", async () => {
      closeOptions();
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
    closeOptions();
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

  poster.addEventListener("click", () => {
    closeOptions();
    setPlaying(false);
  });

  if (motion.matches) startMuted.textContent = "Start reading";
  controls.hidden = false;
  startSound.hidden = false;
  startMuted.hidden = false;
  renderControls();
  const initialUrl = new URL(location.href);
  const soundRequested = initialUrl.searchParams.get("play") === "sound";
  if (soundRequested) {
    initialUrl.searchParams.delete("play");
    history.replaceState(history.state, "", initialUrl);
  }
  applyHash(false);
  if (!initialUrl.hash || initialUrl.hash === "#story-01") {
    if (soundRequested) void beginOpening(true, true);
    else animateOpening();
  }
  if (index > 0)
    requestAnimationFrame(() =>
      stories[index].scrollIntoView({ block: "start" }),
    );
}

const player = document.querySelector<HTMLElement>("[data-wrapped-player]");
if (player) mountPlayer(player);
