// Element references and shared state used by the page interactions.
const menuButton = document.querySelector(".menu-button");
const navLinks = document.querySelector(".nav-links");
const themeButton = document.querySelector(".theme-button");
const backToTopButton = document.querySelector(".back-to-top");
const viewToggleButton = document.querySelector(".view-toggle");
const signalCanvas = document.querySelector(".signal-canvas");
const signalContext = signalCanvas.getContext("2d");
const heroSection = document.querySelector(".hero");
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const revealTargets = document.querySelectorAll(
  "#top .section-heading, #top .journey-row, #top .experience-item, #top .project-card, #top .about-support-block, #top .contact .container"
);
const motionCards = document.querySelectorAll(
  ".about-block, .journey-image-wrap, .about-support-block, .project-card"
);
let revealObserver = null;
let heroVisibilityObserver = null;
let heroIsVisible = false;
let signalAnimationFrame = null;
let lastSignalFrameTime = 0;
const signalFrameInterval = 1000 / 30;

// Move project dialogs directly under the body so overlays cover the page reliably.
document.querySelectorAll(".project-dialog").forEach((dialog) => {
  document.body.append(dialog);
});

// Mobile navigation: open/close the menu and reset it after a link is selected.
menuButton.addEventListener("click", () => {
  const isOpen = navLinks.classList.toggle("open");
  menuButton.setAttribute("aria-expanded", String(isOpen));
  menuButton.textContent = isOpen ? "✕" : "☰";
});

navLinks.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    navLinks.classList.remove("open");
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.textContent = "☰";
  });
});

// Project dialogs: open the matching dialog from each card or compact-view button.
document.querySelectorAll(".project-button").forEach((button) => {
  const dialog = document.getElementById(button.getAttribute("aria-controls"));

  button.addEventListener("click", () => {
    dialog.showModal();
  });
});

// Open the matching project dialog from inline project references.
document.querySelectorAll('.context-link[href^="#project-card-"]').forEach((link) => {
  link.setAttribute("aria-haspopup", "dialog");
  link.addEventListener("click", (event) => {
    const projectCard = document.getElementById(link.hash.slice(1));
    const projectButton = projectCard && projectCard.querySelector(".project-button");

    if (!projectButton) {
      console.error(`Unable to find a project card for ${link.href}`);
      return;
    }

    event.preventDefault();
    projectButton.click();
  });
});

// Close dialogs through their button or by clicking the backdrop.
document.querySelectorAll(".project-dialog").forEach((dialog) => {
  dialog.querySelector(".dialog-close").addEventListener("click", () => {
    dialog.close();
  });

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) {
      dialog.close();
    }
  });
});

// Expand project photos in a separate modal preview.
const imagePreview = document.querySelector("#image-preview");
const imagePreviewImage = imagePreview.querySelector(".image-preview-image");
const imagePreviewCaption = imagePreview.querySelector(".image-preview-caption");

document.querySelectorAll(".project-card .project-image, .project-gallery img").forEach((image) => {
  const description = image.alt || "Project image";
  image.tabIndex = 0;
  image.setAttribute("role", "button");
  image.setAttribute("aria-haspopup", "dialog");
  image.setAttribute("aria-controls", "image-preview");
  image.setAttribute("aria-label", `View larger image: ${description}`);

  const openImagePreview = () => {
    imagePreviewImage.src = image.currentSrc || image.src;
    imagePreviewImage.alt = description;
    imagePreviewCaption.textContent = description;
    imagePreview.showModal();
  };

  image.addEventListener("click", openImagePreview);
  image.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      openImagePreview();
    }
  });
});

imagePreview.querySelector(".image-preview-close").addEventListener("click", () => {
  imagePreview.close();
});

imagePreview.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    event.preventDefault();
    imagePreview.close();
  }
});

imagePreview.addEventListener("click", (event) => {
  if (event.target === imagePreview) {
    imagePreview.close();
  }
});

// Reset a card's 3D tilt and highlight before/after pointer interaction.
function resetCardMotion(card) {
  card.classList.remove("is-tilting");
  card.style.removeProperty("--tilt-x");
  card.style.removeProperty("--tilt-y");
  card.style.removeProperty("--glow-x");
  card.style.removeProperty("--glow-y");
}

