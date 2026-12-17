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

// Desktop and portrait phases (turns), period in seconds and optional short label.
// Each layout has its own timing to separate satellites at projected crossings.
const paths = {
  "Embedding Gemma 2": [0.29028, 0.23056, 108],
  "Jev RAG": [0.42778, 0.82778, 54],
  Birdfeeder: [0.52222, 0.51944, 54],
  "Gated Convolution Kernel": [0.78888, 0.30834, 54, "Gated Conv."],
  "Bonsai 2": [0.82083, 0.74861, 108],
  "Finance Loop": [0, 0, 108],
  "Student Endowment": [0.43888, 0.43888, 54, "Endowment"],
  "Vector Database & Search": [0.90834, 0.88056, 54, "Vector Search"],
  "Tensor C++": [0.25278, 0.25556, 54],
};
const satellites = [...projects].map((project) => {
  const title = project.querySelector("strong").textContent;
  const [phase, mobilePhase, period, label] = paths[title] || [0, 0, 80];
  const topics = project.dataset.category.split(" ");
  const indices = topics.map((topic) => worlds.findIndex((world) => world.textContent === topic));
  const button = document.createElement("button");
  button.className = "satellite";
  button.textContent = label || title;
  button.setAttribute("aria-label", title + " — " + topics.join(" and "));
  button.setAttribute("aria-haspopup", "dialog");
  button.onclick = () => showProject(project);
  space.append(button);
  return { button, phase, mobilePhase, period, indices };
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

// World coordinates are in the XZ plane, with Y pointing up.
let centers,
  unit,
  yaw = 0,
  tilt = 0,
  starBoxes,
  drag;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
function project(x, y, z) {
  const phone = compact.matches;
  const pitch = (phone ? 0.94 : 0.57) + tilt;
  const depth = x * Math.sin(yaw) + z * Math.cos(yaw);
  const distance = phone ? 24 : 8.5;
  const k = (unit * distance) / (distance - depth * Math.cos(pitch) - y * Math.sin(pitch));
  return [
    width / 2 + (x * Math.cos(yaw) - z * Math.sin(yaw)) * k,
    height * (phone ? 0.445 : 0.423) + (depth * Math.sin(pitch) - y * Math.cos(pitch)) * k,
    k,
  ];
}

// A shared path uses the line between the two stars as its local axis.
function position(indices, angle) {
  const [x, z] = centers[indices[0]];
  if (indices.length === 1)
    return project(x + 0.68 * Math.cos(angle), 0.055, z + 0.68 * Math.sin(angle));
  const [u, v] = centers[indices[1]];
  const length = Math.hypot(u - x, v - z);
  const along = 0.5 + (0.5 + 0.86 / length) * Math.cos(angle);
  const across = (0.87 * Math.sin(2 * angle)) / length;
  return project(
    x + (u - x) * along - (v - z) * across,
    0.105 + 0.05 * Math.sin(angle),
    z + (v - z) * along + (u - x) * across,
  );
}

function gravityGrid() {
  const c = background;
  const vertical = compact.matches;
  const extent = vertical ? 6 : 4.5;
  // Pull the mesh inward as well as downward near each mass.
  const grid = new Path2D();
  for (let axis = 0; axis < 2; axis++) {
    for (let j = -54; j <= 54; j++) {
      const fixed = j * 0.106;
      for (let i = -140; i <= 140; i++) {
        const t = (i * extent) / 140;
        const x = axis ? fixed : t,
          z = axis ? t : fixed;
        let a = x,
          b = z,
          y = 0;
        for (const [u, v] of centers) {
          const r2 = (x - u) ** 2 + (z - v) ** 2;
          const pull = 0.48 * Math.exp(-r2 * 1.65);
          a += (u - x) * pull;
          b += (v - z) * pull;
          y -= 0.84 / (1 + 3.7 * r2);
        }
        const [sx, sy] = project(a, y, b);
        if (i === -140) grid.moveTo(sx, sy);
        else grid.lineTo(sx, sy);
      }
    }
  }
  c.lineWidth = 0.7;
  c.strokeStyle = "#998de266";
  c.stroke(grid);
  // Edge fade keeps the curved surface continuous with the night sky.
  c.globalCompositeOperation = "destination-in";
  for (const horizontal of [true, false]) {
    const fade = c.createLinearGradient(0, 0, horizontal ? width : 0, horizontal ? 0 : height);
    fade.addColorStop(0, "transparent");
    fade.addColorStop(horizontal ? 0.09 : 0.17, "black");
    fade.addColorStop(horizontal ? 0.91 : 0.86, "black");
    fade.addColorStop(1, "transparent");
    c.fillStyle = fade;
    c.fillRect(0, 0, width, height);
  }
  c.globalCompositeOperation = "source-over";
  c.lineWidth = 1;
}

// Cache the photospheres so rotating the camera only changes their projection.
function photosphere(color) {
  const disc = document.createElement("canvas");
  disc.width = disc.height = 160;
  const c = disc.getContext("2d");
  const g = c.createRadialGradient(70, 68, 0, 80, 80, 80);
  g.addColorStop(0, "#fff");
  g.addColorStop(0.73, color);
  g.addColorStop(1, "#fff");
  c.fillStyle = g;
  c.fillRect(0, 0, 160, 160);
  let seed = 85;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 7500; i++) {
    c.fillStyle = rand() < 0.8 ? "#ffffff68" : color + "66";
    c.fillRect(rand() * 160, rand() * 160, rand() * 5, rand() * 5);
  }
  return disc;
}
const stars = colors.map(photosphere);

function renderScene() {
  const c = background;
  // Fit the projected orbital envelope as the camera turns.
  unit = 1;
  let fit = Infinity;
  for (const { indices } of satellites) {
    for (let n = 0; n < 80; n++) {
      const [x, y] = position(indices, (n * tau) / 80);
      const baseline = height * (compact.matches ? 0.445 : 0.423);
      fit = Math.min(
        fit,
        (width / 2 - 17) / Math.abs(x - width / 2),
        (y > baseline ? height - baseline - 28 : baseline - 28) / Math.abs(y - baseline),
      );
    }
  }
  unit = Math.min(
    fit,
    compact.matches ? Math.min(width / 2.75, 166) : Math.min(width / 4.85, height / 2.58),
  );
  c.clearRect(0, 0, width, height);
  gravityGrid();
  let seed = 61;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < (width * height) / 540; i++) {
    c.fillStyle = "rgba(236,232,255," + (0.1 + random() * 0.65) + ")";
    const size = random() ** 3 * 1.65 + 0.3;
    c.fillRect(random() * width, random() * height, size, size);
  }
  starBoxes = worlds.map((world, i) => {
    const [u, v] = centers[i];
    const [x, y, k] = project(u, -0.07, v);
    const r = k * (i === 1 ? 0.164 : 0.145);
    const halo = c.createRadialGradient(x, y, r * 0.8, x, y, r * 4.3);
    for (const [stop, alpha] of [
      [0, "ed"],
      [0.09, "88"],
      [0.36, "36"],
      [1, "00"],
    ])
      halo.addColorStop(stop, colors[i] + alpha);
    c.fillStyle = halo;
    c.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
    c.save();
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.clip();
    c.drawImage(stars[i], x - r, y - r, 2 * r, 2 * r);
    c.restore();
    world.style.left = x + "px";
    world.style.top = y + r + 16 + "px";
    return [x - 46, y - r - 3, x + 46, y + r + 29];
  });
  tracks = new Map();
  for (const item of satellites) {
    const key = item.indices.join();
    if (tracks.has(key)) continue;
    const path = new Path2D();
    for (let i = 0; i <= 360; i++) path.lineTo(...position(item.indices, (tau * i) / 360));
    c.strokeStyle = item.indices.length === 1 ? "#fff5e7b8" : "#efe6ff94";
    c.setLineDash(item.indices.length === 1 ? [] : [1.5, 3]);
    c.stroke(path);
    tracks.set(key, path);
  }
  c.setLineDash([]);
  draw();
}

