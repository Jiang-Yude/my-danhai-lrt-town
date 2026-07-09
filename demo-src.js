// ===== 淡海輕軌 導覽小鎮 Demo（白天版 + 走讀照片地圖）=====
// 真實站點 + 站名標籤 + 自由視角 + 換線行駛 + 站點記憶卡（示意照片）

const canvas = document.getElementById('scene');
const renderer = new WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFSoftShadowMap;

const scene = new Scene();
scene.background = new Color(0xd8e9f2);
scene.fog = new Fog(0xd8e9f2, 90, 420);

const camera = new PerspectiveCamera(45, 1, 0.1, 800);

// ---- 真實站點（以紅樹林為原點，公尺 /45）----
const STATIONS = [
  { ref: 'V01', name: '紅樹林',     x: 0.0,   z: 0.0 },
  { ref: 'V02', name: '竿蓁林',     x: -6.0,  z: -16.7 },
  { ref: 'V03', name: '淡金鄧公',   x: 4.3,   z: -34.3 },
  { ref: 'V04', name: '淡江大學',   x: -6.6,  z: -53.5 },
  { ref: 'V05', name: '淡金北新',   x: -14.9, z: -63.6 },
  { ref: 'V06', name: '新市一路',   x: -24.0, z: -70.3 },
  { ref: 'V07', name: '淡水行政中心', x: -32.3, z: -82.9 },
  { ref: 'V08', name: '濱海義山',   x: -48.3, z: -84.8 },
  { ref: 'V09', name: '濱海沙崙',   x: -61.2, z: -86.6 },
  { ref: 'V10', name: '淡海新市鎮', x: -59.2, z: -99.5 },
  { ref: 'V11', name: '崁頂',       x: -54.4, z: -112.6 },
  { ref: 'V28', name: '台北海洋大學', x: -73.0, z: -88.3 },
  { ref: 'V27', name: '沙崙',       x: -93.4, z: -79.2 },
  { ref: 'V26', name: '淡水漁人碼頭', x: -90.2, z: -65.7 },
];
const byRef = {};
STATIONS.forEach(s => byRef[s.ref] = s);
const LINES = {
  green: { color: 0x2eab5f, refs: ['V01','V02','V03','V04','V05','V06','V07','V08','V09','V10','V11'] },
  blue:  { color: 0x3a9bd6, refs: ['V09','V28','V27','V26'] },
};
const CENTER = new Vector3(-42, 0, -58);

// ---- 光：白天 ----
const hemi = new HemisphereLight(0xffffff, 0x9aa08e, 1.15);
scene.add(hemi);
const sun = new DirectionalLight(0xfff6e3, 1.5);
sun.position.set(50, 120, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -150; sun.shadow.camera.right = 150;
sun.shadow.camera.top = 150; sun.shadow.camera.bottom = -150;
sun.shadow.camera.far = 500;
sun.shadow.bias = -0.0006;
scene.add(sun);

// ---- 程式生成像素貼圖 ----
function pixelTex(size, fn, repX = 1, repY = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const ctx = c.getContext('2d');
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const v = fn(x, y);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, 1, 1);
  }
  const t = new CanvasTexture(c);
  t.magFilter = NearestFilter; t.minFilter = NearestFilter;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(repX, repY);
  return t;
}
const speckleTex = pixelTex(16, () => 225 + ((Math.random() - 0.5) * 36) | 0);
const groundTex  = pixelTex(64, () => 232 + ((Math.random() - 0.5) * 18) | 0, 50, 50);
const waterTex   = pixelTex(32, (x, y) =>
  232 + (Math.sin(y * 1.4 + x * 0.25) * 7) + ((Math.random() - 0.5) * 10) | 0, 24, 24);

// ---- 材質工具 ----
const matCache = {};
function mat(hex) {
  if (!matCache[hex]) matCache[hex] = new MeshLambertMaterial({ color: hex, map: speckleTex });
  return matCache[hex];
}
const boxGeo = new BoxGeometry(1, 1, 1);
function block(x, y, z, sx, sy, sz, hex) {
  const m = new Mesh(boxGeo, mat(hex));
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  scene.add(m);
  return m;
}

// ---- 地面 ----
const groundM = new MeshLambertMaterial({ color: 0xcfc8ae, map: groundTex });
const ground = new Mesh(new PlaneGeometry(900, 900), groundM);
ground.rotation.x = -Math.PI / 2;
ground.position.set(-42, 0, -58);
ground.receiveShadow = true;
scene.add(ground);

