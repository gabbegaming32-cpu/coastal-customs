const header = document.querySelector("[data-header]");
const menuButton = document.querySelector("[data-menu]");
const nav = document.querySelector("[data-nav]");

menuButton?.addEventListener("click", () => {
  header.classList.toggle("nav-open");
  const isOpen = header.classList.contains("nav-open");
  menuButton.setAttribute("aria-label", isOpen ? "Close menu" : "Open menu");
});

nav?.addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    header.classList.remove("nav-open");
    menuButton?.setAttribute("aria-label", "Open menu");
  }
});

const packageButtons = document.querySelectorAll("[data-package]");
const packagePanels = document.querySelectorAll("[data-package-panel]");

packageButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const selected = button.dataset.package;

    packageButtons.forEach((item) => {
      item.classList.toggle("is-active", item === button);
    });

    packagePanels.forEach((panel) => {
      panel.classList.toggle("is-active", panel.dataset.packagePanel === selected);
    });
  });
});

const revealItems = document.querySelectorAll(".section-reveal");

const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.16 }
);

revealItems.forEach((item) => revealObserver.observe(item));
