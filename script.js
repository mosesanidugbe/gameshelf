const games = [
  { id: 1, title: "Elden Ring", platform: "PS5 · Action RPG", status: "Playing", rating: "9.5", year: "2022", kicker: "RISE, TARNISHED", wordmark: "ELDEN<br>RING", symbol: "✦", cover: "linear-gradient(145deg, #b38c4c 0%, #5b4939 38%, #202b29 100%)" },
  { id: 2, title: "Hollow Knight", platform: "Nintendo Switch · Metroidvania", status: "Backlog", rating: "9.0", year: "2017", kicker: "A KINGDOM IN RUIN", wordmark: "HOLLOW<br>KNIGHT", symbol: "◉", cover: "linear-gradient(145deg, #617b8d 0%, #273d52 48%, #151c2c 100%)" },
  { id: 3, title: "Cyberpunk 2077", platform: "PC · Open world RPG", status: "Playing", rating: "8.6", year: "2020", kicker: "WELCOME TO NIGHT CITY", wordmark: "CYBER<br>PUNK", symbol: "2077", cover: "linear-gradient(145deg, #f6c84e 0%, #d17d3b 40%, #512f3c 100%)" },
  { id: 4, title: "God of War Ragnarök", platform: "PS5 · Action adventure", status: "Completed", rating: "9.2", year: "2022", kicker: "BE A BETTER GOD", wordmark: "GOD OF<br>WAR", symbol: "ᛟ", cover: "linear-gradient(145deg, #9db4bf 0%, #4e6878 42%, #253542 100%)" },
  { id: 5, title: "Stardew Valley", platform: "PC · Farming sim", status: "Backlog", rating: "8.9", year: "2016", kicker: "A PLACE TO CALL HOME", wordmark: "STARDEW<br>VALLEY", symbol: "✿", cover: "linear-gradient(145deg, #b7d878 0%, #5f9a77 44%, #315d68 100%)" },
  { id: 6, title: "The Witcher 3", platform: "PC · Fantasy RPG", status: "Completed", rating: "9.3", year: "2015", kicker: "THE WILD HUNT", wordmark: "THE<br>WITCHER", symbol: "ᛉ", cover: "linear-gradient(145deg, #b8a18b 0%, #65565a 42%, #252b38 100%)" },
  { id: 7, title: "Hades", platform: "Nintendo Switch · Roguelike", status: "Backlog", rating: "9.1", year: "2020", kicker: "DEFY THE GOD OF THE DEAD", wordmark: "HADES", symbol: "♜", cover: "linear-gradient(145deg, #f3a34f 0%, #c34c3c 45%, #582c48 100%)" },
  { id: 8, title: "Spider-Man 2", platform: "PS5 · Action adventure", status: "Completed", rating: "8.8", year: "2023", kicker: "BE GREATER. TOGETHER.", wordmark: "MARVEL'S<br>SPIDER-MAN", symbol: "✕", cover: "linear-gradient(145deg, #e95c55 0%, #a52d43 45%, #30233f 100%)" }
];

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
let sortNewestFirst = true;
let toastTimer;

function renderGames() {
  const query = searchInput.value.trim().toLowerCase();
  let visibleGames = games.filter((game) => {
    const matchesFilter = activeFilter === "all" || game.status.toLowerCase() === activeFilter;
    const matchesSearch = [game.title, game.platform, game.status].join(" ").toLowerCase().includes(query);
    return matchesFilter && matchesSearch;
  });

  if (!sortNewestFirst) visibleGames = [...visibleGames].reverse();
  grid.innerHTML = visibleGames.map((game) => `
    <article class="game-card">
      <div class="game-art" style="--cover-bg:${game.cover}">
        <span class="game-status" data-status="${game.status}">${game.status}</span>
        <span class="cover-symbol" aria-hidden="true">${game.symbol}</span>
        <div class="cover-wordmark"><span class="cover-kicker">${game.kicker}</span>${game.wordmark}</div>
      </div>
      <div class="game-info">
        <h3 class="game-title" title="${game.title}">${game.title}</h3>
        <div class="game-platform">${game.platform}</div>
        <div class="game-meta">
          <span class="game-rating"><span aria-hidden="true">★</span> ${game.rating}</span>
          <span class="game-year">${game.year}</span>
        </div>
      </div>
    </article>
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
document.querySelector("#sort-button").addEventListener("click", () => {
  sortNewestFirst = !sortNewestFirst;
  document.querySelector("#sort-button span").textContent = sortNewestFirst ? "Recent" : "Title";
  renderGames();
});
document.querySelector("#discover-button").addEventListener("click", () => showToast("Discover will have its own screen later."));
document.querySelector("#activity-button").addEventListener("click", () => showToast("Your gaming activity will live here later."));
document.querySelector(".avatar-button").addEventListener("click", () => showToast("Profile and account settings are coming later."));

renderGames();