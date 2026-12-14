export const tau = Math.PI * 2;
export function poly(g, points, color) {
  g.beginPath();
  for (const p of points) g.lineTo(...p);
  g.closePath();
  g.fillStyle = color;
  g.fill();
}
export function dot(g, x, y, r, color) {
  g.beginPath();
  g.arc(x, y, r, 0, tau);
  g.fillStyle = color;
  g.fill();
}
export function halo(g, x, y, r, c) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r);
  grad.addColorStop(0, c);
  grad.addColorStop(1, "transparent");
  dot(g, x, y, r, grad);
}
export function sky(g, w,phase="night") {
  let seed = 72;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const gradient = g.createLinearGradient(0, 0, 0, 400);
  const palette=phase==="day"?["#317bc6","#6fb4e9","#a7d9f5","#fff7ea","#dfeafa"]:phase==="dusk"?["#353863","#966a95","#f79782","#ffd5a9","#dbc6ee"]:["#080d21","#1a244d","#45417a","#9186bb","#857db7"];
  palette.forEach((v, i) =>
    gradient.addColorStop(i / 4, v),
  );
  g.fillStyle = gradient;
  g.fillRect(0, 0, w, 400);
  const x = Math.max(39,w*(w<690?.22:.56));
  halo(g, x, 82, 180, "#a3e5ff77");
  halo(g, x, 82, 92, "#fbfbff6e");
  dot(g, x, 82, 34, phase==="night"?"#fff6e7":"#ffe48f");
  if(phase==="night"){
    for(const [dx,dy,r] of [[-13,-10,7],[12,11,9],[-9,18,4],[14,-15,3]])
      dot(g,x+dx,82+dy,r,"#ddbe8a44");
  }
  for (let i = 0; i < w * (phase==="day"?0:phase==="night"?.22:.045); i++) {
    let sx = rand() * w,
      sy = rand() * 236,
      r = rand() * 1.6;
    if(Math.hypot(sx-x,sy-82)<38)continue;
    dot(g, sx, sy, r, "#ffffffa6");
    if (i % 13 === 0) {
      halo(g, sx, sy, 10, "#ffefdc98");
      poly(
        g,
        [
          [sx - 4, sy],
          [sx - 1, sy - 1],
          [sx, sy - 6],
          [sx + 1, sy - 1],
          [sx + 4, sy],
          [sx + 1, sy + 1],
          [sx, sy + 6],
          [sx - 1, sy + 1],
        ],
        "#fffcec",
      );
    }
  }
  function pine(x, y, h, col, ice) {
    g.fillStyle = col;
    g.fillRect(x - h * 0.025, y - h * 0.42, h * 0.05, h * 0.42);
    for (let j = 0; j < 4; j++) {
      let b = y - h * (0.1 + j * 0.18),
        r = h * (0.24 - j * 0.035);
      poly(
        g,
        [
          [x - r, b],
          [x, b - h * 0.39],
          [x + r, b],
          [x, b - h * 0.04],
        ],
        col,
      );
      if (ice)
        poly(
          g,
          [
            [x - r * 0.85, b - h * 0.04],
            [x, b - h * 0.39],
            [x + r * 0.78, b - h * 0.08],
            [x, b - h * 0.21],
          ],
          ice,
        );
    }
  }
  for (let j = 0; j < 3; j++) {
    let base = 290 + j * 40;
    for (let a = -170; a < w + 220; a += 100) {
      let px = a + rand() * 80,
        h = rand() * 92 + 76 - j * 12;
      poly(
        g,
        [
          [px - 210, base],
          [px, base - h],
          [px + 220, base],
        ],
        ["#847dc4", "#545799", "#353b77"][j],
      );
      poly(
        g,
        [
          [px, base - h],
          [px + 220, base],
          [px + 53, base],
        ],
        ["#b2a6e2", "#6c70ab", "#45518a"][j],
      );
      if (j === 0)
        poly(
          g,
          [
            [px, base - h],
            [px + 82, base - h * 0.63],
            [px + 18, base - h * 0.76],
            [px - 1, base - h * 0.69],
            [px - 12, base - h * 0.81],
            [px - 72, base - h * 0.66],
          ],
          "#dbdbff",
        );
    }
  }
  for (let i = 0; i < w / 4; i++) {
    let a = rand() * w;
    pine(a, 330 + Math.cos(a / 65) * 17, 26 + rand() * 70, "#303568");
  }
  function hill(y, phase, c) {
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(0, 401);
    for (let a = 0; a <= w + 4; a += 4)
      g.lineTo(a, y + 17 * Math.sin(a / 127 + phase));
    g.lineTo(w, 401);
    g.fill();
  }
  hill(314, 0.3, "#a6a9ef");
  for (let n of [0.47, 0.53, 0.61, 0.91, 0.965]) {
    const a = w * n,
      b = 316 + Math.sin(a / 127 + 0.3) * 17,
      k = rand() * 0.55 + 0.68;
    g.save();
    g.translate(a, b);
    g.scale(k, k);
    g.fillStyle = "#34305a";
    g.fillRect(16, -72, 9, 34);
    poly(
      g,
      [
        [-41, 0],
        [-41, -37],
        [0, -71],
        [39, -37],
        [39, 0],
      ],
      "#503962",
    );
    poly(
      g,
      [
        [39, 0],
        [39, -41],
        [76, -41],
        [76, 0],
      ],
      "#362945",
    );
    poly(
      g,
      [
        [-49, -34],
        [0, -78],
        [44, -35],
        [78, -35],
        [46, -78],
        [0, -78],
        [45, -35],
        [0, -67],
      ],
      "#efefff",
    );
    poly(
      g,
      [
        [0, -78],
        [44, -78],
        [81, -35],
        [42, -35],
      ],
      "#c5d3ff",
    );
    g.fillStyle = "#e4edff";
    g.fillRect(41, -39, 40, 7);
    for (let p of [-22, 15, 57]) {
      halo(g, p, -20, 33, "#ff993ba1");
      g.fillStyle = "#ffd685";
      g.fillRect(p - 7, -29, 14, 19);
      g.fillStyle = "#6b423b";
      g.fillRect(p - 1, -29, 2, 19);
      g.fillRect(p - 7, -21, 14, 2);
    }
    dot(g, 0, -45, 5, "#ffe3a3");
    halo(g, 0, -45, 20, "#ff9f3899");
    g.restore();
  }
  hill(335, 2.7, "#d1dcff");
  for (let n of [0.38, 0.42, 0.49, 0.57, 0.64, 0.88, 0.93, 0.99, 1.01])
    pine(w * n, 357 + 15 * rand(), 65 + rand() * 110, "#1e355f", "#869bd3");
  hill(364, 0.4, "#abbff4");
  hill(389, 1.9, "#daeaff");
}