// ---- 海與淡水河（西南側）----
const A = { x: 6, z: 4 }, B = { x: -96, z: -62 };
function onLand(x, z) {
  const dx = B.x - A.x, dz = B.z - A.z;
  return dx * (z - A.z) - dz * (x - A.x) > 0;
}
{
  const seaDir = { x: -0.543, z: 0.839 };
  const F = 320;
  const shape = new Shape();
  shape.moveTo(A.x + 30 * 0.839, -(A.z + 30 * 0.543));
  shape.lineTo(B.x - 30 * 0.839, -(B.z - 30 * 0.543));
  shape.lineTo(B.x - 30 * 0.839 + seaDir.x * F, -(B.z - 30 * 0.543 + seaDir.z * F));
  shape.lineTo(A.x + 30 * 0.839 + seaDir.x * F, -(A.z + 30 * 0.543 + seaDir.z * F));
  const sea = new Mesh(new ShapeGeometry(shape),
    new MeshLambertMaterial({ color: 0x7fa8c4, emissive: 0x10151a, side: DoubleSide, map: waterTex }));
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = 0.06;
  sea.receiveShadow = true;
  scene.add(sea);
}

// ---- 路線幾何工具 ----
function distToSegment(px, pz, x1, z1, x2, z2) {
  const dx = x2 - x1, dz = z2 - z1;
  const L2 = dx * dx + dz * dz;
  let t = L2 ? ((px - x1) * dx + (pz - z1) * dz) / L2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), pz - (z1 + t * dz));
}
const allSegs = [];
Object.values(LINES).forEach(L => {
  for (let i = 0; i < L.refs.length - 1; i++) {
    const a = byRef[L.refs[i]], b = byRef[L.refs[i + 1]];
    allSegs.push([a.x, a.z, b.x, b.z]);
  }
});
function nearLine(x, z, d) {
  return allSegs.some(s => distToSegment(x, z, ...s) < d);
}

// ---- 小鎮 ----
const WALL = [0xe6d6b8, 0xd8c6a4, 0xd9b68e, 0xc98d6b, 0xbfb49a, 0xe3cfa6];
const ROOF = [0x5f5b56, 0x746550, 0x6d7a5e, 0x96594a, 0x66626e];
function rnd(seed) { let s = seed; return () => (s = (s * 16807 + 19) % 2147483647) / 2147483647; }
const winM = new MeshBasicMaterial({ color: 0xaebfca });

function house(x, z, r) {
  const w = 1.6 + r() * 1.4, d = 1.6 + r() * 1.4, h = 1.0 + r() * 2.2;
  const wall = WALL[(r() * WALL.length) | 0], roof = ROOF[(r() * ROOF.length) | 0];
  block(x, h / 2, z, w, h, d, wall);
  block(x, h + 0.2, z, w * 0.95, 0.4, d * 0.95, roof);
  if (r() > 0.5) block(x, h + 0.55, z, w * 0.6, 0.35, d * 0.6, roof);
  if (r() > 0.55) {
    const win = new Mesh(new PlaneGeometry(0.35, 0.4), winM);
    win.position.set(x + (r() - 0.5) * w * 0.4, h * 0.55, z + d / 2 + 0.02);
    scene.add(win);
  }
}
function tree(x, z, r) {
  const th = 0.5 + r() * 0.5;
  block(x, th / 2, z, 0.24, th, 0.24, 0x7d5f42);
  const greens = [0x84a862, 0x93b46e, 0x6f9c55, 0x9dba72];
  const g = greens[(r() * greens.length) | 0];
  const s = 1.0 + r() * 0.9;
  block(x, th + s / 2 - 0.05, z, s, s, s, g);
}
STATIONS.forEach((st, si) => {
  const r = rnd(si * 977 + 13); r();
  const n = 7 + (r() * 6) | 0;
  for (let i = 0; i < n; i++) {
    const ang = r() * Math.PI * 2, rad = 4 + r() * 11;
    const x = st.x + Math.cos(ang) * rad, z = st.z + Math.sin(ang) * rad;
    if (!onLand(x, z) || nearLine(x, z, 2.6)) continue;
    (r() > 0.3 ? house : tree)(x, z, r);
  }
});
for (let gx = -130; gx <= 40; gx += 6) {
  for (let gz = -150; gz <= 30; gz += 6) {
    const r = rnd(gx * 523 + gz * 89 + 71); r();
    const x = gx + (r() - 0.5) * 4, z = gz + (r() - 0.5) * 4;
    if (!onLand(x, z) || nearLine(x, z, 3)) continue;
    const n = r();
    if (n > 0.62) house(x, z, r);
    else if (n > 0.42) tree(x, z, r);
  }
}
for (let t = 0; t <= 1; t += 0.04) {
  const r = rnd(((t * 1000) | 0) + 31); r();
  const x = A.x + (B.x - A.x) * t + 2.5 + r() * 3;
  const z = A.z + (B.z - A.z) * t - 3.5 - r() * 3;
  if (onLand(x, z) && !nearLine(x, z, 2.5) && r() > 0.3) tree(x, z, r);
}

