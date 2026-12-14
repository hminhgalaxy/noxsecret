import starFaces from "./stella.js";
// Cảnh 3D Three.js chiếu lên Canvas 2D để vẫn chạy trên máy không bật WebGL.
import {
  Vector3,
  Group,
  OrthographicCamera,
  BoxGeometry,
  Mesh,
} from "./three.core.js";
import { tau, sky, poly, dot, halo } from "./landscape.js";
export function create(host) {
  const bg = document.createElement("canvas"),
    canvas = document.createElement("canvas");
  host.append(bg, canvas);
  const g = canvas.getContext("2d"),
    tree = new Group(),
    cam = new OrthographicCamera(-200, 200, 200, -200, 0.1, 2500);
  cam.position.set(0, 32, 920);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld();
  let w = 0,
    x0 = 0,
    tilt = 0,
    target = 0,
    tick = -100,
    dirty = true;
  const project = (p) => {
    const v = p.clone().applyMatrix4(tree.matrixWorld).project(cam);
    return [x0 + v.x * 200, 200 - v.y * 200, v.z];
  };
  const ring = (r, y, a) => new Vector3(r * Math.cos(a), y, r * Math.sin(a));
  const box = new BoxGeometry(),
    gifts = [];
  for (const [x, z, r, angle, c] of [
    [-90, 60, 52, 0.4, "#b53f62"],
    [78, 70, 64, -0.28, "#744fc2"],
    [47, 106, 42, 0.24, "#db4a58"],
    [-48, 105, 39, -0.16, "#288496"],
  ]) {
    const gift = new Group();
    gift.position.set(x, -153 + r * 0.43, z);
    gift.rotation.y = angle;
    for (const [width, h, d, dy, color] of [
      [1, 0.86, 1, 0, c],
      [1.08, 0.2, 1.08, 0.37, c],
      [0.16, 0.96, 1.09, 0, "#ffc760"],
      [1.09, 0.97, 0.14, 0, "#ffe18a"],
    ]) {
      const obj = new Mesh(box);
      obj.scale.set(width * r, h * r, d * r);
      obj.position.y = dy * r;
      obj.userData.color = color;
      gift.add(obj);
    }
    gift.updateMatrixWorld();
    gifts.push(gift);
  }
  let phase="", nextMeteor=performance.now()+4000, start=-1, meteorX=0, meteorY=0;
  function lighting(force=false){
    const h=new Date(Date.now()+7*3600000).getUTCHours();
    const current=h>=19||h<5?"night":h<7||h>=17?"dusk":"day";
    if(force||phase!==current){
      phase=current;sky(bg.getContext("2d"),w,phase);
    }
  }
  const clock=setInterval(()=>lighting(),60000);
  function resize() {
    if(!host.clientWidth||!host.clientHeight)return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    w = (host.clientWidth * 400) / Math.max(1, host.clientHeight);
    x0 = w * (host.closest(".auth-page") ? 0.5 : w < 690 ? Math.min(.76,Math.max(.5,1-98/w)) : 0.763);
    for (const c of [bg, canvas]) {
      c.width = host.clientWidth * ratio;
      c.height = host.clientHeight * ratio;
      c.getContext("2d").scale(c.width / w, c.height / 400);
    }
    lighting(true);
    dirty = true;
    draw(0);
  }
  const obs = new ResizeObserver(resize);
  obs.observe(host);
  function pointer(ev) {
    const b = host.getBoundingClientRect();
    target = (ev.clientX - b.left) / b.width - 0.5;
  }
  host.parentNode.addEventListener("pointermove", pointer);
  function draw(t) {
    if (!dirty && (t - tick < 45 || host.getBoundingClientRect().bottom < 0))
      return;
    tick = t;
    dirty = false;
    tilt += (target - tilt) * 0.08;
    g.clearRect(0, 0, w, 400);
    if(phase!=="day" && t>0){
      if(t>=nextMeteor){
        start=t;nextMeteor=t+9500+Math.random()*15000;
        meteorX=w*(.55+Math.random()*.4);meteorY=10+Math.random()*65;
      }
      const a=(t-start)/1150;
      if(start>=0 && a>=0 && a<1){
        const x=meteorX-a*195,y=meteorY+a*92;
        g.save();g.globalAlpha=Math.sin(Math.PI*a);
        const tail=g.createLinearGradient(x,y,x+96,y-45);
        tail.addColorStop(0,"white");tail.addColorStop(1,"transparent");
        poly(g,[[x,y],[x+96,y-45],[x,y+2]],tail);halo(g,x,y,12,"#dffaffbb");dot(g,x,y,1.7,"white");g.restore();
      }
    }
    const mobile = w < 690 && !host.closest(".auth-page");
    tree.scale.setScalar(Math.min(mobile ? 0.68 : 1, w/290));
    // Align the projected foot with the same snowbank on every viewport.
    tree.position.y = 167*tree.scale.x-166;
    tree.rotation.y = 0.14 * Math.sin(t / 4400) + tilt * 0.62;
    tree.updateMatrixWorld();
    function at(r, y, a) {
      return project(ring(r, y, a));
    }
    const size = tree.scale.x;
    const [cx,base]=at(0,-167,0),topY=at(0,-78,0)[1];
    g.save();
    g.translate(cx,base);
    g.scale(size,size);
    const drift=g.createLinearGradient(0,-24,0,35);
    drift.addColorStop(0,"#f2f7ff");drift.addColorStop(1,"#c9dcff00");
    g.beginPath();g.moveTo(-265,42);
    g.bezierCurveTo(-120,-36,90,-38,265,42);
    g.closePath();g.fillStyle=drift;g.fill();
    g.scale(1,.14);halo(g,0,-25,155,"#253363a6");g.restore();
    const bark=g.createLinearGradient(cx-16*size,0,cx+16*size,0);
    ["#452237","#b97044","#63302b"].forEach((c,i)=>bark.addColorStop(i/2,c));
    g.fillStyle=bark;g.fillRect(cx-16*size,topY,32*size,base-topY);
    poly(g,[[cx-15*size,topY],[cx+15*size,topY],[cx+21*size,base],[cx-21*size,base]],bark);
    for(let i=-2;i<=2;i++){
      const x=cx+i*6*size;
      poly(g,[[x,topY],[x+size,topY],[x+i*size,base-3*size]],"#4a211c66");
    }
    g.save();g.translate(cx,base);g.scale(size,size);
    g.beginPath();g.moveTo(-46,4);g.quadraticCurveTo(-22,-14,0,-5);
    g.quadraticCurveTo(21,-11,45,5);g.quadraticCurveTo(0,14,-46,4);
    const bank=g.createLinearGradient(0,-8,0,10);
    bank.addColorStop(0,"#fff");bank.addColorStop(1,"#c7d7f8");
    g.fillStyle=bank;g.fill();g.restore();
    for (let layer = 0; layer < 7; layer++) {
      const y = -102 + layer * 31.5,
        r = 132 - 14.8 * layer,
        h = layer === 6 ? 66 : 88;
      const palette = [
        "#0b414a",
        "#12545a",
        "#0f6667",
        "#177472",
        "#228178",
        "#2d9989",
      ];
      const snow = ["#87aada", "#b8dbef", "#d6f1ff", "#efffff"];
      let facets = [];
      for (let i = 0; i < 32; i++) {
        const a = (i * tau) / 32,
          b = ((i + 1) * tau) / 32;
        const lower = (j) =>
          at(r * (j % 2 ? 0.85 : 1), y + (j % 2 ? 10 : 0), (j * tau) / 32);
        const top = at(0, y + h, 0),
          u = lower(i),
          v = lower(i + 1),
          m = at(r * (i%2?.77:.89), y + (i%2?17:7), a),
          n = at(r * (i%2?.89:.77), y + (i%2?7:17), b);
        let light =
          1.5 +
          Math.cos(a + tree.rotation.y - 0.45) * 1.3 +
          (i % 2) * 1.6 +
          layer * 0.16;
        facets.push({
          d: u[2] + v[2],
          paint() {
            const shade = palette[Math.min(5, Math.max(0,Math.floor(light)))];
            poly(g, [top.slice(0, 2), u.slice(0, 2), v.slice(0, 2)], shade);
            poly(
              g,
              [u.slice(0, 2), m.slice(0, 2), n.slice(0, 2), v.slice(0, 2)],
              snow[Math.min(3, Math.max(0,Math.floor(light * 0.8)))],
            );
          },
        });
      }
      facets.sort((a, b) => b.d - a.d).forEach((f) => f.paint());
      // Dây đèn cong theo tầng tán, chỉ vẽ nửa hướng về máy ảnh.
      for (let i = 0; i <= 56; i++) {
        const a = (Math.PI * i) / 56;
        let height = 16 + 10 * Math.sin(a * 3 + layer),
          [x, y1] = at((1 - height / h) * r, y + height, a);
        if (i % 3 === 0) {
          halo(g, x, y1, 11 * size, "#ffb32e87");
          dot(
            g,
            x,
            y1,
            (2 + Math.sin(i * 10 + t / 340 + layer) * 0.6) * size,
            "#ffed9e",
          );
        } else dot(g, x, y1, 0.85 * size, "#fbc673");
      }
      const count = 8 - layer;
      for (let j = 0; j < count; j++) {
        const a = 0.24 + (j * (Math.PI - 0.48)) / (count - 1);
        let [x, y1] = at(r * 0.72, y + 22 + 5 * Math.cos(j * 3), a);
        let rad = (7 - layer * 0.5) * size;
        const grad = g.createRadialGradient(
          x - rad * 0.3,
          y1 - rad * 0.45,
          0,
          x,
          y1,
          rad,
        );
        const colors = [
          ["#ffadb4", "#eb3155", "#9d133e"],
          ["#fffbd1", "#ffbd27", "#dc6c24"],
          ["#e6ddff", "#a67ef8", "#612e97"],
        ][(j + layer) % 3];
        colors.forEach((c, i) => grad.addColorStop(i / 2, c));
        dot(g, x, y1, rad, grad);
        dot(g, x - rad * 0.3, y1 - rad * 0.36, rad * 0.19, "#fffeee");
      }
    }
    let [sx, sy] = at(0, 151, 0);
    halo(g, sx, sy, size * (58 + 6 * Math.sin(t / 500)), "#ffd877bd");
    const rot=0.14*Math.sin(t/680),scale=1+.065*Math.sin(t/390);
    starFaces.forEach((face,i)=>poly(g,face.map(v=>project(new Vector3(...v).multiplyScalar(scale).applyAxisAngle(new Vector3(0,0,1),rot).add(new Vector3(0,151,0)))),i%2?"#ffae30":"#fff8ae"));
    for(let j=0;j<11;j++){
      const angle=j*2.4+t/2200,r=(32+10*Math.sin(j+t/450))*size;
      dot(g,sx+r*Math.cos(angle),sy+r*Math.sin(angle),size*(1+Math.sin(j+t/260)),"#fffad1");
    }
    for (const gift of gifts) {
      const faces = [];
      for (const obj of gift.children) {
        const pos = box.attributes.position;
        for (let i = 0; i < 24; i += 4) {
          const pts = [0, 2, 3, 1].map((j) =>
            project(
              new Vector3()
                .fromBufferAttribute(pos, i + j)
                .applyMatrix4(obj.matrixWorld),
            ),
          );
          if (
            (pts[1][0] - pts[0][0]) * (pts[2][1] - pts[0][1]) -
              (pts[1][1] - pts[0][1]) * (pts[2][0] - pts[0][0]) >
            0
          )
            continue;
          faces.push({
            pts: pts.map((v) => v.slice(0, 2)),
            depth: pts.reduce((a, b) => a + b[2], 0),
            color: obj.userData.color,
            light: i === 8 ? "#ffffff44" : i === 16 ? "#00000000" : "#21164444",
          });
        }
      }
      faces
        .sort((a, b) => b.depth - a.depth)
        .forEach((f) => {
          poly(g, f.pts, f.color);
          poly(g, f.pts, f.light);
        });
      const [x, y] = project(
        new Vector3(0, gift.children[0].scale.x * 0.5, 0).applyMatrix4(
          gift.matrixWorld,
        ),
      );
      for (let j of [-1, 1]) {
        g.beginPath();
        g.ellipse(
          x + 6 * size * j,
          y - 4 * size,
          8 * size,
          4 * size,
          -j * 0.5,
          0,
          tau,
        );
        g.strokeStyle = "#ffe287";
        g.lineWidth = 3 * size;
        g.stroke();
      }
    }
  }
  resize();
  return {
    draw,
    dispose() {
      clearInterval(clock);obs.disconnect();
      host.parentNode?.removeEventListener("pointermove", pointer);
      box.dispose();
      gifts.forEach((g) => g.children.forEach((m) => m.material.dispose()));
    },
  };
}