// Pointer-driven tilt and glow effects for cards in the full portfolio view.
motionCards.forEach((card) => {
  card.addEventListener("pointermove", (event) => {
    if (
      document.body.classList.contains("compact-view") ||
      reducedMotionQuery.matches ||
      event.pointerType === "touch"
    ) {
      return;
    }

    const bounds = card.getBoundingClientRect();
    const horizontal = (event.clientX - bounds.left) / bounds.width;
    const vertical = (event.clientY - bounds.top) / bounds.height;
    const tiltStrength = card.classList.contains("project-card") ? 9 : 5;
    card.style.setProperty("--tilt-x", `${(0.5 - vertical) * tiltStrength}deg`);
    card.style.setProperty("--tilt-y", `${(horizontal - 0.5) * tiltStrength * 1.2}deg`);
    card.style.setProperty("--glow-x", `${horizontal * 100}%`);
    card.style.setProperty("--glow-y", `${vertical * 100}%`);
    card.classList.add("is-tilting");
  });

  card.addEventListener("pointerleave", () => resetCardMotion(card));
});

// Draw the animated signal traces and moving scan line in the hero canvas.
function drawSignal(timestamp) {
  signalAnimationFrame = null;

  if (
    document.body.classList.contains("compact-view") ||
    reducedMotionQuery.matches ||
    !heroIsVisible ||
    document.hidden
  ) {
    return;
  }

  if (timestamp - lastSignalFrameTime < signalFrameInterval) {
    signalAnimationFrame = window.requestAnimationFrame(drawSignal);
    return;
  }
  lastSignalFrameTime = timestamp;

  const bounds = signalCanvas.getBoundingClientRect();
  if (!bounds.width || !bounds.height) {
    return;
  }

  const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
  const canvasWidth = Math.round(bounds.width * pixelRatio);
  const canvasHeight = Math.round(bounds.height * pixelRatio);
  if (signalCanvas.width !== canvasWidth || signalCanvas.height !== canvasHeight) {
    signalCanvas.width = canvasWidth;
    signalCanvas.height = canvasHeight;
  }

  const width = bounds.width;
  const height = bounds.height;
  const time = timestamp * 0.001;
  const isDark = document.body.classList.contains("dark-theme");
  const traces = isDark
    ? ["#a8c7d9", "#f6df83", "#7598b2"]
    : ["#496d87", "#b78b20", "#91a8b8"];

  signalContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  signalContext.clearRect(0, 0, width, height);
  signalContext.lineWidth = 1;
  signalContext.strokeStyle = isDark ? "rgba(168, 199, 217, 0.09)" : "rgba(73, 109, 135, 0.08)";
  for (let y = 28; y < height; y += 38) {
    signalContext.beginPath();
    signalContext.moveTo(0, y);
    signalContext.lineTo(width, y);
    signalContext.stroke();
  }

  traces.forEach((color, index) => {
    const center = height * (0.34 + index * 0.16);
    const amplitude = 20 + index * 7;
    const frequency = 0.012 + index * 0.003;
    signalContext.beginPath();
    for (let x = 0; x <= width; x += 5) {
      const envelope = 0.7 + 0.3 * Math.sin(x * 0.003 + time * 0.45);
      const y =
        center +
        Math.sin(x * frequency + time * (1.1 + index * 0.22) + index * 1.7) * amplitude * envelope +
        Math.sin(x * 0.031 - time * 1.8 + index) * amplitude * 0.12;
      if (x === 0) {
        signalContext.moveTo(x, y);
      } else {
        signalContext.lineTo(x, y);
      }
    }
    signalContext.strokeStyle = color;
    signalContext.globalAlpha = index === 1 ? 0.34 : 0.24;
    signalContext.lineWidth = index === 1 ? 1.8 : 1.3;
    signalContext.stroke();
  });

  signalContext.globalAlpha = 1;
  const sweepX = (time * 84) % (width + 160) - 80;
  const sweep = signalContext.createLinearGradient(sweepX - 80, 0, sweepX + 80, 0);
  sweep.addColorStop(0, "rgba(246, 223, 131, 0)");
  sweep.addColorStop(0.5, isDark ? "rgba(246, 223, 131, 0.12)" : "rgba(183, 139, 32, 0.1)");
  sweep.addColorStop(1, "rgba(246, 223, 131, 0)");
  signalContext.fillStyle = sweep;
  signalContext.fillRect(sweepX - 80, 0, 160, height);

  signalAnimationFrame = window.requestAnimationFrame(drawSignal);
}

