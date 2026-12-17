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

const space = document.querySelector("#space");
const catalog = document.querySelector("#catalog");
const dialog = document.querySelector("dialog");
const motion = document.querySelector("#motion");
const orbits = document.querySelector("#orbits");
const list = document.querySelector("#list");
const worlds = [...space.querySelectorAll(".world")];
const canvas = space.querySelector("canvas");
const ctx = canvas.getContext("2d");
const compact = matchMedia("(max-width: 900px)");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const tau = 2 * Math.PI;
const colors = ["#98c9ff", "#ff7940", "#ffd18c"];

function showProject(project) {
  dialog.querySelector("h2").textContent = project.querySelector("strong").textContent;
  dialog.querySelector(".overline").textContent = project.dataset.category.split(" ").join(" + ");
  dialog
    .querySelector(".content")
    .replaceChildren(
      project.querySelector(".stat").cloneNode(true),
      project.querySelector(".detail").cloneNode(true),
    );
  dialog.showModal();
  dialog.scrollTop = 0;
}
dialog.querySelector(".close").onclick = () => dialog.close();
dialog.addEventListener("click", (event) => {
  if (event.target !== dialog) return;
  const box = dialog.getBoundingClientRect();
  if (
    event.clientX < box.left ||
    event.clientX > box.right ||
    event.clientY < box.top ||
    event.clientY > box.bottom
  )
    dialog.close();
});

// Each entry sets the initial phase (in turns), period in seconds and optional short label.
const paths = {
  "Embedding Gemma 2": [0.33, 108],
  "Jev RAG": [0.9075, 54],
  Birdfeeder: [0.76, 54],
  "Gated Convolution Kernel": [0.67, 54, "Gated Conv."],
  "Bonsai 2": [0.605, 108],
  "Finance Loop": [0.001, 108],
  "Student Endowment": [0.22, 54, "Endowment"],
  "Vector Database & Search": [0.4625, 54, "Vector Search"],
  "Tensor C++": [0.12, 54],
};
const satellites = [...projects].map((project) => {
  const title = project.querySelector("strong").textContent;
  const [phase, period, label] = paths[title] || [0, 80];
  const topics = project.dataset.category.split(" ");
  const indices = topics.map((topic) => worlds.findIndex((world) => world.textContent === topic));
  const button = document.createElement("button");
  button.className = "satellite";
  button.textContent = label || title;
  button.setAttribute("aria-label", title + " — " + topics.join(" and "));
  button.setAttribute("aria-haspopup", "dialog");
  button.onclick = () => showProject(project);
  space.append(button);
  return { button, phase, period, indices };
});

let width,
  height,
  tracks,
  elapsed = 0,
  previous = 0,
  frame;
let visible = false,
  paused = reduced.matches;
const sky = document.createElement("canvas");
const background = sky.getContext("2d");

// Rotate the coordinate system on narrow screens. Two-topic projects follow
// a lemniscate whose lobes enclose their respective topic centers.
function position(indices, angle) {
  const vertical = compact.matches;
  const length = vertical ? height : width;
  const radius = vertical ? Math.min(width * 0.25, 105) : height * 0.208;
  const shared = indices.length === 2;
  const along =
    length * ((indices[0] + (shared ? 1 : 0.5)) / 3 + (shared ? 0.311 : 0.114) * Math.cos(angle));
  const across =
    (vertical ? width : height) / 2 +
    (shared ? radius * 1.62 * Math.sin(2 * angle) : radius * Math.sin(angle));
  return vertical ? [across, along] : [along, across];
}

function layout() {
  if (space.hidden) return;
  width = space.clientWidth;
  height = space.clientHeight;
  const scale = Math.min(devicePixelRatio, 2);
  canvas.width = sky.width = width * scale;
  canvas.height = sky.height = height * scale;
  for (const context of [ctx, background]) context.scale(scale, scale);
  let seed = 61;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < (width * height) / 650; i++) {
    background.fillStyle = "rgba(255,255,255," + (0.1 + random() * 0.52) + ")";
    const size = random() * 1.45;
    background.fillRect(random() * width, random() * height, size, size);
  }
  worlds.forEach((world, i) => {
    const fraction = (i + 0.5) / 3;
    world.style.left = (compact.matches ? width / 2 : width * fraction) + "px";
    world.style.top = (compact.matches ? height * fraction : height / 2) + "px";
  });
  tracks = new Map();
  for (const item of satellites) {
    item.width = item.button.offsetWidth;
    item.side = null;
    const key = item.indices.join();
    if (!tracks.has(key)) {
      const path = new Path2D();
      for (let i = 0; i <= 480; i++) path.lineTo(...position(item.indices, (tau * i) / 480));
      const color = colors[item.indices[0]];
      background.strokeStyle = color + "72";
      if (item.indices.length === 2) {
        const a = (item.indices[0] + 0.5) / 3,
          b = a + 1 / 3;
        const gradient = compact.matches
          ? background.createLinearGradient(0, height * a, 0, height * b)
          : background.createLinearGradient(width * a, 0, width * b, 0);
        gradient.addColorStop(0, color + "88");
        gradient.addColorStop(1, colors[item.indices[1]] + "88");
        background.strokeStyle = gradient;
      }
      background.stroke(path);
      tracks.set(key, path);
    }
  }
  draw();
}