// ---- 兩條輕軌路線 ----
const routeGroups = {};
function buildLine(key) {
  const { color, refs } = LINES[key];
  const pts = refs.map(rf => [byRef[rf].x, byRef[rf].z]);
  const g = new Group();
  const coreM = new MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
  const glowM = new MeshBasicMaterial({ color, transparent: true, opacity: 0.2, blending: AdditiveBlending, depthWrite: false });
  const bedM = mat(0x8d8577);
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, z1] = pts[i], [x2, z2] = pts[i + 1];
    const dx = x2 - x1, dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const ang = Math.atan2(dx, dz);
    const bed = new Mesh(boxGeo, bedM);
    bed.scale.set(1.2, 0.18, len);
    bed.position.set((x1 + x2) / 2, 0.09, (z1 + z2) / 2);
    bed.rotation.y = ang;
    bed.receiveShadow = true;
    g.add(bed);
    const mk = (w, h, y, m) => {
      const p = new Mesh(boxGeo, m);
      p.scale.set(w, h, len + w * 0.5);
      p.rotation.y = ang;
      p.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
      g.add(p);
    };
    mk(0.4, 0.06, 0.24, coreM);
    mk(1.3, 0.04, 0.22, glowM);
  }
  scene.add(g);
  routeGroups[key] = g;
}
Object.keys(LINES).forEach(buildLine);

function highlightLine(key) {
  Object.entries(routeGroups).forEach(([k, g]) => {
    g.traverse(o => {
      if (o.isMesh && o.material.transparent) {
        const base = o.material.blending === AdditiveBlending ? 0.2 : 0.95;
        o.material.opacity = (k === key) ? base : base * 0.25;
      }
    });
  });
}

// ---- 車站 ----
STATIONS.forEach(st => {
  block(st.x, 0.25, st.z, 3.2, 0.5, 1.6, 0xcfc6b2);
  block(st.x, 0.9, st.z - 0.5, 2.6, 0.8, 0.5, 0xe2695a);
  block(st.x, 1.45, st.z - 0.5, 2.9, 0.18, 0.8, 0x8d5a50);
});

// ---- 走讀記憶（示意照片，正式版由活動照片 GPS 自動落點）----
function makePhoto(stName, idx, hue) {
  const c = document.createElement('canvas'); c.width = 220; c.height = 160;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 160);
  g.addColorStop(0, `hsl(${hue},55%,78%)`); g.addColorStop(1, `hsl(${hue},45%,62%)`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, 220, 160);
  ctx.fillStyle = `hsl(${(hue + 90) % 360},35%,55%)`; ctx.fillRect(0, 110, 220, 50);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = `hsl(${(hue + 40 * i) % 360},40%,${58 + i * 4}%)`;
    ctx.fillRect(18 + i * 40, 86 - (i % 3) * 14, 26, 34 + (i % 3) * 14);
  }
  ctx.fillStyle = 'rgba(255,255,240,0.92)'; ctx.beginPath();
  ctx.arc(184, 32, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(20,25,30,0.55)'; ctx.fillRect(0, 132, 220, 28);
  ctx.fillStyle = '#fff'; ctx.font = '13px sans-serif';
  ctx.fillText(`${stName}｜示意照片 ${idx}`, 10, 151);
  return c;
}
const NARRATIVES = {
  green: '「幾米的兔子在站牌下等車，我們也跟著等了一班不趕時間的列車。」（AI 敘事示意）',
  blue:  '「砲台上的海風，比一百四十年前溫柔多了。」（AI 敘事示意）',
};
const MEMORIES = {};
STATIONS.forEach((st, i) => {
  const r = rnd(i * 311 + 7); r();
  const count = 1 + ((r() * 3) | 0);
  const line = LINES.blue.refs.includes(st.ref) && st.ref !== 'V09' ? 'blue' : 'green';
  const hue = (i * 47 + 20) % 360;
  MEMORIES[st.ref] = {
    event: line === 'green' ? '9/12 綠山線走讀（示意）' : '9/20 藍海線走讀（示意）',
    narrative: NARRATIVES[line],
    photos: Array.from({ length: count }, (_, k) => makePhoto(st.name, k + 1, (hue + k * 60) % 360)),
  };
});
// 站點上方的拍立得漂浮標記
const polaroids = [];
STATIONS.forEach(st => {
  const mem = MEMORIES[st.ref];
  const src = mem.photos[0];
  const c = document.createElement('canvas'); c.width = 128; c.height = 110;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 128, 110);
  ctx.drawImage(src, 8, 8, 112, 78);
  const tex = new CanvasTexture(c);
  const sp = new Sprite(new SpriteMaterial({ map: tex, depthWrite: false }));
  sp.scale.set(2.6, 2.2, 1);
  sp.position.set(st.x, 4.2, st.z);
  scene.add(sp);
  polaroids.push(sp);
});

