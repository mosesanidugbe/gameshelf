const params = new URLSearchParams(window.location.search);
const gameId = Number(params.get("id")) || 1;
const game = window.gameShelfGames.find((item) => item.id === gameId) || window.gameShelfGames[0];
const art = document.querySelector("#details-art");
const toast = document.querySelector("#toast");
let toastTimer;

document.title = game.title + " — Game Shelf";
document.querySelector("#details-title").textContent = game.title;
document.querySelector("#details-subtitle").textContent = game.platform + " · Released " + game.year;
art.style.setProperty("--cover-bg", game.cover);
art.innerHTML = '<span class="details-art-symbol">' + game.symbol + '</span><span class="details-art-wordmark">' + game.wordmark + '</span><span class="details-art-kicker">' + game.kicker + '</span>';
document.querySelector("#details-badges").innerHTML = '<span class="details-rating"><span aria-hidden="true">★</span> ' + game.rating + ' <span class="rating-label">community rating</span></span><span class="details-year">' + game.year + '</span>';
document.querySelector("#details-description").textContent = game.description;
document.querySelector("#genre-list").innerHTML = game.genres.map((genre) => '<span class="genre-chip">' + genre + '</span>').join("");
const facts = [
  ["Release year", game.year],
  ["Developer", game.developer],
  ["Publisher", game.publisher],
  ["Platforms", game.platforms.join(", ")],
  ["Your playtime", game.playtime]
];
document.querySelector("#game-facts").innerHTML = facts.map(([label, value]) => '<div class="game-fact"><dt>' + label + '</dt><dd>' + value + '</dd></div>').join("");
document.querySelector("#shelf-status-copy").textContent = game.status === "Backlog" ? "Waiting in your backlog for your next adventure." : game.status === "Playing" ? "Currently part of your active rotation." : "Marked complete on your shelf.";
const status = document.querySelector("#shelf-status-badge");
status.textContent = game.status;
status.dataset.status = game.status;
const action = document.querySelector("#library-action");
action.textContent = game.status === "Backlog" ? "＋ Add to my library" : "✓ In my library";
action.classList.toggle("is-added", game.status !== "Backlog");
action.addEventListener("click", () => {
  showToast(game.status === "Backlog" ? "Library actions will be connected when Game Shelf is built in React." : "This game is already in your preview library.");
});
function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 2600);
}
document.querySelector("#details-discover").addEventListener("click", () => showToast("Discover will have its own screen later."));
document.querySelector("#details-activity").addEventListener("click", () => showToast("Your gaming activity will live here later."));