function layout() {
  if (space.hidden) return;
  width = space.clientWidth;
  height = space.clientHeight;
  const scale = Math.min(devicePixelRatio, 2);
  canvas.width = sky.width = width * scale;
  canvas.height = sky.height = height * scale;
  for (const context of [ctx, background]) context.scale(scale, scale);
  const phone = compact.matches;

  centers = phone
    ? [
        [-0.12, -2.42],
        [0.12, 0],
        [-0.12, 2.42],
      ]
    : [
        [-1.23, -0.8],
        [0, 0.91],
        [1.23, -0.8],
      ];
  for (const item of satellites) {
    item.width = item.button.offsetWidth;
    item.side = null;
  }
  renderScene();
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
  for (const offset of [47, -81, 76, -110, 106, -140]) {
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
      (index === item.side && index < 8 ? -4 : index >= 8 ? index + 10 : index);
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
  const occupied = [...starBoxes];
  for (const item of satellites) {
    const { indices, button } = item;
    const angle =
      tau *
      ((compact.matches ? item.mobilePhase : item.phase) +
        (elapsed + (compact.matches ? 97.75 : 15)) / item.period);
    [item.x, item.y, item.scale] = position(indices, angle);
    button.style.setProperty("--size", (10 * item.scale) / unit + "px");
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

// Restrict angles to keep paths in frame and leave vertical touch gestures for scrolling.
const resetCamera = document.querySelector("#reset-camera");
function rotate(angle, elevation) {
  const limit = compact.matches ? 0.105 : 0.58;
  yaw = clamp(angle, -limit, limit);
  tilt = clamp(elevation, -0.13, 0.105);
  resetCamera.disabled = yaw === 0 && tilt === 0;
  renderScene();
}
resetCamera.onclick = () => rotate(0, 0);
canvas.addEventListener("keydown", (event) => {
  const step = compact.matches ? 0.035 : 0.12;
  const changes = {
    ArrowLeft: [-step, 0],
    ArrowRight: [step, 0],
    ArrowUp: [0, 0.04],
    ArrowDown: [0, -0.04],
    Home: [-yaw, -tilt],
  };
  const change = changes[event.key];
  if (!change) return;
  event.preventDefault();
  rotate(yaw + change[0], tilt + change[1]);
});
canvas.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || drag) return;
  canvas.setPointerCapture(event.pointerId);
  drag = { x: event.clientX, y: event.clientY, yaw, tilt, id: event.pointerId };
  sync();
});
let pendingCamera;
canvas.addEventListener("pointermove", (event) => {
  if (!drag || event.pointerId !== drag.id) return;
  const angle = drag.yaw + ((event.clientX - drag.x) / width) * (compact.matches ? 0.45 : 2);
  const elevation = drag.tilt + ((drag.y - event.clientY) / height) * 0.65;
  cancelAnimationFrame(pendingCamera);
  pendingCamera = requestAnimationFrame(() => rotate(angle, elevation));
});
canvas.addEventListener("lostpointercapture", () => {
  drag = null;
  sync();
});
compact.addEventListener("change", () => {
  yaw = tilt = 0;
  resetCamera.disabled = true;
  layout();
});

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
    !drag &&
    !dialog.open &&
    !space.querySelector(".satellite:focus-visible") &&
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
  space.hidden = motion.hidden = document.querySelector(".camera").hidden = !map;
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