// Start/stop canvas work to avoid unnecessary animation while hidden or off-screen.
function startSignalAnimation() {
  if (signalContext && heroIsVisible && signalAnimationFrame === null && !document.hidden) {
    lastSignalFrameTime = 0;
    signalAnimationFrame = window.requestAnimationFrame(drawSignal);
  }
}

function stopSignalAnimation() {
  if (signalAnimationFrame !== null) {
    window.cancelAnimationFrame(signalAnimationFrame);
    signalAnimationFrame = null;
  }
}

// Reveal page sections as they enter the viewport, respecting reduced-motion settings.
function setupScrollReveals() {
  if (!("IntersectionObserver" in window) || reducedMotionQuery.matches) {
    return;
  }

  if (!revealObserver) {
    revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-revealed");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.14, rootMargin: "0px 0px -32px 0px" });
  }

  revealTargets.forEach((element, index) => {
    if (!element.classList.contains("is-revealed")) {
      element.style.setProperty("--reveal-delay", `${(index % 4) * 35}ms`);
      element.classList.add("reveal-on-scroll");
      revealObserver.observe(element);
    }
  });
}

// Coordinate visual motion with the active view and reduced-motion preference.
function updatePortfolioMotion() {
  const fullViewActive = !document.body.classList.contains("compact-view");
  const motionActive = fullViewActive && !reducedMotionQuery.matches;
  document.body.classList.toggle("portfolio-motion", motionActive);

  if (!motionActive) {
    stopSignalAnimation();
    if (revealObserver) {
      revealObserver.disconnect();
    }
    if (heroVisibilityObserver) {
      heroVisibilityObserver.disconnect();
    }
    heroIsVisible = false;
    document.body.classList.remove("hero-in-view");
    motionCards.forEach(resetCardMotion);
    return;
  }

  setupScrollReveals();
  if ("IntersectionObserver" in window) {
    if (!heroVisibilityObserver) {
      heroVisibilityObserver = new IntersectionObserver(([entry]) => {
        heroIsVisible = entry.isIntersecting;
        document.body.classList.toggle("hero-in-view", heroIsVisible);
        if (heroIsVisible) {
          startSignalAnimation();
        } else {
          stopSignalAnimation();
        }
      }, { rootMargin: "120px 0px" });
    }
    heroVisibilityObserver.observe(heroSection);
  } else {
    heroIsVisible = true;
    document.body.classList.add("hero-in-view");
    startSignalAnimation();
  }
}

updatePortfolioMotion();

// React to OS-level reduced-motion changes.
if (typeof reducedMotionQuery.addEventListener === "function") {
  reducedMotionQuery.addEventListener("change", updatePortfolioMotion);
} else {
  reducedMotionQuery.addListener(updatePortfolioMotion);
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    stopSignalAnimation();
  } else {
    updatePortfolioMotion();
  }
});

// Theme persistence and toggle.
function setTheme(theme) {
  const isDark = theme === "dark";
  document.body.classList.toggle("dark-theme", isDark);
  themeButton.querySelector(".theme-label").textContent = isDark ? "Light" : "Dark";
  themeButton.setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} theme`);
  localStorage.setItem("theme", theme);
}

const savedTheme = localStorage.getItem("theme");
if (savedTheme) {
  setTheme(savedTheme);
}

themeButton.addEventListener("click", () => {
  const nextTheme = document.body.classList.contains("dark-theme") ? "light" : "dark";
  setTheme(nextTheme);
});

// Show the back-to-top button after scrolling and return smoothly to the top.
window.addEventListener("scroll", () => {
  backToTopButton.classList.toggle("visible", window.scrollY > 500);
});

backToTopButton.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: "smooth" });
});

// Switch between full and compact layouts, then reset the scroll position.
viewToggleButton.addEventListener("click", () => {
  const isCompactView = document.body.classList.toggle("compact-view");
  viewToggleButton.setAttribute("aria-pressed", String(isCompactView));
  viewToggleButton.textContent = isCompactView ? "Full portfolio" : "Compact view";
  updatePortfolioMotion();
  window.scrollTo(0, 0);
});

// Keep the footer copyright year current.
document.querySelector("#year").textContent = new Date().getFullYear();