const filters = document.querySelector(".filters");
const projects = document.querySelectorAll("#work details");

filters.hidden = false;
filters.addEventListener("click", (event) => {
  const selected = event.target.closest("button");
  if (!selected) return;

  for (const button of filters.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", button === selected);
  }
  const category = selected.textContent;
  for (const project of projects) {
    project.hidden = category !== "All" && !project.dataset.category.split(" ").includes(category);
  }
});