// ---- 站名標籤（HTML 投影，可點開記憶卡）----
const labelBox = document.getElementById('labels');
const labelEls = STATIONS.map(st => {
  const el = document.createElement('div');
  el.className = 'st-label';
  el.innerHTML = `${st.name}<small>${st.ref}</small><em>📷${MEMORIES[st.ref].photos.length}</em>`;
  el.addEventListener('click', () => openCard(st));
  labelBox.appendChild(el);
  return { el, pos: new Vector3(st.x, 2.6, st.z) };
});
const _v = new Vector3();
const _fwd = new Vector3();
function updateLabels() {
  camera.getWorldDirection(_fwd);
  labelEls.forEach(({ el, pos }) => {
    _v.copy(pos).sub(camera.position);
    if (_v.dot(_fwd) < 0) { el.style.display = 'none'; return; }
    _v.copy(pos).project(camera);
    if (_v.z > 1 || _v.z < -1) { el.style.display = 'none'; return; }
    el.style.display = 'block';
    el.style.left = ((_v.x * 0.5 + 0.5) * innerWidth) + 'px';
    el.style.top = ((-_v.y * 0.5 + 0.5) * innerHeight) + 'px';
  });
}

// ---- 記憶卡 UI ----
const card = document.getElementById('memCard');
function openCard(st) {
  const mem = MEMORIES[st.ref];
  card.querySelector('.mc-title').textContent = `${st.name} ${st.ref}`;
  card.querySelector('.mc-event').textContent = mem.event;
  card.querySelector('.mc-narrative').textContent = mem.narrative;
  const grid = card.querySelector('.mc-grid');
  grid.innerHTML = '';
  mem.photos.forEach(c => {
    const img = new Image();
    img.src = c.toDataURL('image/jpeg', 0.8);
    grid.appendChild(img);
  });
  card.classList.add('open');
}
card.querySelector('.mc-close').addEventListener('click', () => card.classList.remove('open'));

// ---- 列車 ----
const BODY = 0xf2f0ea, STRIPE = 0x2f8f85, GLASS = 0x27333d, ROOF_C = 0x9aa0a4, UNDER = 0x3a3f45;
function buildCar(isHead) {
  const car = new Group();
  const add = (x, y, z, sx, sy, sz, hex) => {
    const m = new Mesh(boxGeo, mat(hex));
    m.scale.set(sx, sy, sz); m.position.set(x, y, z);
    m.castShadow = true; car.add(m);
    return m;
  };
  add(0, 0.28, 0, 0.78, 0.16, 2.3, UNDER);
  add(0, 0.78, 0, 0.86, 0.85, 2.3, BODY);
  add(0, 0.52, 0, 0.88, 0.22, 2.32, STRIPE);
  add(0, 1.26, 0, 0.8, 0.12, 2.1, ROOF_C);
  add(0, 1.42, 0.4, 0.3, 0.18, 0.5, ROOF_C);
  const winSideM = new MeshBasicMaterial({ color: 0x3d4a56 });
  [-0.6, 0, 0.6].forEach(oz => {
    const wl = new Mesh(new PlaneGeometry(0.5, 0.4), winSideM);
    wl.position.set(0.44, 0.92, oz); wl.rotation.y = Math.PI / 2; car.add(wl);
    const wr = wl.clone(); wr.position.x = -0.44; wr.rotation.y = -Math.PI / 2; car.add(wr);
  });
  if (isHead) {
    add(0, 0.72, 1.25, 0.8, 0.72, 0.18, BODY);
    const shield = new Mesh(new PlaneGeometry(0.62, 0.5), new MeshBasicMaterial({ color: GLASS }));
    shield.position.set(0, 1.0, 1.36); car.add(shield);
    const lamp = new Mesh(new PlaneGeometry(0.14, 0.1), new MeshBasicMaterial({ color: 0xffe9b0 }));
    lamp.position.set(0.24, 0.55, 1.35); car.add(lamp);
    const lamp2 = lamp.clone(); lamp2.position.x = -0.24; car.add(lamp2);
  }
  scene.add(car);
  return car;
}
const carHead = buildCar(true);
const carTail = buildCar(false);

