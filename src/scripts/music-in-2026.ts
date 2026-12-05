const story = document.querySelector<HTMLElement>("[data-music-story]");
const audio = document.querySelector<HTMLAudioElement>("#music-soundtrack");
const source = audio?.dataset.src;
const buttons = Array.from(
  document.querySelectorAll<HTMLButtonElement>("[data-music-audio]"),
);
const dock = document.querySelector<HTMLElement>("[data-music-dock]");
const status = document.querySelector<HTMLElement>("[data-music-status]");
const consent = document.querySelector<HTMLElement>(".consent-banner");
const [heroButton] = buttons;

if (story && audio && source && heroButton && dock && status) {
  const syncControls = () => {
    const playing = !audio.paused;
    story.toggleAttribute("data-sound-playing", playing);
    for (const button of buttons) {
      const label = button.querySelector("[data-music-audio-label]");
      if (label)
        label.textContent = playing
          ? "Pause the soundtrack"
          : "Play the soundtrack";
    }
  };

  const announceUnavailable = () => {
    status.textContent = "The soundtrack couldn’t load. Try playing it again.";
    syncControls();
  };

  heroButton.hidden = false;
  for (const button of buttons) {
    button.addEventListener("click", async () => {
      status.textContent = "";
      if (!audio.paused) {
        audio.pause();
        return;
      }

      if (!audio.getAttribute("src") || audio.error) audio.src = source;
      try {
        await audio.play();
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "AbortError"))
          announceUnavailable();
      }
    });
  }
  audio.addEventListener("play", syncControls);
  audio.addEventListener("pause", syncControls);
  audio.addEventListener("error", announceUnavailable);
  window.addEventListener("pagehide", () => audio.pause());

  if (consent && "ResizeObserver" in window) {
    const observer = new ResizeObserver(() => {
      const height = consent.offsetHeight;
      dock.style.setProperty(
        "--music-consent-inset",
        height ? `${height + 20}px` : "0px",
      );
    });
    observer.observe(consent);
  }

  if ("IntersectionObserver" in window) {
    let heroVisible = true;
    const syncDock = () => {
      dock.hidden = heroVisible && !dock.contains(document.activeElement);
    };
    const observer = new IntersectionObserver(([entry]) => {
      heroVisible = entry?.isIntersecting ?? true;
      syncDock();
    });
    observer.observe(heroButton);
    dock.addEventListener("focusout", () => queueMicrotask(syncDock));
  }
}

export {};
