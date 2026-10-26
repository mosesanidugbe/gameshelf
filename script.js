const games = window.gameShelfGames;

const grid = document.querySelector("#game-grid");
const searchInput = document.querySelector("#game-search");
const filterToggle = document.querySelector("#filter-toggle");
const filterMenu = document.querySelector("#filter-menu");
const filterCurrent = document.querySelector("#filter-current");
const filterOptions = [...document.querySelectorAll("[data-filter]")];
const emptyState = document.querySelector("#empty-state");
const count = document.querySelector("#game-count");
const headingCount = document.querySelector("#heading-count");
const toast = document.querySelector("#toast");
let activeFilter = "all";
let toastTimer;

function renderGames() {
  const query = searchInput.value.trim().toLowerCase();
  let visibleGames = games.filter((game) => {
    const matchesFilter = activeFilter === "all" || game.status.toLowerCase() === activeFilter;
    const matchesSearch = [game.title, game.libraryTitle || game.title, game.platform, game.status].join(" ").toLowerCase().includes(query);
    return matchesFilter && matchesSearch;
  });

  grid.innerHTML = visibleGames.map((game) => `
    <a class="game-card" href="game-details.html?id=${game.id}" aria-label="View details for ${game.title}">
      <div class="game-art" style="--cover-bg:${game.cover}">
        <span class="game-status" data-status="${game.status}">${game.status}</span>
        <span class="cover-symbol" aria-hidden="true">${game.symbol}</span>
        <div class="cover-wordmark"><span class="cover-kicker">${game.kicker}</span>${game.wordmark}</div>
      </div>
      <div class="game-info">
        <h3 class="game-title" title="${game.libraryTitle || game.title}">${game.libraryTitle || game.title}</h3>
        <div class="game-platform">${game.platform}</div>
        <div class="game-meta">
          <span class="game-rating"><span aria-hidden="true">★</span> ${game.rating}</span>
          <span class="game-year">${game.year}</span>
        </div>
      </div>
    </a>
  `).join("");

  emptyState.hidden = visibleGames.length > 0;
  grid.hidden = visibleGames.length === 0;
  count.innerHTML = `${String(games.length).padStart(2, "0")} <span>games</span>`;
  headingCount.textContent = String(visibleGames.length).padStart(2, "0");
}

function setFilterMenuOpen(open) {
  filterMenu.hidden = !open;
  filterToggle.setAttribute("aria-expanded", String(open));
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2400);
}

filterToggle.addEventListener("click", () => {
  setFilterMenuOpen(filterMenu.hidden);
});

filterOptions.forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    filterCurrent.textContent = button.textContent.trim().replace(/\s+\d+$/, "");
    filterOptions.forEach((item) => {
      const selected = item === button;
      item.classList.toggle("is-selected", selected);
      item.setAttribute("aria-pressed", String(selected));
    });
    setFilterMenuOpen(false);
    renderGames();
  });
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".filter-dropdown")) setFilterMenuOpen(false);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !filterMenu.hidden) {
    setFilterMenuOpen(false);
    filterToggle.focus();
  }
  if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
    event.preventDefault();
    searchInput.focus();
  }
});

searchInput.addEventListener("input", renderGames);
document.querySelector("#search-form").addEventListener("submit", (event) => event.preventDefault());
document.querySelector("#discover-button").addEventListener("click", () => showToast("Discover will have its own screen later."));
document.querySelector("#activity-button").addEventListener("click", () => showToast("Your gaming activity will live here later."));

renderGames();