// ---- 選線與路徑 ----
let walkPts = [], segLen = [], totalLen = 1;
function setLine(key) {
  const pts = LINES[key].refs.map(rf => byRef[rf]);
  walkPts = pts.map(p => new Vector3(p.x, 0, p.z));
  segLen = []; totalLen = 0;
  for (let i = 0; i < walkPts.length - 1; i++) {
    const l = walkPts[i].distanceTo(walkPts[i + 1]);
    segLen.push(l); totalLen += l;
  }
  highlightLine(key);
}
function pointAt(dist) {
  let d = ((dist % totalLen) + totalLen) % totalLen;
  for (let i = 0; i < segLen.length; i++) {
    if (d <= segLen[i]) {
      const t = d / segLen[i];
      return {
        pos: new Vector3().lerpVectors(walkPts[i], walkPts[i + 1], t),
        dir: new Vector3().subVectors(walkPts[i + 1], walkPts[i]).normalize(),
      };
    }
    d -= segLen[i];
  }
  return { pos: walkPts[0].clone(), dir: new Vector3(0, 0, 1) };
}
setLine('green');

// ---- 相機 ----
let theta = 2.4, phi = 0.9, radius = 55;
let aerial = false;
let dragging = false, lastX = 0, lastY = 0;
canvas.addEventListener('mousedown', e => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
addEventListener('mouseup', () => dragging = false);
addEventListener('mousemove', e => {
  if (!dragging) return;
  theta -= (e.clientX - lastX) * 0.005;
  phi = Math.max(0.15, Math.min(1.35, phi - (e.clientY - lastY) * 0.004));
  lastX = e.clientX; lastY = e.clientY;
});
addEventListener('wheel', e => {
  radius = Math.max(18, Math.min(260, radius + e.deltaY * 0.08));
}, { passive: true });

const viewBtn = document.getElementById('viewToggle');
viewBtn.addEventListener('click', () => {
  aerial = !aerial;
  viewBtn.classList.toggle('active', aerial);
  viewBtn.textContent = aerial ? '⬓ 跟隨列車' : '⬒ 俯瞰全圖';
});

document.querySelectorAll('.route-pill').forEach(el => {
  el.addEventListener('click', () => {
    document.querySelectorAll('.route-pill').forEach(p => p.classList.remove('active'));
    el.classList.add('active');
    setLine(el.dataset.route);
  });
});
const dots = document.querySelectorAll('.dot');

function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ---- 主迴圈 ----
const clock = new Clock();
let walked = 0;
const camPos = new Vector3(40, 40, 40);
const camTarget = new Vector3(0, 0, 0);
const CAR_GAP = 2.6;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  walked += dt * 5.5;
  const head = pointAt(walked);
  const tail = pointAt(walked - CAR_GAP);
  carHead.position.copy(head.pos); carHead.position.y = 0.18;
  carHead.rotation.y = Math.atan2(head.dir.x, head.dir.z);
  carTail.position.copy(tail.pos); carTail.position.y = 0.18;
  carTail.rotation.y = Math.atan2(tail.dir.x, tail.dir.z);

  polaroids.forEach((sp, i) => { sp.position.y = 4.2 + Math.sin(t * 1.6 + i) * 0.18; });

  const frac = (walked % totalLen) / totalLen;
  dots.forEach((d, i) => d.classList.toggle('on', i / (dots.length - 1) <= frac));

  const wantTarget = aerial ? CENTER : head.pos;
  const wantR = aerial ? Math.max(radius, 190) : radius;
  const wantPhi = aerial ? 0.18 : phi;
  camTarget.lerp(wantTarget, 0.03);
  const px = camTarget.x + wantR * Math.sin(wantPhi) * Math.sin(theta);
  const py = camTarget.y + wantR * Math.cos(wantPhi);
  const pz = camTarget.z + wantR * Math.sin(wantPhi) * Math.cos(theta);
  camPos.lerp(new Vector3(px, py, pz), 0.05);
  camera.position.copy(camPos);
  camera.lookAt(camTarget);

  renderer.render(scene, camera);
  updateLabels();
}
animate();
