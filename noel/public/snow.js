const canvas = document.querySelector("#snow"),
  g = canvas.getContext("2d");
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
let enabled = localStorage.getItem("nx:snow") !== "off" && !reduce.matches;
let flakes = [],
  w,
  h,
  frame,
  last = 0,
  scene,activeHost;
export function controlLabel() {
  return enabled ? "Tắt tuyết và chuyển động" : "Bật tuyết và chuyển động";
}
function resize() {
  w = canvas.width = innerWidth;
  h = canvas.height = innerHeight;
  flakes = Array.from({ length: Math.min(110, w / 11) }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    r: 0.45 + Math.random() * 1.65,
    drift: Math.random() * 7,
  }));
}
function loop(ms) {
  if (!enabled || document.hidden) return;
  frame = requestAnimationFrame(loop);
  if (ms - last < 33) return;
  const dt = Math.min(0.06, (ms - last) / 1000);
  last = ms;
  g.clearRect(0, 0, w, h);
  for (const f of flakes) {
    f.x = (f.x + dt * (9 + Math.sin(ms / 1400 + f.drift) * 15) + w) % w;
    f.y = (f.y + dt * (12 + f.r * 12)) % h;
    g.beginPath();
    g.arc(f.x, f.y, f.r, 0, Math.PI * 2);
    g.fillStyle = "rgba(141,184,210," + (0.16 + 0.16 * f.r) + ")";
    g.fill();
  }
  scene?.draw(ms);
}
function reset() {
  cancelAnimationFrame(frame);
  g.clearRect(0, 0, w, h);
  document.body.classList.toggle("still", !enabled);
  if (enabled && !document.hidden) frame = requestAnimationFrame(loop);
}
export function toggleSnow() {
  enabled = !enabled;
  localStorage.setItem("nx:snow", enabled ? "on" : "off");
  reset();
}
addEventListener("resize", resize);
document.addEventListener("visibilitychange", reset);
reduce.onchange = () => {
  enabled = !reduce.matches && localStorage.getItem("nx:snow") !== "off";
  reset();
};
resize();
reset();
export async function winter() {
  const host=document.querySelector(".scene");
  if(host&&host===activeHost)return;
  activeHost=host;
  scene?.dispose();
  scene = null;

  if (!host) return;
  const { create } = await import("./pine.js");
  if (host.isConnected) {
    scene = create(host);
    scene.draw(0);
  }
}