function overlaps(a, b) {
  return (
    Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) *
    Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]))
  );
}

// Prefer the previous label position until it would obscure a planet or project.
function place(item, occupied) {
  const { x, y, button, width: w } = item;
  const candidates = [
    [-w / 2, -42],
    [-w / 2, 8],
    [9, -17],
    [-w - 9, -17],
    [-w + 12, -42],
    [-12, -42],
    [-w + 12, 8],
    [-12, 8],
  ];
  for (const offset of [47, -81, 76, -110]) {
    for (const ratio of [0.5, 0, 1]) candidates.push([-w * ratio, offset]);
  }
  let best = Infinity,
    box;
  for (const [index, [dx, dy]] of candidates.entries()) {
    const left = Math.max(0, Math.min(width - w, x + dx));
    const top = Math.max(0, Math.min(height - 34, y + dy));
    const rect = [left, top + 4, left + w, top + 30];
    const cost =
      occupied.reduce((sum, r) => sum + overlaps(rect, r), 0) +
      (index === item.side ? -4 : index >= 8 ? index + 10 : index);
    if (cost < best) {
      best = cost;
      box = rect;
      item.next = index;
    }
  }
  item.side = item.next;
  occupied.push(box);
  const [left, top] = box;
  if (item.side >= 8) {
    ctx.strokeStyle = "#ffffff88";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(Math.min(Math.max(x, left + 6), box[2] - 6), y < top ? top : box[3]);
    ctx.stroke();
  }
  button.style.transform = "translate(" + left + "px," + (top - 4) + "px)";
  button.style.setProperty("--x", x - left + "px");
  button.style.setProperty("--y", y - top + 4 + "px");
}

function draw() {
  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(sky, 0, 0, width, height);
  const occupied = worlds.map((world, i) => {
    const x = compact.matches ? width / 2 : (width * (i + 0.5)) / 3;
    const y = compact.matches ? (height * (i + 0.5)) / 3 : height / 2;
    return [x - 51, y - 39, x + 51, y + 64];
  });
  for (const item of satellites) {
    const { indices, button } = item;
    const angle = tau * (item.phase + elapsed / item.period);
    [item.x, item.y] = position(indices, angle);
    const index = indices.length === 1 || Math.cos(angle) < 0 ? indices[0] : indices[1];
    button.style.setProperty("--color", colors[index]);
    occupied.push([item.x - 9, item.y - 9, item.x + 9, item.y + 9]);
    // A short trail shows direction and connects each satellite to its path.
    ctx.lineWidth = 2;
    for (let j = 0; j < 12; j++) {
      const step = indices.length === 1 ? 0.04 : 0.018;
      ctx.beginPath();
      ctx.moveTo(...position(indices, angle - j * step));
      ctx.lineTo(...position(indices, angle - (j + 1) * step));
      ctx.strokeStyle = colors[index] + (205 - 16 * j).toString(16).padStart(2, "0");
      ctx.stroke();
    }
    ctx.lineWidth = 1;
    if (button.matches(":hover, :focus-visible")) {
      ctx.strokeStyle = colors[index];
      ctx.stroke(tracks.get(indices.join()));
    }
  }
  for (const item of satellites) place(item, occupied);
}

function tick(now) {
  if (now - previous >= 32) {
    elapsed += Math.min(now - previous, 80) / 1000;
    previous = now;
    draw();
  }
  frame = requestAnimationFrame(tick);
}
function sync() {
  cancelAnimationFrame(frame);
  if (space.hidden || !visible) return;
  draw();
  if (
    !paused &&
    !dialog.open &&
    !space.querySelector(":focus-visible") &&
    !space.querySelector(".satellite:hover")
  ) {
    previous = performance.now();
    frame = requestAnimationFrame(tick);
  }
}
function setPaused(value) {
  paused = value;
  motion.textContent = paused ? "▶" : "Ⅱ";
  motion.title = paused ? "Play orbits" : "Pause orbits";
  motion.setAttribute("aria-label", motion.title);
  sync();
}
function setView(map) {
  space.hidden = motion.hidden = !map;
  catalog.hidden = map;
  list.setAttribute("aria-pressed", !map);
  orbits.setAttribute("aria-pressed", map);
  layout();
  sync();
}
motion.onclick = () => setPaused(!paused);
reduced.onchange = () => setPaused(reduced.matches);
orbits.onclick = () => setView(true);
list.onclick = () => setView(false);
for (const event of ["pointerover", "pointerout", "focusin", "focusout"]) {
  space.addEventListener(event, () => requestAnimationFrame(sync));
}
dialog.addEventListener("close", sync);
new ResizeObserver(layout).observe(space);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  sync();
}).observe(space);
document.querySelector(".views").hidden = false;
setPaused(paused);
setView(true);
document.fonts.ready.then(layout);
