import * as THREE from 'three';
import { buildThemedIsland } from './islands/index.js';

function escHtml(s = "") {
    return String(s).replace(/[&<>"'\\]/g, (c) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
    }[c]));
}

function toast(text) {
    const d = document.createElement('div');
    d.textContent = text;
    d.style.cssText =
        'position:fixed;left:12px;bottom:12px;z-index:30;background:#c0392b;color:#fff;' +
        'padding:8px 14px;border-radius:8px;font:14px Segoe UI,sans-serif;';
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 8000);
}
const wrapPI = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const easeOutBack = (x) => {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

// ---------- Scene ----------
const scene = new THREE.Scene();
let islands = [];
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 150, 600);

const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 1500);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.domElement.style.touchAction = 'none';
document.body.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight(0xffffff, 0x6fa8dc, 0.95));
scene.add(new THREE.AmbientLight(0xffffff, 0.35));
const sun = new THREE.DirectionalLight(0xfff2d6, 0.9);
sun.position.set(-80, 160, -60);
scene.add(sun);

// ---------- Water & Ocean Waves System ----------
function getWaveHeight(x, z, t) {
    // Primary rolling ocean swell
    const w1 = Math.sin(x * 0.045 + z * 0.035 + t * 1.5) * 0.58;
    // Diagonal cross-swell creating natural wave peaks
    const w2 = Math.cos(x * 0.038 - z * 0.046 + t * 1.25) * 0.44;
    // High-frequency ocean chop
    const w3 = Math.sin(x * 0.11 - t * 2.1) * Math.cos(z * 0.11 + t * 1.7) * 0.22;
    // Crisp surface ripples
    const w4 = Math.sin((x + z) * 0.18 + t * 2.8) * 0.08;
    return w1 + w2 + w3 + w4;
}

const wGeo = new THREE.PlaneGeometry(1400, 1400, 110, 110);
wGeo.rotateX(-Math.PI / 2);
const wPos = wGeo.attributes.position;

// Vertex color buffer for dynamic wave crest whitecaps & deep ocean shading
const wColors = new Float32Array(wPos.count * 3);
wGeo.setAttribute('color', new THREE.BufferAttribute(wColors, 3));

const water = new THREE.Mesh(
    wGeo,
    new THREE.MeshPhongMaterial({
        vertexColors: true,
        flatShading: true,
        shininess: 95,
        specular: 0x90e0ef,
        transparent: true,
        opacity: 0.86,
    })
);
scene.add(water);

// Island & harbor shoreline surf rings (waves washing onto sand)
const shoreSurfs = [];
const shoreRingGeo = new THREE.RingGeometry(0.88, 1.12, 36);
shoreRingGeo.rotateX(-Math.PI / 2);

function addShoreSurf(cx, cz, baseRadius) {
    for (let layer = 0; layer < 2; layer++) {
        const ringMat = new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.45,
            side: THREE.DoubleSide,
            depthWrite: false,
        });
        const mesh = new THREE.Mesh(shoreRingGeo, ringMat);
        mesh.position.set(cx, 0.08 + layer * 0.02, cz);
        mesh.scale.setScalar(baseRadius);
        scene.add(mesh);
        shoreSurfs.push({
            mesh,
            baseRadius,
            cx, cz,
            phase: layer * Math.PI,
        });
    }
}

// (Ship white water wake trails removed)

// ---------- Ocean Marine Life (Fish Schools, Dolphins, Manta Rays, Whale) ----------
const seaCreaturesGroup = new THREE.Group();
scene.add(seaCreaturesGroup);

// --- 1. Tropical Fish Schools ---
const fishPalette = [
    0xff6b35, // Clownfish Orange
    0x00b4d8, // Blue Tang
    0xffd166, // Golden Yellow Tang
    0x06d6a0, // Emerald Green
    0xf72585, // Neon Magenta
];

function createFishModel(color) {
    const g = new THREE.Group();
    // Torpedo Body
    const bodyGeo = new THREE.ConeGeometry(0.16, 0.6, 7);
    bodyGeo.rotateX(Math.PI / 2);
    const body = new THREE.Mesh(bodyGeo, new THREE.MeshPhongMaterial({ color, shininess: 85 }));
    g.add(body);

    // Belly stripe
    const stripe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 0.12, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
    );
    stripe.rotation.x = Math.PI / 2;
    stripe.position.set(0, 0, 0.05);
    g.add(stripe);

    // Tail fin pivot
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0, -0.3);
    const finGeo = new THREE.BufferGeometry();
    const verts = new Float32Array([
        0, 0, 0,
        0, 0.18, -0.25,
        0, -0.18, -0.25,
    ]);
    finGeo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    finGeo.computeVertexNormals();
    const fin = new THREE.Mesh(finGeo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    tailPivot.add(fin);
    g.add(tailPivot);

    return { group: g, tailPivot };
}

const fishSchools = [
    { cx: 8, cz: -14, radius: 14, count: 14, speed: 1.1, baseDepth: 0.65 },  // Harbor Reef
    { cx: 35, cz: 35, radius: 22, count: 16, speed: 1.25, baseDepth: 0.8 },  // Between Harbor & Projects
    { cx: -42, cz: 32, radius: 24, count: 15, speed: 1.2, baseDepth: 0.75 }, // Tech Stack channel
    { cx: 45, cz: -40, radius: 26, count: 14, speed: 1.15, baseDepth: 0.9 }, // Socials bay
];

const allFishes = [];
fishSchools.forEach((school, sIdx) => {
    for (let i = 0; i < school.count; i++) {
        const color = fishPalette[(sIdx + i) % fishPalette.length];
        const fish = createFishModel(color);
        const fScale = 0.75 + Math.random() * 0.45;
        fish.group.scale.setScalar(fScale);
        seaCreaturesGroup.add(fish.group);

        allFishes.push({
            mesh: fish.group,
            tailPivot: fish.tailPivot,
            school,
            angle: (i / school.count) * Math.PI * 2 + Math.random() * 0.4,
            distOffset: (Math.random() - 0.5) * 6,
            depthOffset: (Math.random() - 0.5) * 0.5,
            swimPhase: Math.random() * Math.PI * 2,
            tailSpeed: 10 + Math.random() * 5,
        });
    }
});

// (Dolphin models removed)

// --- 3. Giant Manta Rays ---
function createMantaModel() {
    const g = new THREE.Group();
    const dorsalMat = new THREE.MeshPhongMaterial({ color: 0x1d2d44, shininess: 75 });
    const bellyMat = new THREE.MeshPhongMaterial({ color: 0xf0f8ff, shininess: 50 });

    // Diamond torso
    const torsoGeo = new THREE.ConeGeometry(0.85, 1.8, 4);
    torsoGeo.rotateX(Math.PI / 2);
    torsoGeo.rotateY(Math.PI / 4);
    torsoGeo.scale(1.4, 0.22, 1.0);
    const torso = new THREE.Mesh(torsoGeo, dorsalMat);
    g.add(torso);

    // Belly
    const belly = new THREE.Mesh(torsoGeo, bellyMat);
    belly.scale.set(1.35, 0.18, 0.95);
    belly.position.y = -0.04;
    g.add(belly);

    // Flexible Wingtips
    const wingL = new THREE.Group();
    const wingR = new THREE.Group();
    wingL.position.set(-1.15, 0, 0);
    wingR.position.set(1.15, 0, 0);

    const tipGeo = new THREE.ConeGeometry(0.5, 1.25, 3);
    tipGeo.rotateZ(Math.PI / 2);
    const tL = new THREE.Mesh(tipGeo, dorsalMat);
    tL.position.set(-0.55, 0, 0);
    wingL.add(tL);

    const tR = new THREE.Mesh(tipGeo, dorsalMat);
    tR.position.set(0.55, 0, 0);
    tR.rotation.z = Math.PI;
    wingR.add(tR);

    g.add(wingL);
    g.add(wingR);

    // Long whip tail
    const tailGeo = new THREE.CylinderGeometry(0.04, 0.01, 2.6, 6);
    tailGeo.rotateX(Math.PI / 2);
    const tail = new THREE.Mesh(tailGeo, dorsalMat);
    tail.position.set(0, 0, -2.1);
    g.add(tail);

    // Cephalic horn flippers in front
    [-0.32, 0.32].forEach((x) => {
        const hornGeo = new THREE.ConeGeometry(0.12, 0.45, 6);
        hornGeo.rotateX(-Math.PI / 2.2);
        const horn = new THREE.Mesh(hornGeo, dorsalMat);
        horn.position.set(x, 0.04, 0.95);
        g.add(horn);
    });

    return { group: g, wingL, wingR };
}

const mantaRays = [];
const mantaPaths = [
    { cx: 28, cz: -35, rX: 32, rZ: 24, speed: 0.35, depth: 1.2 },
    { cx: -35, cz: -28, rX: 28, rZ: 32, speed: 0.42, depth: 1.5 },
];

mantaPaths.forEach((path, i) => {
    const mModel = createMantaModel();
    mModel.group.scale.setScalar(1.2);
    seaCreaturesGroup.add(mModel.group);

    mantaRays.push({
        mesh: mModel.group,
        wingL: mModel.wingL,
        wingR: mModel.wingR,
        path,
        phase: i * Math.PI,
    });
});

// --- 4. Giant Friendly Whale (Laboon!) ---
function createWhaleModel() {
    const g = new THREE.Group();
    const whaleMat = new THREE.MeshPhongMaterial({ color: 0x1b263b, shininess: 70 });
    const bellyMat = new THREE.MeshPhongMaterial({ color: 0xe0e1dd, shininess: 45 });

    // Colossal body
    const bodyGeo = new THREE.SphereGeometry(2.3, 14, 10);
    bodyGeo.scale(1.15, 0.88, 2.3);
    const body = new THREE.Mesh(bodyGeo, whaleMat);
    g.add(body);

    // Corrugated pale underbelly
    const bellyGeo = new THREE.SphereGeometry(2.0, 12, 8);
    bellyGeo.scale(1.0, 0.45, 2.0);
    const belly = new THREE.Mesh(bellyGeo, bellyMat);
    belly.position.set(0, -0.65, 0.1);
    g.add(belly);

    // Kind cartoon whale eyes
    [-1.85, 1.85].forEach((side) => {
        const eye = new THREE.Mesh(
            new THREE.SphereGeometry(0.18, 8, 8),
            new THREE.MeshBasicMaterial({ color: 0x111111 })
        );
        eye.position.set(side * 1.05, 0.25, 2.3);
        g.add(eye);
    });

    // Pectoral fins
    [-1, 1].forEach((side) => {
        const finGeo = new THREE.BoxGeometry(1.6, 0.15, 0.7);
        const fin = new THREE.Mesh(finGeo, whaleMat);
        fin.position.set(side * 2.2, -0.4, 0.5);
        fin.rotation.z = side * 0.32;
        fin.rotation.y = side * 0.2;
        g.add(fin);
    });

    // Fluke & tail pivot
    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0, -4.6);
    const flukeGeo = new THREE.BoxGeometry(4.0, 0.18, 1.3);
    const fluke = new THREE.Mesh(flukeGeo, whaleMat);
    fluke.position.set(0, 0, -0.6);
    tailPivot.add(fluke);
    g.add(tailPivot);

    return { group: g, tailPivot };
}

const whaleModel = createWhaleModel();
seaCreaturesGroup.add(whaleModel.group);
const whaleData = {
    mesh: whaleModel.group,
    tailPivot: whaleModel.tailPivot,
    cx: 0, cz: 25,
    radius: 75,
    speed: 0.18,
    angle: 0,
    blowTimer: 8.0,
};

function updateSeaCreatures(dt, t) {
    // 1. Update Fish Schools
    for (const f of allFishes) {
        f.angle += (f.school.speed / f.school.radius) * dt;
        const curR = f.school.radius + f.distOffset + Math.sin(t * 1.5 + f.swimPhase) * 1.2;
        const curX = f.school.cx + Math.cos(f.angle) * curR;
        const curZ = f.school.cz + Math.sin(f.angle) * curR;
        const waveH = getWaveHeight(curX, curZ, t);

        const targetY = waveH - f.school.baseDepth - f.depthOffset + Math.sin(t * 2 + f.swimPhase) * 0.15;
        f.mesh.position.set(curX, targetY, curZ);

        // Face movement tangent
        const faceAngle = f.angle + Math.PI / 2;
        f.mesh.rotation.y = -faceAngle + Math.PI / 2;
        f.mesh.rotation.x = Math.sin(t * 2.5 + f.swimPhase) * 0.12;
        f.mesh.rotation.z = Math.cos(t * 2.5 + f.swimPhase) * 0.1;

        // Tail wiggle
        f.tailPivot.rotation.y = Math.sin(t * f.tailSpeed + f.swimPhase) * 0.48;
    }



    // 3. Update Manta Rays (graceful wing flapping glides)
    for (const m of mantaRays) {
        m.phase += m.path.speed * dt;
        const mx = m.path.cx + Math.sin(m.phase) * m.path.rX;
        const mz = m.path.cz + Math.sin(m.phase * 2) * (m.path.rZ * 0.5);
        const waveH = getWaveHeight(mx, mz, t);
        const my = waveH - m.path.depth + Math.sin(m.phase * 1.5) * 0.3;

        const dx = mx - m.mesh.position.x;
        const dz = mz - m.mesh.position.z;
        m.mesh.position.set(mx, my, mz);

        if (Math.hypot(dx, dz) > 0.01) {
            m.mesh.rotation.y = Math.atan2(dx, dz);
        }

        // Wing flapping undulation
        const flap = Math.sin(t * 2.8 + m.phase) * 0.38;
        m.wingL.rotation.z = flap;
        m.wingR.rotation.z = -flap;
        m.mesh.rotation.z = -flap * 0.25;
    }

    // 4. Update Giant Whale (Laboon)
    whaleData.angle += (whaleData.speed / whaleData.radius) * dt;
    const wx = whaleData.cx + Math.cos(whaleData.angle) * whaleData.radius;
    const wz = whaleData.cz + Math.sin(whaleData.angle) * (whaleData.radius * 0.85);
    const wWaveH = getWaveHeight(wx, wz, t);

    whaleData.blowTimer -= dt;
    const isBreaching = whaleData.blowTimer < 3.2;

    let wy;
    if (isBreaching) {
        // Breaches surface majestically
        wy = wWaveH - 0.2 + Math.sin((3.2 - whaleData.blowTimer) / 3.2 * Math.PI) * 1.2;
        whaleData.mesh.rotation.x = (whaleData.blowTimer > 1.6 ? -0.18 : 0.18);

        // Blowhole water vapor spout!
        if (whaleData.blowTimer > 1.5 && Math.random() < 0.6) {
            const blowPos = whaleData.mesh.localToWorld(new THREE.Vector3(0, 1.4, 1.2));
            spawnParticles(blowPos.x, blowPos.y, blowPos.z, 4, true);
        }
    } else {
        // Cruising submerged
        wy = wWaveH - 2.8 + Math.sin(t * 0.8) * 0.5;
        whaleData.mesh.rotation.x = Math.sin(t * 1.2) * 0.08;
    }

    if (whaleData.blowTimer <= 0) {
        whaleData.blowTimer = 22.0 + Math.random() * 8.0;
        spawnParticles(wx, wWaveH, wz, 12, true);
    }

    whaleData.mesh.position.set(wx, wy, wz);
    const whaleHeading = -whaleData.angle + Math.PI / 2;
    whaleData.mesh.rotation.y = whaleHeading + Math.PI / 2;
    whaleData.tailPivot.rotation.x = Math.sin(t * 3.2) * 0.35;
}

// ---------- Ship (pirate galleon) ----------
const SHIP_SCALE = 0.5; // make the ship bigger or smaller here

const boat = new THREE.Group();          // moves, turns and bobs
boat.rotation.order = 'YXZ';
scene.add(boat);

const ship = new THREE.Group();          // the model itself
ship.scale.setScalar(SHIP_SCALE);
boat.add(ship);

const C = {
    wood: 0x7a4a28, deck: 0xdcae72, hullTop: 0xf0c999, hullLow: 0xb06b3a,
    sail: 0xfff1d0, cabin: 0xf1d7a8, roof: 0xd0743f, dark: 0x2b1e18,
};
const mat = (color, extra = {}) =>
    new THREE.MeshPhongMaterial({ color, flatShading: true, ...extra });

const HULL_L = 11, HULL_W = 2.1;
const hullHalfWidth = (t) =>
    HULL_W * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(t, 0.8))), 0.5);
const hullTop = (t) => 1.3 + 1.2 * Math.pow(1 - t, 3) + 1.0 * Math.pow(t, 4);
const hullKeel = (t) => -0.6 + 1.6 * Math.pow(t, 3.5) + 0.7 * Math.pow(1 - t, 3);
const zAt = (t) => -HULL_L / 2 + t * HULL_L;
const deckYAt = (z) => hullTop((z + HULL_L / 2) / HULL_L);

// --- hull (lofted from cross-sections, bow points to +Z) ---
const N = 36, M = 16;
(function buildHull() {
    const P = (i, j) => {
        const t = i / N, th = (Math.PI * j) / M;
        const w = hullHalfWidth(t), top = hullTop(t), depth = top - hullKeel(t);
        return [w * Math.cos(th), top - depth * Math.sin(th), zAt(t)];
    };
    const pos = [], col = [];
    const tri = (a, b, c, color) => {
        pos.push(...a, ...b, ...c);
        for (let k = 0; k < 3; k++) col.push(color.r, color.g, color.b);
    };
    const tan = new THREE.Color(C.hullTop);
    const low = new THREE.Color(C.hullLow);
    const deck = new THREE.Color(C.deck);

    for (let i = 0; i < N; i++) {
        for (let j = 0; j < M; j++) {
            const a = P(i, j), b = P(i, j + 1), c = P(i + 1, j + 1), d = P(i + 1, j);
            const color = j < 3 || j >= M - 3 ? tan : low;
            tri(a, d, b, color);
            tri(d, c, b, color);
        }
        const R0 = P(i, 0), L0 = P(i, M), R1 = P(i + 1, 0), L1 = P(i + 1, M);
        tri(R0, L0, L1, deck);
        tri(R0, L1, R1, deck);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    ship.add(new THREE.Mesh(g, new THREE.MeshPhongMaterial({ vertexColors: true, flatShading: true })));
})();

// --- dark rails along the top edge ---
[-1, 1].forEach((side) => {
    const pts = [];
    for (let i = 0; i <= N; i++) {
        const t = i / N;
        pts.push(new THREE.Vector3(side * hullHalfWidth(t), hullTop(t) + 0.04, zAt(t)));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    ship.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 90, 0.14, 8, false), mat(C.wood)));
});

// --- cannon portholes ---
const Y_AXIS = new THREE.Vector3(0, 1, 0);
[-1, 1].forEach((side) => {
    [0.34, 0.44, 0.54, 0.64].forEach((t) => {
        const th = (Math.PI * 15) / 180;
        const w = hullHalfWidth(t), top = hullTop(t), depth = top - hullKeel(t);
        const pos = new THREE.Vector3(side * w * Math.cos(th), top - depth * Math.sin(th), zAt(t));
        const n = new THREE.Vector3(side * depth * Math.cos(th), -w * Math.sin(th), 0).normalize();
        const q = new THREE.Quaternion().setFromUnitVectors(Y_AXIS, n);

        const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.12, 18), mat(C.wood));
        ring.position.copy(pos).addScaledVector(n, 0.03);
        ring.quaternion.copy(q);
        const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.14, 18), mat(C.dark));
        hole.position.copy(pos).addScaledVector(n, 0.05);
        hole.quaternion.copy(q);
        ship.add(ring, hole);
    });
});

// --- helpers ---
function beam(a, b, r, color) {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, va.distanceTo(vb), 8), mat(color));
    m.position.copy(va).add(vb).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(Y_AXIS, vb.clone().sub(va).normalize());
    ship.add(m);
    return m;
}

function makeSail(w, h, bulge) {
    const g = new THREE.PlaneGeometry(w, h, 12, 10);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i);
        const u = x / w + 0.5, v = y / h + 0.5;
        p.setX(i, x * (0.82 + 0.18 * (1 - v)));
        p.setZ(i, bulge * Math.sin(Math.PI * u) * Math.sin(Math.PI * (0.15 + 0.7 * v)));
    }
    g.computeVertexNormals();
    return new THREE.Mesh(
        g,
        new THREE.MeshPhongMaterial({
            color: C.sail, emissive: 0x4a4030, side: THREE.DoubleSide, shininess: 5,
        })
    );
}

function skullFlagTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 170;
    const g = c.getContext('2d');
    g.fillStyle = '#111';
    g.fillRect(0, 0, 256, 170);
    g.strokeStyle = '#fff';
    g.lineWidth = 12;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(70, 30); g.lineTo(186, 140);
    g.moveTo(186, 30); g.lineTo(70, 140);
    g.stroke();
    g.fillStyle = '#fff';
    g.beginPath(); g.arc(128, 72, 38, 0, Math.PI * 2); g.fill();
    g.fillRect(104, 90, 48, 36);
    g.fillStyle = '#111';
    g.beginPath(); g.arc(112, 72, 10, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(144, 72, 10, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(128, 84); g.lineTo(121, 98); g.lineTo(135, 98); g.closePath(); g.fill();
    g.strokeStyle = '#111';
    g.lineWidth = 3;
    [120, 128, 136].forEach((x) => { g.beginPath(); g.moveTo(x, 112); g.lineTo(x, 126); g.stroke(); });
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// --- masts, yards and sails ---
const rig = [
    { z: 3.2, h: 6.0, yardY: 5.4, sailW: 3.2, sailH: 3.0, bulge: 0.7 },   // fore
    { z: 0.6, h: 10.2, yardY: 7.6, sailW: 5.2, sailH: 4.8, bulge: 1.0 },  // main
    { z: -1.8, h: 7.2, yardY: 6.0, sailW: 3.6, sailH: 3.4, bulge: 0.8 },  // mizzen
];
rig.forEach((r) => {
    const y0 = deckYAt(r.z) - 0.3;
    beam([0, y0, r.z], [0, y0 + r.h, r.z], 0.17, C.wood);
    beam([-r.sailW / 2 - 0.35, y0 + r.yardY, r.z + 0.05], [r.sailW / 2 + 0.35, y0 + r.yardY, r.z + 0.05], 0.1, C.wood);
    beam([-r.sailW / 2 - 0.1, y0 + r.yardY - r.sailH, r.z + 0.05], [r.sailW / 2 + 0.1, y0 + r.yardY - r.sailH, r.z + 0.05], 0.07, C.wood);
    const s = makeSail(r.sailW, r.sailH, r.bulge);
    s.position.set(0, y0 + r.yardY - r.sailH / 2, r.z + 0.1);
    ship.add(s);
});

// --- crow's nest + skull flag on the main mast ---
const mainY0 = deckYAt(0.6) - 0.3;
const nest = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.6, 0.5, 16), mat(C.wood));
nest.position.set(0, mainY0 + 8.2, 0.6);
ship.add(nest);

const flagPivot = new THREE.Group();
flagPivot.position.set(0, mainY0 + 9.6, 0.6);
const flag = new THREE.Mesh(
    new THREE.PlaneGeometry(1.8, 1.2),
    new THREE.MeshBasicMaterial({ map: skullFlagTexture(), side: THREE.DoubleSide })
);
flag.rotation.y = Math.PI / 2;
flag.position.z = -0.9;
flagPivot.add(flag);
ship.add(flagPivot);

// --- rigging lines ---
const mastTop = (z, h) => [0, deckYAt(z) - 0.3 + h, z];
beam(mastTop(3.2, 6.0), [0, 3.85, 9.5], 0.035, C.dark);
beam(mastTop(0.6, 10.2), mastTop(3.2, 6.0), 0.035, C.dark);
beam(mastTop(0.6, 10.2), mastTop(-1.8, 7.2), 0.035, C.dark);
beam(mastTop(-1.8, 7.2), [0, 3.4, -5.2], 0.035, C.dark);

// --- bowsprit ---
beam([0, 1.9, 4.2], [0, 3.9, 9.6], 0.14, C.wood);

// --- stern cabin ---
const cabinZ = -3.4, cabinW = 2.4, cabinL = 2.0, cabinH = 1.5, cabinY = 1.7;
const cabin = new THREE.Mesh(new THREE.BoxGeometry(cabinW, cabinH, cabinL), mat(C.cabin));
cabin.position.set(0, cabinY + cabinH / 2, cabinZ);
ship.add(cabin);

(function roof() {
    const w = cabinW + 0.5, len = cabinL + 0.5, h = 0.9;
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false });
    g.translate(0, 0, -len / 2);
    const m = new THREE.Mesh(g, mat(C.roof));
    m.position.set(0, cabinY + cabinH, cabinZ);
    ship.add(m);
})();

[-1, 1].forEach((side) => {
    [-3.9, -2.9].forEach((z) => {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 0.55), mat(C.dark));
        win.position.set(side * (cabinW / 2 + 0.01), cabinY + 0.85, z);
        ship.add(win);
    });
});
[-0.5, 0.5].forEach((x) => {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.06), mat(C.dark));
    win.position.set(x, cabinY + 0.85, cabinZ - cabinL / 2 - 0.01);
    ship.add(win);
});

// ---------- Harbor: shore, pier, steps, bollards, gangplank ----------
const HARBOR = { x: 0, z: -28, r: 14 };                         // shore (circle)
const PIER = { x0: -1.6, x1: 1.6, z0: -13, z1: 2, top: 1.5 };   // wooden pier
const BERTH = { x: 3.4, z: -5, heading: 0 };                    // where the ship is tied up

const harbor = new THREE.Group();
scene.add(harbor);
const hm = (color) => new THREE.MeshPhongMaterial({ color, flatShading: true });
function hbox(w, h, d, color, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hm(color));
    m.position.set(x, y, z);
    harbor.add(m);
    return m;
}
function hcyl(rt, rb, h, color, x, y, z, seg = 12) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), hm(color));
    m.position.set(x, y, z);
    harbor.add(m);
    return m;
}

function plankTexture() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#c28a52';
    g.fillRect(0, 0, 128, 256);
    g.fillStyle = 'rgba(0,0,0,0.07)';
    g.fillRect(0, 64, 128, 64);
    g.fillRect(0, 192, 128, 64);
    g.fillStyle = '#8a5a30';
    for (let y = 0; y < 256; y += 64) g.fillRect(0, y, 128, 4);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 5);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function signTexture() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 140;
    const g = c.getContext('2d');
    g.fillStyle = '#7a4a28';
    g.fillRect(0, 0, 512, 140);
    g.strokeStyle = '#4a2c14';
    g.lineWidth = 10;
    g.strokeRect(5, 5, 502, 130);
    g.fillStyle = '#ffe9b0';
    g.font = 'bold 42px Segoe UI, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText("MUDASSIR'S HARBOR", 256, 72);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

// shore
hcyl(HARBOR.r, HARBOR.r + 1, 3.2, 0xf4d9a0, HARBOR.x, 0.4, HARBOR.z, 40);
hcyl(11, 11.5, 0.4, 0x58c26a, HARBOR.x, 2.2, HARBOR.z, 40);
[[-6, -33], [5, -35], [-2, -38]].forEach(([x, z]) => {
    hcyl(0.25, 0.35, 5, 0x8b5a2b, x, 4.9, z, 8);
    const leaves = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.8, 8), hm(0x27ae60));
    leaves.position.set(x, 8.0, z);
    harbor.add(leaves);
});
hbox(4, 2.2, 3, 0xf1d7a8, -6, 3.5, -24);                  // little harbor house
const houseRoof = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.6, 4), hm(0xd0743f));
houseRoof.position.set(-6, 5.4, -24);
houseRoof.rotation.y = Math.PI / 4;
harbor.add(houseRoof);

// pier deck + planks
const pierLen = PIER.z1 - PIER.z0, pierW = PIER.x1 - PIER.x0;
hbox(pierW, 0.3, pierLen, 0x8a5a30, 0, PIER.top - 0.15, (PIER.z0 + PIER.z1) / 2);
const planks = new THREE.Mesh(
    new THREE.PlaneGeometry(pierW - 0.2, pierLen),
    new THREE.MeshPhongMaterial({ map: plankTexture() })
);
planks.rotation.x = -Math.PI / 2;
planks.position.set(0, PIER.top + 0.005, (PIER.z0 + PIER.z1) / 2);
harbor.add(planks);

// pilings
[-12, -8, -4, 0, 2].forEach((z) => {
    [-1.55, 1.55].forEach((x) => hcyl(0.17, 0.21, 3.3, 0x5a3a20, x, 0.15, z, 10));
});

// steps up to the shore
[
    { top: 1.67, z: -13.5 },
    { top: 1.84, z: -14.5 },
].forEach((s) => hbox(3.0, 0.9, 1.0, 0xb07a45, 0, s.top - 0.45, s.z));

// bollards (mooring posts) on the ship side of the pier
const bollards = [BERTH.z + 2.6, BERTH.z - 2.6].map((z) => {
    hcyl(0.2, 0.22, 0.5, 0x2b1e18, 1.45, 1.75, z, 10);
    return new THREE.Vector3(1.45, 1.95, z);
});

// ---------- Dynamic Interactive Props (Crates & Barrel) ----------
const dynamicProps = [];

// Lightweight particle system for impact dust & water splashes
const particles = [];
const particleGeo = new THREE.SphereGeometry(0.06, 6, 6);
const splashMat = new THREE.MeshBasicMaterial({ color: 0xe0f7fa });
const dustMat = new THREE.MeshBasicMaterial({ color: 0xc8a46a });

function spawnParticles(x, y, z, count = 6, isSplash = false) {
    for (let i = 0; i < count; i++) {
        const p = new THREE.Mesh(particleGeo, isSplash ? splashMat : dustMat);
        p.position.set(x, y, z);
        scene.add(p);
        const ang = Math.random() * Math.PI * 2;
        const spd = 0.8 + Math.random() * 1.8;
        particles.push({
            mesh: p,
            vx: Math.cos(ang) * spd,
            vy: 1.2 + Math.random() * 2.0,
            vz: Math.sin(ang) * spd,
            life: 0.5,
            maxLife: 0.5,
        });
    }
}

function updateParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
            scene.remove(p.mesh);
            p.mesh.geometry.dispose();
            particles.splice(i, 1);
            continue;
        }
        p.vy -= 9.8 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.scale.setScalar(Math.max(0.01, p.life / p.maxLife));
    }
}

function makeTechBlockMaterials(label, icon, color, category, w, h, d) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    const colHex = '#' + new THREE.Color(color).getHexString();

    // Clean crisp white background (human product design)
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 256);

    // Subtle brand-colored border
    ctx.strokeStyle = colHex;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 246, 246);

    // Subtle inner corner accents
    ctx.fillStyle = colHex;
    ctx.fillRect(10, 10, 14, 14);
    ctx.fillRect(232, 10, 14, 14);
    ctx.fillRect(10, 232, 14, 14);
    ctx.fillRect(232, 232, 14, 14);

    // Inner subtle panel
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(18, 18, 220, 220);

    // Tech icon / emoji
    ctx.font = '50px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(icon || '⚡', 128, 76);

    // Category banner text in dark slate
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 14px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText((category || 'TECH').toUpperCase(), 128, 134);

    // Bold prominent black label
    ctx.fillStyle = '#111827';
    const fs = label.length > 9 ? 24 : 30;
    ctx.font = '800 ' + fs + 'px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(label, 128, 178);

    // Clean brand underline
    ctx.fillStyle = colHex;
    ctx.fillRect(60, 212, 136, 5);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;

    const faceMat = new THREE.MeshPhongMaterial({
        map: tex,
        color: 0xffffff,
        flatShading: true,
        shininess: 40,
    });
    const baseMat = new THREE.MeshPhongMaterial({
        color: 0xf1f5f9,
        flatShading: true,
    });

    return [faceMat, faceMat, faceMat, baseMat, faceMat, faceMat];
}

function createBoxProp({ id, w, h, d, color, x, y, z, mass = 1.0, label, icon, category, studyData }) {
    const geo = new THREE.BoxGeometry(w, h, d);
    let matObj;
    if (label) {
        matObj = makeTechBlockMaterials(label, icon, color, category, w, h, d);
    } else {
        matObj = hm(color);
    }
    const m = new THREE.Mesh(geo, matObj);
    m.position.set(x, y, z);
    scene.add(m);
    const prop = {
        id,
        type: 'box',
        mesh: m,
        w, h, d,
        radius: Math.hypot(w, d) * 0.42,
        mass,
        x, y, z,
        origX: x, origY: y, origZ: z,
        vx: 0, vy: 0, vz: 0,
        rotX: 0, rotY: 0, rotZ: 0,
        vRotX: 0, vRotY: 0, vRotZ: 0,
        grounded: true,
        floating: false,
        restingOn: null,
        label,
        icon,
        category,
        studyData,
    };
    dynamicProps.push(prop);
    return prop;
}

function createCylinderProp({ id, rt, rb, h, color, x, y, z, mass = 1.2 }) {
    const geo = new THREE.CylinderGeometry(rt, rb, h, 14);
    const m = new THREE.Mesh(geo, hm(color));
    m.position.set(x, y, z);
    scene.add(m);
    const prop = {
        id,
        type: 'barrel',
        mesh: m,
        w: rt * 2, h, d: rt * 2,
        radius: rt,
        mass,
        x, y, z,
        origX: x, origY: y, origZ: z,
        vx: 0, vy: 0, vz: 0,
        rotX: 0, rotY: 0, rotZ: 0,
        vRotX: 0, vRotY: 0, vRotZ: 0,
        grounded: true,
        floating: false,
        restingOn: null,
    };
    dynamicProps.push(prop);
    return prop;
}

// Bottom crate of stack
const crateStackBottom = createBoxProp({
    id: 'crate_bottom',
    w: 0.8, h: 0.8, d: 0.8,
    color: 0xa8723c,
    x: -0.9, y: 1.9, z: -11.6,
    mass: 1.2,
});

// Top crate stacked on bottom crate
const crateStackTop = createBoxProp({
    id: 'crate_top',
    w: 0.6, h: 0.6, d: 0.6,
    color: 0xb8823c,
    x: -0.9, y: 2.6, z: -11.6,
    mass: 0.6,
});
crateStackTop.restingOn = crateStackBottom;

// Single crate
const crateSingle = createBoxProp({
    id: 'crate_single',
    w: 0.7, h: 0.7, d: 0.7,
    color: 0xa8723c,
    x: 0.2, y: 1.85, z: -12.2,
    mass: 1.0,
});

// Wooden barrel
const barrelProp = createCylinderProp({
    id: 'barrel',
    rt: 0.4, rb: 0.4, h: 0.9,
    color: 0x7a4a28,
    x: 1.0, y: 1.95, z: -11.8,
    mass: 1.3,
});

function getPropSurface(x, z, time) {
    // 1. Check if prop is on an island plateau or slope
    for (const d of islands) {
        const dist = Math.hypot(x - d.x, z - d.z);
        if (dist < d.radius * 0.94) {
            return { height: islandSurface(dist, d.radius), isWater: false };
        }
    }
    // 2. Check wooden pier
    if (x >= PIER.x0 - 0.05 && x <= PIER.x1 + 0.05 && z >= PIER.z0 && z <= PIER.z1) {
        return { height: PIER.top, isWater: false };
    }
    // 3. Check harbor shore & steps
    if (z < PIER.z0) {
        if (x > -3.5 && x < 3.5) {
            if (z >= PIER.z0 - 1.0) return { height: 1.67, isWater: false };
            if (z >= PIER.z0 - 2.0) return { height: 1.84, isWater: false };
        }
        const hd = Math.hypot(x - HARBOR.x, z - HARBOR.z);
        if (hd < 14.2) {
            const h = hd < 11 ? 2.4 : hd < 11.5 ? 2.4 - ((hd - 11) / 0.5) * 0.4 : 2.0;
            return { height: h, isWater: false };
        }
    }
    // 4. Floating on dynamic ocean waves
    const waveY = getWaveHeight(x, z, time);
    return { height: waveY, isWater: true };
}

const _halfHEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _halfHMat = new THREE.Matrix4();
const _bboxSize = new THREE.Vector3();

/** Return exact world-space vertical half-extent of a prop at its current orientation. */
function getPropHalfHeight(prop) {
    if (!prop.isNameLetter && prop.rotX === 0 && prop.rotZ === 0) return prop.h * 0.5;
    if (prop.type === 'cylinder') {
        const up = Math.abs(Math.cos(prop.rotX) * Math.cos(prop.rotZ));
        return up * (prop.h * 0.5) + (1 - up) * (prop.w * 0.5);
    }
    _halfHEuler.set(prop.rotX, prop.rotY, prop.rotZ, 'XYZ');
    _halfHMat.makeRotationFromEuler(_halfHEuler);
    const e = _halfHMat.elements;
    return Math.abs(e[1]) * (prop.w * 0.5)
        + Math.abs(e[5]) * (prop.h * 0.5)
        + Math.abs(e[9]) * (prop.d * 0.5);
}

/** Return effective horizontal collision radius, expanding cleanly when tall letters lie flat. */
function getPropRadius(prop) {
    if (!prop.isNameLetter) return prop.radius;
    const flatFactor = 1 - Math.abs(Math.cos(prop.rotX) * Math.cos(prop.rotZ));
    if (flatFactor < 0.35) return prop.radius;
    return prop.radius + (prop.flatRadius - prop.radius) * Math.min(1, flatFactor);
}

/** Return hard support ground height across a prop's footprint (or wave height over water). */
function getPropSupportSurface(prop, time) {
    const center = getPropSurface(prop.x, prop.z, time);
    if (center.isWater) return center;
    const r = getPropRadius(prop) * 0.85;
    let maxH = center.height;
    const offsets = [[r, 0], [-r, 0], [0, r], [0, -r]];
    for (const [ox, oz] of offsets) {
        const s = getPropSurface(prop.x + ox, prop.z + oz, time);
        if (!s.isWater && s.height > maxH) maxH = s.height;
    }
    return { height: maxH, isWater: false };
}

function resetProps() {
    for (const prop of dynamicProps) {
        prop.x = prop.origX;
        prop.y = prop.origY;
        prop.z = prop.origZ;
        prop.vx = 0; prop.vy = 0; prop.vz = 0;
        prop.rotX = 0; prop.rotY = 0; prop.rotZ = 0;
        prop.vRotX = 0; prop.vRotY = 0; prop.vRotZ = 0;
        prop.floating = false;
        prop.knockedOff = false;
        prop.restingOn = null;
        const groundY = getPropSupportSurface(prop, 0).height;
        prop.grounded = prop.origY <= groundY + prop.h * 0.5 + 0.05;
        prop.mesh.position.set(prop.x, prop.y, prop.z);
        prop.mesh.rotation.set(0, 0, 0);
    }
    crateStackTop.restingOn = crateStackBottom;
}
addShoreSurf(HARBOR.x, HARBOR.z, HARBOR.r);
hcyl(0.07, 0.07, 2.2, 0x2b1e18, -1.4, 2.6, 1.6, 8);
const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), new THREE.MeshBasicMaterial({ color: 0xffe08a }));
lamp.position.set(-1.4, 3.8, 1.6);
harbor.add(lamp);

// ---------- 3D Extruded Name Blocks ("MUDASSIR") ----------
/** Build a chunky 2D vector shape in [-w/2, w/2] x [-h/2, h/2] for an uppercase letter. */
function createLetterShape(char, w, h) {
    const sx = (nx) => nx * w;
    const sy = (ny) => ny * h;
    const shape = new THREE.Shape();
    const move = (p, x, y) => p.moveTo(sx(x), sy(y));
    const line = (p, x, y) => p.lineTo(sx(x), sy(y));
    const quad = (p, cx, cy, x, y) => p.quadraticCurveTo(sx(cx), sy(cy), sx(x), sy(y));

    // Scale curves cleanly even for non-square letters by sampling normalized points
    const addArc = (p, cx, cy, rx, ry, a0, a1, cw, segs = 12) => {
        for (let i = 1; i <= segs; i++) {
            let t = i / segs;
            let diff = a1 - a0;
            if (!cw && diff < 0) diff += Math.PI * 2;
            if (cw && diff > 0) diff -= Math.PI * 2;
            const ang = a0 + diff * t;
            line(p, cx + Math.cos(ang) * rx, cy + Math.sin(ang) * ry);
        }
    };

    const ch = char.toUpperCase();
    if (ch === 'M') {
        move(shape, -0.5, -0.5);
        line(shape, -0.26, -0.5);
        line(shape, -0.26, 0.14);
        line(shape, -0.07, -0.22);
        line(shape, 0.07, -0.22);
        line(shape, 0.26, 0.14);
        line(shape, 0.26, -0.5);
        line(shape, 0.5, -0.5);
        line(shape, 0.5, 0.5);
        line(shape, 0.24, 0.5);
        line(shape, 0.0, 0.06);
        line(shape, -0.24, 0.5);
        line(shape, -0.5, 0.5);
        shape.closePath();
    } else if (ch === 'U') {
        move(shape, -0.46, 0.5);
        line(shape, -0.46, -0.04);
        addArc(shape, 0, -0.04, 0.46, 0.46, Math.PI, Math.PI * 2, false);
        line(shape, 0.46, 0.5);
        line(shape, 0.20, 0.5);
        line(shape, 0.20, -0.04);
        addArc(shape, 0, -0.04, 0.20, 0.20, 0, -Math.PI, true);
        line(shape, -0.20, 0.5);
        shape.closePath();
    } else if (ch === 'D') {
        move(shape, -0.46, 0.5);
        line(shape, -0.46, -0.5);
        line(shape, 0.0, -0.5);
        addArc(shape, 0.0, 0.0, 0.48, 0.5, -Math.PI / 2, Math.PI / 2, false, 14);
        shape.closePath();
        const hole = new THREE.Path();
        move(hole, -0.20, 0.26);
        line(hole, 0.0, 0.26);
        addArc(hole, 0.0, 0.0, 0.24, 0.26, Math.PI / 2, -Math.PI / 2, true, 12);
        line(hole, -0.20, -0.26);
        hole.closePath();
        shape.holes.push(hole);
    } else if (ch === 'A') {
        move(shape, -0.48, -0.5);
        line(shape, -0.22, -0.5);
        line(shape, -0.14, -0.20);
        line(shape, 0.14, -0.20);
        line(shape, 0.22, -0.5);
        line(shape, 0.48, -0.5);
        line(shape, 0.16, 0.5);
        line(shape, -0.16, 0.5);
        shape.closePath();
        const hole = new THREE.Path();
        move(hole, 0.0, 0.26);
        line(hole, 0.10, -0.01);
        line(hole, -0.10, -0.01);
        hole.closePath();
        shape.holes.push(hole);
    } else if (ch === 'S') {
        move(shape, 0.16, 0.21);
        line(shape, 0.43, 0.21);
        quad(shape, 0.43, 0.50, 0.0, 0.50);
        quad(shape, -0.44, 0.50, -0.44, 0.20);
        quad(shape, -0.44, -0.02, -0.02, -0.08);
        quad(shape, 0.18, -0.11, 0.18, -0.21);
        quad(shape, 0.18, -0.29, 0.0, -0.29);
        quad(shape, -0.17, -0.29, -0.19, -0.19);
        line(shape, -0.45, -0.19);
        quad(shape, -0.45, -0.50, 0.0, -0.50);
        quad(shape, 0.45, -0.50, 0.45, -0.19);
        quad(shape, 0.45, 0.04, 0.02, 0.10);
        quad(shape, -0.17, 0.13, -0.17, 0.21);
        quad(shape, -0.17, 0.29, 0.0, 0.29);
        quad(shape, 0.15, 0.29, 0.16, 0.21);
        shape.closePath();
    } else if (ch === 'I') {
        move(shape, -0.46, -0.5);
        line(shape, 0.46, -0.5);
        line(shape, 0.46, 0.5);
        line(shape, -0.46, 0.5);
        shape.closePath();
    } else if (ch === 'Z') {
        move(shape, -0.46, 0.50);
        line(shape, -0.46, 0.28);
        line(shape, 0.10, 0.28);
        line(shape, -0.46, -0.32);
        line(shape, -0.46, -0.50);
        line(shape, 0.46, -0.50);
        line(shape, 0.46, -0.28);
        line(shape, -0.10, -0.28);
        line(shape, 0.46, 0.32);
        line(shape, 0.46, 0.50);
        shape.closePath();
    } else if (ch === 'R') {
        move(shape, -0.44, 0.5);
        line(shape, -0.44, -0.5);
        line(shape, -0.18, -0.5);
        line(shape, -0.18, -0.08);
        line(shape, -0.02, -0.08);
        line(shape, 0.19, -0.5);
        line(shape, 0.48, -0.5);
        line(shape, 0.22, -0.03);
        quad(shape, 0.45, 0.05, 0.45, 0.24);
        quad(shape, 0.45, 0.50, 0.06, 0.50);
        line(shape, -0.44, 0.5);
        shape.closePath();
        const hole = new THREE.Path();
        move(hole, -0.18, 0.30);
        line(hole, 0.04, 0.30);
        addArc(hole, 0.04, 0.20, 0.11, 0.10, Math.PI / 2, -Math.PI / 2, true, 10);
        line(hole, -0.18, 0.10);
        hole.closePath();
        shape.holes.push(hole);
    } else {
        move(shape, -0.45, -0.5);
        line(shape, 0.45, -0.5);
        line(shape, 0.45, 0.5);
        line(shape, -0.45, 0.5);
        shape.closePath();
    }
    return shape;
}

const nameLetterFrontMat = new THREE.MeshPhongMaterial({
    color: 0xffffff,
    emissive: 0x565860,
    specular: 0x353848,
    shininess: 35,
});
const nameLetterSideMat = new THREE.MeshPhongMaterial({
    color: 0xdbe0f4,
    emissive: 0x1e2336,
    specular: 0x262a3e,
    shininess: 22,
});

const LETTER_H = 0.98;
const LETTER_D = 0.28;
const LETTER_GAP = 0.14;
const LETTER_WIDTHS = { M: 0.88, I: 0.32, U: 0.74, D: 0.74, A: 0.76, S: 0.72, R: 0.76, Z: 0.74 };

function createNameLetterBlock({ char, x, z, idx, id, tier = 0 }) {
    const targetW = LETTER_WIDTHS[char] || 0.75;
    const shape = createLetterShape(char, targetW, LETTER_H);
    const geo = new THREE.ExtrudeGeometry(shape, {
        depth: LETTER_D,
        bevelEnabled: true,
        bevelThickness: 0.035,
        bevelSize: 0.028,
        bevelSegments: 2,
        curveSegments: 10,
    });
    geo.center();
    geo.computeBoundingBox();
    geo.boundingBox.getSize(_bboxSize);

    const w = _bboxSize.x;
    const h = _bboxSize.y;
    const d = _bboxSize.z;

    const m = new THREE.Mesh(geo, [nameLetterFrontMat, nameLetterSideMat]);
    const groundY = getPropSurface(x, z, 0).height;
    const dropY = groundY + tier * (h + 0.01) + h * 0.5 + 2.2 + idx * 0.18;
    m.position.set(x, dropY, z);
    scene.add(m);

    const prop = {
        id,
        isNameLetter: true,
        type: 'letter',
        char,
        mesh: m,
        w,
        h,
        d,
        radius: Math.max(0.24, Math.min(targetW, 0.74) * 0.42),
        flatRadius: Math.max(0.36, Math.max(w, h) * 0.44),
        mass: 0.85,
        x, y: dropY, z,
        origX: x, origY: dropY, origZ: z,
        vx: 0, vy: 0, vz: 0,
        rotX: 0, rotY: 0, rotZ: 0,
        vRotX: 0, vRotY: 0, vRotZ: 0,
        grounded: false,
        floating: false,
        restingOn: null,
        supportBase: null,
        supportOffsetX: 0,
        knockedOff: false,
    };
    dynamicProps.push(prop);
    return prop;
}

/** Place one horizontal word of pushable 3D extruded letters on the Harbor lawn. */
function placeNameWord(word, centerX, z, startIdx, tier = 0, supportRow = null) {
    const chars = word.split('');
    const totalW = chars.reduce((sum, c) => sum + (LETTER_WIDTHS[c] || 0.75), 0)
        + (chars.length - 1) * LETTER_GAP;
    let cursorX = centerX - totalW / 2;
    const created = [];
    chars.forEach((ch, i) => {
        const lw = LETTER_WIDTHS[ch] || 0.75;
        const lx = cursorX + lw / 2;
        cursorX += lw + LETTER_GAP;
        const p = createNameLetterBlock({
            char: ch,
            x: lx,
            z,
            idx: startIdx + i,
            tier,
            id: `name_${word}_${i}_${ch}`,
        });
        if (supportRow && supportRow.length) {
            let best = supportRow[0], bestDist = Infinity;
            for (const base of supportRow) {
                const dist = Math.abs(base.x - lx);
                if (dist < bestDist) { bestDist = dist; best = base; }
            }
            p.supportBase = best;
            p.supportOffsetX = lx - best.x;
        }
        created.push(p);
    });
    return created;
}

// Two-tier Harbor monument: MIRZA stacked directly above MUDASSIR
const mudassirRow = placeNameWord('MUDASSIR', 1.6, -20.4, 0, 0, null);
placeNameWord('MIRZA', 1.6, -20.4, 8, 1, mudassirRow);

// gangplank (pier -> ship deck), lifts away when the ship leaves
const plankMat = new THREE.MeshPhongMaterial({ color: 0xc28a52, transparent: true });
const plankPivot = new THREE.Group();
plankPivot.position.set(PIER.x1 - 0.05, PIER.top + 0.02, BERTH.z);
const plankMesh = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 0.8), plankMat);
plankMesh.position.x = 0.55;
plankPivot.add(plankMesh);
scene.add(plankPivot);
const PLANK_ANGLE = 0.36;

// mooring ropes (ship cleat -> pier bollard)
const ropeGeo = new THREE.CylinderGeometry(0.035, 0.035, 1, 6);
const ropes = [
    { cleat: new THREE.Vector3(-0.7, 0.9, 1.8), post: bollards[0] },   // bow line
    { cleat: new THREE.Vector3(-0.85, 1.0, -1.8), post: bollards[1] }, // stern line
].map((r) => {
    r.mesh = new THREE.Mesh(ropeGeo, new THREE.MeshBasicMaterial({ color: 0xc8a46a, transparent: true }));
    scene.add(r.mesh);
    return r;
});
const _a = new THREE.Vector3(), _d = new THREE.Vector3(), _deck = new THREE.Vector3();
function stretchRope(mesh, a, b) {
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.scale.set(1, a.distanceTo(b), 1);
    mesh.quaternion.setFromUnitVectors(Y_AXIS, _d.copy(b).sub(a).normalize());
}

// ---------- The tiny explorer ----------
const MAN_SCALE = 0.6; // make him bigger or smaller here
const manGroup = new THREE.Group();
manGroup.visible = false;
scene.add(manGroup);

function mpart(geo, color, x, y, z, parent = manGroup) {
    const m = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ color, flatShading: true }));
    m.position.set(x, y, z);
    parent.add(m);
    return m;
}
const SKIN = 0xf1c27d;
function makeLimb(x, y, build) {
    const pv = new THREE.Group();
    pv.position.set(x, y, 0);
    build(pv);
    manGroup.add(pv);
    return pv;
}
const legL = makeLimb(-0.09, 0.46, (p) => {
    mpart(new THREE.BoxGeometry(0.16, 0.2, 0.16), 0x1f5fbf, 0, -0.1, 0, p);   // shorts
    mpart(new THREE.BoxGeometry(0.11, 0.2, 0.11), SKIN, 0, -0.3, 0, p);       // shin
    mpart(new THREE.BoxGeometry(0.13, 0.06, 0.2), 0x5a3a20, 0, -0.43, 0.03, p); // sandal
});
const legR = makeLimb(0.09, 0.46, (p) => {
    mpart(new THREE.BoxGeometry(0.16, 0.2, 0.16), 0x1f5fbf, 0, -0.1, 0, p);
    mpart(new THREE.BoxGeometry(0.11, 0.2, 0.11), SKIN, 0, -0.3, 0, p);
    mpart(new THREE.BoxGeometry(0.13, 0.06, 0.2), 0x5a3a20, 0, -0.43, 0.03, p);
});
const armL = makeLimb(-0.22, 0.82, (p) => mpart(new THREE.BoxGeometry(0.09, 0.34, 0.09), SKIN, 0, -0.16, 0, p));
const armR = makeLimb(0.22, 0.82, (p) => mpart(new THREE.BoxGeometry(0.09, 0.34, 0.09), SKIN, 0, -0.16, 0, p));
mpart(new THREE.BoxGeometry(0.34, 0.38, 0.2), 0xd62828, 0, 0.65, 0);       // red vest
mpart(new THREE.BoxGeometry(0.35, 0.06, 0.21), 0xf2c14e, 0, 0.49, 0);      // belt
mpart(new THREE.SphereGeometry(0.17, 16, 12), SKIN, 0, 1.0, 0);            // head
mpart(new THREE.SphereGeometry(0.025, 8, 8), 0x111111, -0.065, 1.02, 0.155); // eyes
mpart(new THREE.SphereGeometry(0.025, 8, 8), 0x111111, 0.065, 1.02, 0.155);
mpart(new THREE.CylinderGeometry(0.31, 0.31, 0.03, 20), 0xf2d36b, 0, 1.1, 0); // straw hat brim
mpart(new THREE.SphereGeometry(0.17, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0xf2d36b, 0, 1.105, 0);
mpart(new THREE.CylinderGeometry(0.176, 0.176, 0.05, 16), 0xd62828, 0, 1.13, 0); // hat band

let walkPhase = 0, manMoving = false, airArms = false;
function animateLimbs(dt) {
    if (airArms) {
        armL.rotation.x = armR.rotation.x = -2.6;
        legL.rotation.x = 0.4;
        legR.rotation.x = -0.4;
        return;
    }
    if (manMoving) walkPhase += dt * 11;
    const sw = manMoving ? Math.sin(walkPhase) * 0.8 : 0;
    const k = Math.min(1, 14 * dt);
    legL.rotation.x += (sw - legL.rotation.x) * k;
    legR.rotation.x += (-sw - legR.rotation.x) * k;
    armL.rotation.x += (-sw - armL.rotation.x) * k;
    armR.rotation.x += (sw - armR.rotation.x) * k;
}

// ---------- Islands (loaded from MongoDB via API) ----------
function makeLabel(text) {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(0, 0, 512, 128);
    g.fillStyle = '#fff';
    g.font = 'bold 56px Segoe UI, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 256, 64);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c) }));
    s.scale.set(16, 4, 1);
    return s;
}

// each island's scenery lives in its own file (frontend/js/islands/*.js)
const islandAnimators = [];
function buildIsland(d) {
    const t = buildThemedIsland(d, makeLabel);
    scene.add(t.group);
    addShoreSurf(d.x, d.z, d.radius);
    d._solids = t.solids;
    if (t.update) islandAnimators.push(t.update);
    if (t.props && t.props.length > 0) {
        for (const p of t.props) {
            const wx = d.x + p.x;
            const wz = d.z + p.z;
            const wy = p.y;
            if (p.type === 'barrel') {
                createCylinderProp({
                    id: `${d.name}_barrel_${p.x}_${p.z}`,
                    rt: p.rt, rb: p.rb, h: p.h,
                    color: p.color,
                    x: wx, y: wy, z: wz,
                    mass: p.mass || 1.2,
                });
            } else {
                createBoxProp({
                    id: p.id || `${d.name}_box_${p.x}_${p.z}`,
                    w: p.w, h: p.h, d: p.d,
                    color: p.color,
                    x: wx, y: wy, z: wz,
                    mass: p.mass || 1.0,
                    label: p.label,
                    icon: p.icon,
                    category: p.category,
                    studyData: p.studyData,
                });
            }
        }
    }
}

// treasure chests (open when the explorer walks up to them)
const chests = [];
function buildChest(d, i) {
    // pick a free spot on the plateau (not inside a building, tree or platform)
    let th = i * 2.1 + 0.6, cx = d.x, cz = d.z;
    for (let k = 0; k < 24; k++) {
        const f = 0.5 + (k % 3) * 0.04;
        cx = d.x + Math.cos(th) * d.radius * f;
        cz = d.z + Math.sin(th) * d.radius * f;
        const blocked = (d._solids || []).some(
            (s) => Math.hypot(cx - d.x - s.x, cz - d.z - s.z) < s.r + 1.0
        );
        if (!blocked) break;
        th += 0.5;
    }
    d._chest = { x: cx, z: cz };

    const g = new THREE.Group();
    g.position.set(cx, 2.95, cz);
    g.rotation.y = Math.atan2(Math.cos(th), Math.sin(th));
    const cm = (w, h, dd, color, x, y, z, parent = g) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), hm(color));
        m.position.set(x, y, z);
        parent.add(m);
        return m;
    };
    cm(0.9, 0.5, 0.6, 0x8a5a30, 0, 0.25, 0);
    cm(0.94, 0.08, 0.64, 0xf2c14e, 0, 0.3, 0);
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.5, -0.3);
    cm(0.9, 0.2, 0.6, 0xa06a38, 0, 0.1, 0.3, pivot);
    cm(0.12, 0.12, 0.05, 0xf2c14e, 0, -0.02, 0.62, pivot);
    g.add(pivot);
    const glow = new THREE.Mesh(
        new THREE.SphereGeometry(0.2, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xffd166 })
    );
    glow.position.set(0, 0.6, 0);
    glow.visible = false;
    g.add(glow);
    scene.add(g);
    chests.push({ pivot, glow, x: cx, z: cz, open: 0 });
}

fetch('/api/islands')
    .then((r) => r.json())
    .then((data) => {
        if (!Array.isArray(data)) {
            toast('Islands error: ' + (data && data.error ? data.error : 'bad response'));
            return;
        }
        islands = data;
        islands.forEach((d, i) => { buildIsland(d); buildChest(d, i); });
    })
    .catch((err) => {
        console.error(err);
        toast('Could not load islands. Is the server running?');
    });

// ---------- Walkable ground (for the explorer) ----------
const SOLIDS = [
    { x: -6, z: -33, r: 0.6 }, { x: 5, z: -35, r: 0.6 }, { x: -2, z: -38, r: 0.6 }, // palms
    { x: -1.4, z: 1.6, r: 0.2 },                                                     // lantern
    { x: 1.45, z: BERTH.z + 2.6, r: 0.3 }, { x: 1.45, z: BERTH.z - 2.6, r: 0.3 },   // bollards
];

function islandSurface(d, r) {
    if (d < 0.62 * r) return 2.95;
    if (d < 0.702 * r) return 2.95 - ((d - 0.62 * r) / (0.082 * r)) * 0.95;
    if (d < 0.9 * r) return 2.0;
    return 2.0 - ((d - 0.9 * r) / (0.04 * r)) * 0.5;
}

// returns the ground height at (x, z), or null if it is water / blocked
function groundHeight(x, z) {
    let best = null;
    const take = (h) => { if (best === null || h > best) best = h; };

    for (const d of islands) {
        const dist = Math.hypot(x - d.x, z - d.z);
        if (dist < d.radius * 0.94) {
            if (d._chest && Math.hypot(x - d._chest.x, z - d._chest.z) < 0.75) return null;
            let lift = 0;
            for (const s of d._solids || []) {
                if (Math.hypot(x - d.x - s.x, z - d.z - s.z) < s.r) {
                    if (s.h) lift = Math.max(lift, s.h); // walkable platform (academy steps)
                    else return null;                      // solid object (trees, houses...)
                }
            }
            take(islandSurface(dist, d.radius) + lift);
        }
    }
    const hd = Math.hypot(x - HARBOR.x, z - HARBOR.z);
    if (hd < 14.2) take(hd < 11 ? 2.4 : hd < 11.5 ? 2.4 - ((hd - 11) / 0.5) * 0.4 : 2.0);

    if (x > PIER.x0 && x < PIER.x1) {
        if (z >= PIER.z0 && z <= PIER.z1) take(PIER.top);
        else if (z >= PIER.z0 - 1 && z < PIER.z0) take(1.67);
        else if (z >= PIER.z0 - 2 && z < PIER.z0 - 1) take(1.84);
    }
    // Stand on top of crates if high enough
    for (const prop of dynamicProps) {
        if (Math.hypot(x - prop.x, z - prop.z) < prop.radius) {
            const topY = prop.y + getPropHalfHeight(prop);
            if (manY >= topY - (prop.isNameLetter ? 0.08 : 0.25)) take(topY);
        }
    }

    if (best === null) return null;
    for (const s of SOLIDS) if (Math.hypot(x - s.x, z - s.z) < s.r) return null;
    if (x > -8.2 && x < -3.8 && z > -25.7 && z < -22.3) return null; // harbor house
    return best;
}

// ---------- Info panel ----------
const panel = document.getElementById('panel');
let currentId = null;

function showPanel(d) {
    if (currentId === d._id) return;
    currentId = d._id;
    panel.innerHTML = '';
    panel.style.display = 'block';

    const h = document.createElement('h2');
    panel.appendChild(h);

    if (d.type === 'projects' || (d.name && d.name.toLowerCase() === 'projects')) {
        const projectList = (Array.isArray(d.projects) && d.projects.length > 0)
            ? d.projects
            : (d.lines || []).map((line, idx) => {
                const parts = line.split('-').map((s) => s.trim());
                return {
                    title: parts[0] || ('Project ' + (idx + 1)),
                    description: parts.slice(1).join(' - ') || '',
                    tech: ['React', 'Node.js'],
                    github: (d.links && d.links[idx]) ? d.links[idx].url : '',
                    demo: '',
                };
            });

        h.innerHTML = '<span>' + escHtml(d.title) + '</span> <span class="panel-badge">' + projectList.length + ' Projects</span>';

        const container = document.createElement('div');
        container.className = 'projects-container';

        projectList.forEach((proj) => {
            const card = document.createElement('div');
            card.className = 'project-card';

            const titleDiv = document.createElement('div');
            titleDiv.className = 'project-card-title';
            titleDiv.innerHTML = '<span>🚀</span> <span>' + escHtml(proj.title) + '</span>';
            card.appendChild(titleDiv);

            if (proj.description) {
                const desc = document.createElement('div');
                desc.className = 'project-card-desc';
                desc.textContent = proj.description;
                card.appendChild(desc);
            }

            const techList = Array.isArray(proj.tech)
                ? proj.tech
                : (proj.tech ? String(proj.tech).split(',').map((s) => s.trim()).filter(Boolean) : []);

            if (techList.length > 0) {
                const techWrap = document.createElement('div');
                techWrap.className = 'project-tech-tags';
                techList.forEach((t) => {
                    const tag = document.createElement('span');
                    tag.className = 'project-tech-tag';
                    tag.textContent = t;
                    techWrap.appendChild(tag);
                });
                card.appendChild(techWrap);
            }

            if (proj.demo || proj.github) {
                const linkRow = document.createElement('div');
                linkRow.className = 'project-links-row';
                if (proj.demo) {
                    const aDemo = document.createElement('a');
                    aDemo.className = 'project-btn project-btn-primary';
                    aDemo.href = proj.demo;
                    aDemo.target = '_blank';
                    aDemo.textContent = '🌐 Live Demo';
                    linkRow.appendChild(aDemo);
                }
                if (proj.github) {
                    const aGit = document.createElement('a');
                    aGit.className = 'project-btn project-btn-secondary';
                    aGit.href = proj.github;
                    aGit.target = '_blank';
                    aGit.textContent = '⭐ GitHub Code';
                    linkRow.appendChild(aGit);
                }
                card.appendChild(linkRow);
            }

            container.appendChild(card);
        });

        panel.appendChild(container);

        if (Array.isArray(d.links) && d.links.length > 0) {
            const footer = document.createElement('div');
            footer.style.cssText = 'margin-top:14px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.12);display:flex;flex-wrap:wrap;gap:10px;';
            d.links.forEach((l) => {
                const a = document.createElement('a');
                a.href = l.url;
                a.target = '_blank';
                a.style.cssText = 'color:#ffd166;font-size:12px;font-weight:600;text-decoration:none;';
                a.textContent = '🔗 ' + l.label;
                footer.appendChild(a);
            });
            panel.appendChild(footer);
        }
        return;
    }

    h.textContent = d.title;
    if (d.type === 'skills' || (d.name && d.name.toLowerCase().includes('tech'))) {
        h.innerHTML = '<span>' + escHtml(d.title) + '</span> <span class="panel-badge">12 Tech Blocks</span>';
        const tip = document.createElement('div');
        tip.style.cssText = 'margin:10px 0 14px;background:#f8fafc;border:1px solid #e2e8f0;border-left:3.5px solid #0f172a;border-radius:8px;padding:12px;font-size:12.5px;line-height:1.5;color:#1e293b;';
        tip.innerHTML = '<b>Interactive Volcano Study:</b> Go ashore and push the 12 3D Tech Blocks across the volcanic plateau to study each Language, Library, and Tool in depth!';
        panel.appendChild(tip);
    }

    (d.lines || []).forEach((t) => {
        const p = document.createElement('p');
        p.textContent = t;
        panel.appendChild(p);
    });

    (d.links || []).forEach((l) => {
        const a = document.createElement('a');
        a.href = l.url; a.target = '_blank'; a.textContent = l.label;
        panel.appendChild(a);
    });

    if (d.type === 'contact') {
        const form = document.createElement('div');
        form.innerHTML = `
      <input id="cName" placeholder="Your name">
      <input id="cEmail" placeholder="Your email">
      <textarea id="cMsg" rows="3" placeholder="Message"></textarea>
      <button id="cSend">Send</button>
      <div id="status"></div>`;
        panel.appendChild(form);
        form.querySelector('#cSend').onclick = async () => {
            const status = form.querySelector('#status');
            const body = {
                name: form.querySelector('#cName').value.trim(),
                email: form.querySelector('#cEmail').value.trim(),
                message: form.querySelector('#cMsg').value.trim(),
            };
            try {
                const res = await fetch('/api/contact', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body),
                });
                const out = await res.json();
                status.textContent = res.ok ? 'Message sent!' : out.error;
            } catch {
                status.textContent = 'Network error';
            }
        };
    }
}

function hidePanel() {
    currentId = null;
    panel.style.display = 'none';
}

// ---------- Game state ----------
let state = 'docked';        // ship: docked | sailing | docking
let mode = 'ship';           // who you control: ship | popping | onfoot | boarding
let speed = 0;
let heading = BERTH.heading;
let departTimer = 0;
let moor = 1, moorTarget = 1;
let camGoal = null;

let manT = 0, manY = 0, manVy = 0, manGrounded = true;
let landing = null;
const jumpFrom = new THREE.Vector3();

const DEFAULT_ORBIT = { yaw: 0, pitch: 0.38, dist: 14 };
const DOCK_VIEW = { yaw: -2.2, pitch: 0.32, dist: 16 };
const orbit = { ...DOCK_VIEW };

boat.position.set(BERTH.x, 0.4, BERTH.z);

const canDock = () =>
    boat.position.x > 2 && Math.hypot(boat.position.x - BERTH.x, boat.position.z - BERTH.z) < 9;

const canDisembark = () =>
    mode === 'ship' &&
    (state === 'docked' || (state === 'sailing' && departTimer <= 0 && Math.abs(speed) < 4));

// nearest place the explorer can jump to from the ship
function findLanding() {
    const bx = boat.position.x, bz = boat.position.z;
    let best = null, bestD = 9;
    const consider = (x, z) => {
        const h = groundHeight(x, z);
        if (h === null) return;
        const d = Math.hypot(x - bx, z - bz);
        if (d < bestD) { bestD = d; best = { x, z, h }; }
    };
    for (const d of islands) {
        const dx = bx - d.x, dz = bz - d.z, dist = Math.hypot(dx, dz) || 1;
        consider(d.x + (dx / dist) * d.radius * 0.85, d.z + (dz / dist) * d.radius * 0.85);
    }
    const hx = bx - HARBOR.x, hz = bz - HARBOR.z, hdist = Math.hypot(hx, hz) || 1;
    consider(HARBOR.x + (hx / hdist) * 13.2, HARBOR.z + (hz / hdist) * 13.2);
    consider(0.9, THREE.MathUtils.clamp(bz, PIER.z0 + 1, PIER.z1 - 0.6));
    return best;
}

const nearBoat = () =>
    Math.hypot(manGroup.position.x - boat.position.x, manGroup.position.z - boat.position.z) < 8;

function startPop() {
    const l = findLanding();
    if (!canDisembark() || !l) return;
    landing = l;
    mode = 'popping';
    manT = 0;
    speed = 0;
    manGroup.visible = true;
    manGroup.scale.setScalar(0.001);
    orbit.yaw = orbit.yaw + heading; // keep the same view angle, now absolute
    camGoal = { yaw: orbit.yaw, pitch: 0.42, dist: 6 };
}

function startBoard() {
    if (mode !== 'onfoot' || !nearBoat()) return;
    mode = 'boarding';
    manT = 0;
    jumpFrom.copy(manGroup.position);
}

function jump() {
    if (manGrounded) { manVy = 5; manGrounded = false; }
}

function handleSpace() {
    if (mode === 'onfoot') { jump(); return; }
    if (mode !== 'ship') return;
    if (state === 'docked') {
        state = 'sailing';
        moorTarget = 0;
        departTimer = 2.0;
        speed = 2;
        camGoal = { ...DEFAULT_ORBIT };
    } else if (state === 'sailing' && departTimer <= 0 && canDock()) {
        state = 'docking';
        moorTarget = 0;
        speed = 0;
        camGoal = { ...DOCK_VIEW };
    }
}

let activeStudyProp = null;
let lastNearStudyProp = null;
let selectedCategoryFilter = 'ALL';
let hudDismissed = false;
let lastDismissedPropId = null;

// Floating Study HUD Element
const techStudyHUD = document.createElement('div');
techStudyHUD.id = 'techStudyHUD';
techStudyHUD.className = 'tech-study-hud';
techStudyHUD.style.display = 'none';
document.body.appendChild(techStudyHUD);

// Full Study Guide Modal Element
const studyModal = document.createElement('div');
studyModal.id = 'studyModal';
document.body.appendChild(studyModal);

function renderTechStudyHUD(sd) {
    if (!sd) return;
    const allStudyProps = dynamicProps.filter((p) => p.studyData);

    // Category tabs definition
    const categories = ['ALL', 'LANGUAGES', 'LIBRARIES', 'TECH & TOOLS'];
    const catPillsHtml = categories.map((cat) => {
        const isActive = selectedCategoryFilter === cat;
        const count = cat === 'ALL'
            ? allStudyProps.length
            : allStudyProps.filter((p) => (p.category || '').toUpperCase() === cat).length;
        const label = cat === 'ALL' ? 'All' : cat === 'LANGUAGES' ? 'Languages' : cat === 'LIBRARIES' ? 'Libraries' : 'Tech & Tools';
        return `<button class="tsh-cat-pill ${isActive ? 'active' : ''}" data-cat="${cat}" type="button">
            ${label} (${count})
        </button>`;
    }).join('');

    // Filter study props based on selectedCategoryFilter
    const visibleProps = selectedCategoryFilter === 'ALL'
        ? allStudyProps
        : allStudyProps.filter((p) => (p.category || '').toUpperCase() === selectedCategoryFilter);

    const navButtonsHtml = visibleProps.map((p) => {
        const isActive = activeStudyProp && (activeStudyProp.id === p.id || activeStudyProp.studyData.title === p.studyData.title);
        return `<button class="tsh-nav-btn ${isActive ? 'active' : ''}" data-prop-id="${p.id}" type="button">
            <span>${p.icon || '📦'}</span>
            <span>${escHtml(p.label || p.studyData.title)}</span>
        </button>`;
    }).join('');

    techStudyHUD.innerHTML = `
        <button class="tsh-close-btn" id="tshCloseBtn" title="Close study card">✕</button>
        <div class="tsh-header-row">
            <div class="tsh-badge">STUDYING TECH · ${(sd.category || 'TECH').toUpperCase()}</div>
        </div>
        <div class="tsh-cat-bar" id="tshCatBar">${catPillsHtml}</div>
        ${visibleProps.length > 0 ? `<div class="tsh-nav-bar" id="tshNavBar">${navButtonsHtml}</div>` : ''}
        <div class="tsh-title">
            <span class="tsh-icon">${sd.icon || '⚡'}</span>
            <span class="tsh-name">${escHtml(sd.title)}</span>
            <span class="tsh-level">${escHtml(sd.level || 'Advanced')}</span>
        </div>
        <div class="tsh-desc">${escHtml(sd.desc)}</div>
        <div class="tsh-chips">
            ${(sd.skills || []).map((s) => `<span class="tsh-chip">${escHtml(s)}</span>`).join('')}
        </div>
        <div class="tsh-exp"><b>Mudassir's Experience:</b> ${escHtml(sd.mudassirExp || '')}</div>
        <div class="tsh-footer">
            <span class="tsh-action">Push block to move & roll it</span>
            <button class="tsh-open-btn" id="tshOpenBtn">View Full Study Guide [E]</button>
        </div>
    `;

    const closeBtn = techStudyHUD.querySelector('#tshCloseBtn');
    if (closeBtn) {
        closeBtn.onclick = (e) => {
            e.stopPropagation();
            techStudyHUD.style.display = 'none';
            hudDismissed = true;
            lastDismissedPropId = activeStudyProp ? activeStudyProp.id : true;
        };
    }

    const openBtn = techStudyHUD.querySelector('#tshOpenBtn');
    if (openBtn) {
        openBtn.onclick = (e) => {
            e.stopPropagation();
            openStudyModal(sd);
        };
    }

    // Category pills click handlers
    const catPills = techStudyHUD.querySelectorAll('.tsh-cat-pill');
    catPills.forEach((pill) => {
        pill.onclick = (e) => {
            e.stopPropagation();
            const cat = pill.getAttribute('data-cat');
            selectedCategoryFilter = cat;
            // If current activeStudyProp is not in this category, switch to the first item in the category
            const matchesCat = selectedCategoryFilter === 'ALL'
                ? allStudyProps
                : allStudyProps.filter((p) => (p.category || '').toUpperCase() === selectedCategoryFilter);
            if (matchesCat.length > 0) {
                const currentStillMatches = matchesCat.some((p) => activeStudyProp && p.id === activeStudyProp.id);
                if (!currentStillMatches) {
                    activeStudyProp = matchesCat[0];
                }
            }
            hudDismissed = false;
            lastDismissedPropId = null;
            renderTechStudyHUD(activeStudyProp ? activeStudyProp.studyData : sd);
            techStudyHUD.style.display = 'block';
        };
    });

    // Tech selection buttons click handlers
    const navBtns = techStudyHUD.querySelectorAll('.tsh-nav-btn');
    navBtns.forEach((btn) => {
        btn.onclick = (e) => {
            e.stopPropagation();
            const propId = btn.getAttribute('data-prop-id');
            const targetProp = allStudyProps.find((p) => p.id === propId);
            if (targetProp) {
                activeStudyProp = targetProp;
                hudDismissed = false;
                lastDismissedPropId = null;
                renderTechStudyHUD(targetProp.studyData);
                techStudyHUD.style.display = 'block';
            }
        };
    });

    const activeBtn = techStudyHUD.querySelector('.tsh-nav-btn.active');
    if (activeBtn) {
        activeBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
}

function openStudyModal(sd) {
    if (!sd) return;
    studyModal.innerHTML = `
        <div class="study-box">
            <button class="study-close" id="studyCloseBtn" title="Close">✕</button>
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;">
                <span style="font-size:32px;">${sd.icon || '⚡'}</span>
                <div>
                    <h2 style="margin:0;color:#111827;font-size:22px;font-weight:700;">${escHtml(sd.title)}</h2>
                    <span style="font-size:12px;color:#6b7280;font-weight:600;text-transform:uppercase;letter-spacing:0.5px;">${(sd.category || 'TECH').toUpperCase()} · ${escHtml(sd.level || 'Advanced')}</span>
                </div>
            </div>
            <p style="font-size:13.5px;color:#374151;line-height:1.55;margin-bottom:16px;">${escHtml(sd.desc)}</p>
            
            <h4 style="color:#111827;margin:16px 0 8px;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;">Key Skills & Frameworks</h4>
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:16px;">
                ${(sd.skills || []).map((s) => `<span class="tsh-chip" style="font-size:12px;padding:4px 10px;">${escHtml(s)}</span>`).join('')}
            </div>

            <h4 style="color:#111827;margin:16px 0 8px;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;">Mudassir's Practical Experience</h4>
            <div style="background:#f8fafc;border:1px solid #e2e8f0;border-left:3.5px solid #0f172a;padding:12px 14px;border-radius:6px;font-size:13px;color:#1e293b;line-height:1.55;margin-bottom:16px;">
                ${escHtml(sd.mudassirExp || '')}
            </div>

            ${(sd.projects && sd.projects.length > 0) ? `
                <h4 style="color:#111827;margin:16px 0 8px;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;">Applied in Projects</h4>
                <ul style="margin:0;padding-left:20px;font-size:13px;color:#374151;line-height:1.6;">
                    ${sd.projects.map((p) => `<li><span style="color:#111827;font-weight:600;">${escHtml(p)}</span></li>`).join('')}
                </ul>
            ` : ''}

            <div style="margin-top:20px;text-align:right;">
                <button type="button" id="studyOkBtn" style="background:#0f172a;color:#ffffff;border:1px solid #0f172a;padding:8px 18px;border-radius:6px;font-size:13px;font-weight:600;cursor:pointer;">Close</button>
            </div>
        </div>
    `;
    studyModal.style.display = 'flex';
    studyModal.querySelector('#studyCloseBtn').onclick = () => { studyModal.style.display = 'none'; };
    studyModal.querySelector('#studyOkBtn').onclick = () => { studyModal.style.display = 'none'; };
    studyModal.onclick = (e) => { if (e.target === studyModal) studyModal.style.display = 'none'; };
}

function handleE() {
    if (activeStudyProp && mode === 'onfoot' && !hudDismissed) {
        openStudyModal(activeStudyProp.studyData);
        return;
    }
    if (mode === 'ship') startPop();
    else if (mode === 'onfoot') startBoard();
}

// on-screen prompts (also clickable for touch screens)
const promptBox = document.createElement('div');
promptBox.style.cssText =
    'position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:8;display:flex;gap:10px;';
document.body.appendChild(promptBox);
function makeChip(onClick) {
    const c = document.createElement('div');
    c.style.cssText =
        'display:none;background:#0b1d33dd;color:#fff;padding:10px 20px;border-radius:999px;' +
        'cursor:pointer;font:600 16px Segoe UI,sans-serif;border:2px solid #ffd166;user-select:none;';
    c.onclick = onClick;
    promptBox.appendChild(c);
    return c;
}
const spaceChip = makeChip(() => handleSpace());
const eChip = makeChip(() => handleE());
function setChip(chip, msg) {
    if (chip._m === msg) return;
    chip._m = msg;
    chip.textContent = msg;
    chip.style.display = msg ? 'block' : 'none';
}

// ---------- Unlimited Nitro & High Speed Boost System ----------
let lastForwardTap = 0;
let nitroActive = false;
let nitroBurstTimer = 0;
let currentPitch = 0, currentBank = 0;

// Nitro exhaust flames
const nitroParticles = [];
const flameGeo = new THREE.SphereGeometry(0.14, 6, 6);
const flameMat = new THREE.MeshBasicMaterial({ color: 0xff8c00, transparent: true, opacity: 0.95 });
const cyanMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.95 });

function updateNitroEffects(dt, boosting) {
    if (boosting && mode === 'ship') {
        const count = 3;
        for (let i = 0; i < count; i++) {
            const lx = (Math.random() - 0.5) * 1.6;
            const ly = 0.2 + Math.random() * 0.35;
            const lz = -5.0 - Math.random() * 0.8;
            const worldPos = boat.localToWorld(new THREE.Vector3(lx, ly, lz));

            const isCyan = Math.random() < 0.4;
            const pMesh = new THREE.Mesh(flameGeo, isCyan ? cyanMat.clone() : flameMat.clone());
            pMesh.position.copy(worldPos);
            scene.add(pMesh);

            const kickSpeed = -speed * 0.55 - Math.random() * 6;
            const vx = Math.sin(heading) * kickSpeed + (Math.random() - 0.5) * 2;
            const vz = Math.cos(heading) * kickSpeed + (Math.random() - 0.5) * 2;
            const vy = 0.4 + Math.random() * 1.5;

            nitroParticles.push({
                mesh: pMesh,
                vx, vy, vz,
                life: 0.45 + Math.random() * 0.25,
                maxLife: 0.45 + Math.random() * 0.25,
            });
        }
    }

    for (let i = nitroParticles.length - 1; i >= 0; i--) {
        const p = nitroParticles[i];
        p.life -= dt;
        if (p.life <= 0) {
            scene.remove(p.mesh);
            p.mesh.material.dispose();
            nitroParticles.splice(i, 1);
            continue;
        }
        p.vy -= 4.0 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;

        const prog = p.life / p.maxLife;
        p.mesh.material.opacity = prog * 0.95;
        p.mesh.scale.setScalar(prog * 1.4);
    }
}

// Nitro On-Screen Speedometer & Status Badge
const nitroHUD = document.createElement('div');
nitroHUD.id = 'nitroHUD';
nitroHUD.style.cssText =
    'position:fixed;right:22px;bottom:26px;z-index:9;display:none;align-items:center;gap:10px;' +
    'background:#0b1d33e8;padding:8px 16px;border-radius:999px;border:2px solid #ffd166;' +
    'box-shadow:0 4px 20px rgba(0,0,0,0.5);font-family:Segoe UI,sans-serif;color:#fff;user-select:none;' +
    'pointer-events:none;transition:transform 0.15s ease,border-color 0.2s,box-shadow 0.2s;';

const nitroLabel = document.createElement('div');
nitroLabel.style.cssText = 'font:bold 14px Segoe UI,sans-serif;display:flex;align-items:center;gap:6px;';
nitroLabel.innerHTML = '⚡ <span>NITRO</span> <span style="color:#ffd166;font-size:12px;">[Double-tap ↑/W]</span>';

nitroHUD.appendChild(nitroLabel);
document.body.appendChild(nitroHUD);

// ---------- Keyboard controls ----------
const keys = {};
const GAME_CODES = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];

addEventListener('keydown', (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) handleSpace();
        return;
    }
    if (e.code === 'KeyE') {
        if (!e.repeat) handleE();
        return;
    }
    if (e.code === 'KeyR' && mode === 'onfoot') {
        resetProps();
        toast('Harbor blocks & crates reset!');
        return;
    }
    if (GAME_CODES.includes(e.code)) {
        e.preventDefault();
        keys[e.code] = true;
    }
    // Double-tap forward (ArrowUp or KeyW) for UNLIMITED HIGH SPEED NITRO!
    if ((e.code === 'ArrowUp' || e.code === 'KeyW') && !e.repeat) {
        const now = performance.now();
        if (mode === 'ship' && (state === 'sailing' || state === 'docked')) {
            if (now - lastForwardTap < 350) {
                nitroActive = true;
                nitroBurstTimer = 1.2;
                speed = Math.max(speed, 22) + 6;
            }
        }
        lastForwardTap = now;
    }
});
addEventListener('keyup', (e) => {
    const tag = e.target && e.target.tagName;
    if (e.code === 'Space' && tag !== 'INPUT' && tag !== 'TEXTAREA') e.preventDefault();
    keys[e.code] = false;
    if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        nitroActive = false;
    }
});
addEventListener('blur', () => {
    for (const k in keys) keys[k] = false;
    nitroActive = false;
    nitroBurstTimer = 0;
});

// ---------- On-screen joystick (bottom-right, works with touch / mouse / pen) ----------
const joy = { x: 0, y: 0 }; // x: -1 (left) .. 1 (right), y: -1 (down/back) .. 1 (up/forward)
const JOY_DEAD = 0.28;

(function createJoystick() {
    const base = document.createElement('div');
    base.id = 'joystick';
    base.setAttribute('aria-label', 'Joystick: steer the boat or walk');
    const knob = document.createElement('div');
    knob.id = 'joystickKnob';
    base.appendChild(knob);
    document.body.appendChild(base);

    let activeId = null;
    const setFromEvent = (e) => {
        const r = base.getBoundingClientRect();
        const maxR = r.width / 2 - knob.offsetWidth / 2;
        let dx = e.clientX - (r.left + r.width / 2);
        let dy = e.clientY - (r.top + r.height / 2);
        const len = Math.hypot(dx, dy);
        if (len > maxR) { dx = (dx / len) * maxR; dy = (dy / len) * maxR; }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        joy.x = dx / maxR;
        joy.y = -dy / maxR;
        // Pushing forward while moored casts off, same as pressing SPACE
        if (joy.y > JOY_DEAD && mode === 'ship' && state === 'docked') handleSpace();
    };
    const release = (e) => {
        if (e.pointerId !== activeId) return;
        activeId = null;
        joy.x = 0; joy.y = 0;
        knob.style.transform = 'translate(0, 0)';
        base.classList.remove('active');
    };
    base.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        activeId = e.pointerId;
        base.setPointerCapture(e.pointerId);
        base.classList.add('active');
        setFromEvent(e);
    });
    base.addEventListener('pointermove', (e) => { if (e.pointerId === activeId) setFromEvent(e); });
    base.addEventListener('pointerup', release);
    base.addEventListener('pointercancel', release);
    addEventListener('blur', () => release({ pointerId: activeId }));
})();

const forward = () => keys.KeyW || keys.ArrowUp || joy.y > JOY_DEAD;
const backward = () => keys.KeyS || keys.ArrowDown || joy.y < -JOY_DEAD;
const left = () => keys.KeyA || keys.ArrowLeft || joy.x < -JOY_DEAD;
const right = () => keys.KeyD || keys.ArrowRight || joy.x > JOY_DEAD;

// ---------- Orbit camera (drag = spin 360, wheel/pinch = zoom, double-click = reset) ----------
const canvas = renderer.domElement;
const pointers = new Map();
let pinchDist = 0;
const minDist = () => (mode === 'ship' ? 6 : 2.5);

canvas.addEventListener('pointerdown', (e) => {
    window.focus();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    camGoal = null;
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
    }
});

canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;

    if (pointers.size === 1) {
        orbit.yaw -= dx * 0.008;
        orbit.pitch = THREE.MathUtils.clamp(orbit.pitch + dy * 0.006, 0.05, 1.45);
    } else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        orbit.dist = THREE.MathUtils.clamp(orbit.dist - (d - pinchDist) * 0.04, minDist(), 45);
        pinchDist = d;
    }
});

const endPointer = (e) => pointers.delete(e.pointerId);
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    camGoal = null;
    orbit.dist = THREE.MathUtils.clamp(orbit.dist + e.deltaY * 0.02, minDist(), 45);
}, { passive: false });

canvas.addEventListener('dblclick', () => {
    camGoal = null;
    if (mode === 'ship') Object.assign(orbit, state === 'sailing' ? DEFAULT_ORBIT : DOCK_VIEW);
    else Object.assign(orbit, { yaw: manGroup.rotation.y, pitch: 0.42, dist: 6 });
});

// ---------- Ship collisions ----------
const BOAT_RADIUS = 2.4;
function resolveCollisions() {
    const p = boat.position;
    const pushOut = (cx, cz, r) => {
        const dx = p.x - cx, dz = p.z - cz;
        const dist = Math.hypot(dx, dz) || 0.001;
        if (dist < r) {
            p.x = cx + (dx / dist) * r;
            p.z = cz + (dz / dist) * r;
            speed *= 0.3;
        }
    };
    for (const d of islands) pushOut(d.x, d.z, d.radius + BOAT_RADIUS);
    pushOut(HARBOR.x, HARBOR.z, HARBOR.r + BOAT_RADIUS);

    const m = 1.3; // pier
    if (p.x > PIER.x0 - m && p.x < PIER.x1 + m && p.z < PIER.z1 + m && p.z > PIER.z0 - m) {
        const dl = p.x - (PIER.x0 - m), dr = PIER.x1 + m - p.x, df = PIER.z1 + m - p.z;
        const mn = Math.min(dl, dr, df);
        if (mn === dl) p.x = PIER.x0 - m;
        else if (mn === dr) p.x = PIER.x1 + m;
        else p.z = PIER.z1 + m;
        speed *= 0.3;
    }

    for (const prop of dynamicProps) {
        if (prop.floating) {
            const dx = prop.x - p.x, dz = prop.z - p.z;
            const dist = Math.hypot(dx, dz) || 0.001;
            const r = BOAT_RADIUS + prop.radius;
            if (dist < r) {
                const push = r - dist;
                prop.x += (dx / dist) * push;
                prop.z += (dz / dist) * push;
                const sp = Math.max(2.5, Math.abs(speed) + 2);
                prop.vx += (dx / dist) * sp;
                prop.vz += (dz / dist) * sp;
            }
        }
    }
}

// ---------- Explorer updates ----------
const deckPoint = () => boat.localToWorld(_deck.set(0, 0.8, -0.2));

function updatePop(dt) {
    manT += dt;
    const deck = deckPoint();
    if (manT < 0.4) {
        manGroup.position.copy(deck);
        manGroup.scale.setScalar(Math.max(0.001, MAN_SCALE * easeOutBack(manT / 0.4)));
        jumpFrom.copy(deck);
        airArms = false;
    } else {
        const s = Math.min((manT - 0.4) / 0.85, 1);
        manGroup.scale.setScalar(MAN_SCALE);
        manGroup.position.set(
            jumpFrom.x + (landing.x - jumpFrom.x) * s,
            jumpFrom.y + (landing.h - jumpFrom.y) * s + Math.sin(Math.PI * s) * 1.6,
            jumpFrom.z + (landing.z - jumpFrom.z) * s
        );
        airArms = true;
        if (s >= 1) {
            mode = 'onfoot';
            manY = landing.h;
            manVy = 0;
            manGrounded = true;
            manGroup.position.y = manY;
            airArms = false;
        }
    }
    manGroup.rotation.y = Math.atan2(landing.x - manGroup.position.x, landing.z - manGroup.position.z);
    manMoving = false;
}

function updateBoard(dt) {
    manT += dt;
    const deck = deckPoint();
    if (manT < 0.85) {
        const s = manT / 0.85;
        manGroup.position.set(
            jumpFrom.x + (deck.x - jumpFrom.x) * s,
            jumpFrom.y + (deck.y - jumpFrom.y) * s + Math.sin(Math.PI * s) * 1.6,
            jumpFrom.z + (deck.z - jumpFrom.z) * s
        );
        airArms = true;
        manGroup.rotation.y = Math.atan2(deck.x - manGroup.position.x, deck.z - manGroup.position.z);
    } else {
        const k = Math.min((manT - 0.85) / 0.35, 1);
        manGroup.position.copy(deck);
        manGroup.scale.setScalar(Math.max(0.001, MAN_SCALE * (1 - k * k)));
        airArms = false;
        if (k >= 1) {
            mode = 'ship';
            manGroup.visible = false;
            orbit.yaw = wrapPI(orbit.yaw - heading);
            camGoal = state === 'docked' ? { ...DOCK_VIEW } : { ...DEFAULT_ORBIT };
        }
    }
    manMoving = false;
}

function handlePlayerPropCollision(dt, mx, mz, isMoving) {
    const p = manGroup.position;
    const PLAYER_R = 0.28;

    for (const prop of dynamicProps) {
        const halfH = getPropHalfHeight(prop);
        const topY = prop.y + halfH;
        const botY = prop.y - halfH;

        // If standing on top of prop, don't push side
        if (manY >= topY - (prop.isNameLetter ? 0.08 : 0.2)) continue;
        // If completely above or below prop vertically
        if (manY + 0.85 < botY || manY > topY + 0.2) continue;

        const dx = prop.x - p.x;
        const dz = prop.z - p.z;
        const dist = Math.hypot(dx, dz);
        const minDist = PLAYER_R + getPropRadius(prop);

        if (dist < minDist && dist > 0.0001) {
            const pen = minDist - dist;
            const nx = dx / dist;
            const nz = dz / dist;

            // If top block hit directly
            if (prop.restingOn) {
                prop.restingOn = null;
                prop.knockedOff = true;
                prop.vx += (nx * 3.8 + (Math.random() - 0.5) * 1.5) / prop.mass;
                prop.vz += (nz * 3.8 + (Math.random() - 0.5) * 1.5) / prop.mass;
                prop.vy = 2.2;
                prop.vRotX = (Math.random() - 0.5) * 6;
                prop.vRotZ = (Math.random() - 0.5) * 6;
                prop.vRotY = (Math.random() - 0.5) * 5;
                spawnParticles(prop.x, prop.y, prop.z, 6, false);
            }

            // If bottom block hit, knock off any block resting above it!
            for (const other of dynamicProps) {
                if (other.restingOn === prop) {
                    other.restingOn = null;
                    other.knockedOff = true;
                    other.vx = prop.vx * 0.7 + (nx + (Math.random() - 0.5) * 0.8) * 2.5;
                    other.vz = prop.vz * 0.7 + (nz + (Math.random() - 0.5) * 0.8) * 2.5;
                    other.vy = 2.4;
                    other.vRotX = (Math.random() - 0.5) * 7;
                    other.vRotZ = (Math.random() - 0.5) * 7;
                    other.vRotY = (Math.random() - 0.5) * 5;
                    spawnParticles(other.x, other.y, other.z, 6, false);
                }
            }

            if (prop.studyData) {
                hudDismissed = false;
                lastDismissedPropId = null;
                lastNearStudyProp = prop;
                activeStudyProp = prop;
                renderTechStudyHUD(prop.studyData);
                techStudyHUD.style.display = 'block';
                if (Math.random() < 0.6) spawnParticles(prop.x, prop.y + 0.35, prop.z, 4, false);
            }

            // Separate player and prop
            const pushRatio = 0.85;
            prop.x += nx * pen * pushRatio;
            prop.z += nz * pen * pushRatio;
            p.x -= nx * pen * (1 - pushRatio);
            p.z -= nz * pen * (1 - pushRatio);

            // Crash / push impulse
            const hitSpeed = prop.isNameLetter ? (isMoving ? 3.8 : 1.9) : (isMoving ? 5.2 : 2.8);
            const impulse = hitSpeed / prop.mass;
            prop.vx += nx * impulse;
            prop.vz += nz * impulse;

            const spd = Math.hypot(prop.vx, prop.vz);
            if (spd > 5.5) {
                prop.vx = (prop.vx / spd) * 5.5;
                prop.vz = (prop.vz / spd) * 5.5;
            }

            // Angular tip & wobble (tall name letters tip over and fall flat when pushed)
            const tipStrength = prop.isNameLetter ? (isMoving ? 6.8 : 3.6) : 2.2;
            prop.vRotY += (Math.random() - 0.5) * (prop.isNameLetter ? 2.0 : 3.0);
            prop.vRotX += nz * tipStrength;
            prop.vRotZ += -nx * tipStrength;

            if (prop.isNameLetter && prop.grounded && Math.abs(prop.rotX) < 0.25 && Math.abs(prop.rotZ) < 0.25) {
                prop.vy = Math.max(prop.vy, 0.45);
            }

            if (isMoving && spd > 1.2 && Math.random() < 0.4) {
                spawnParticles(prop.x, prop.y - halfH * 0.7, prop.z, 3, false);
            }
        }
    }
}

/** Apply gravity-assisted tipping settle on one tilt axis (rotX or rotZ) for tall name letters. */
function settleLetterAxis(prop, axisKey, velKey, fallDirSign, shouldFall, dt, groundSurfY) {
    prop[axisKey] += prop[velKey] * dt;
    if (shouldFall) {
        const dir = Math.sign(prop[axisKey] || prop[velKey] || fallDirSign || 1);
        const target = dir * (Math.PI / 2);
        prop[velKey] += (target - prop[axisKey]) * 26 * dt;
        prop[velKey] *= Math.exp(-5.2 * dt);
        if ((dir > 0 && prop[axisKey] > target) || (dir < 0 && prop[axisKey] < target)) {
            prop[axisKey] = target;
            if (Math.abs(prop[velKey]) > 1.2) {
                prop[velKey] = -prop[velKey] * 0.22;
                spawnParticles(prop.x, groundSurfY + 0.12, prop.z, 4, false);
            } else {
                prop[velKey] = 0;
            }
        }
    } else {
        prop[velKey] *= Math.exp(-8 * dt);
        prop[axisKey] += (0 - prop[axisKey]) * Math.min(1, 7 * dt);
    }
}

function updateDynamicProps(dt, t) {
    // 1. Follow parent if restingOn
    for (const prop of dynamicProps) {
        if (prop.restingOn) {
            const base = prop.restingOn;
            const offX = prop.supportOffsetX || 0;
            const distFromBase = Math.hypot(prop.x - (base.x + offX), prop.z - base.z);
            const baseSpd = Math.hypot(base.vx, base.vz);
            const baseTilted = Math.abs(base.rotX) > 0.16 || Math.abs(base.rotZ) > 0.16;
            if (distFromBase > 0.35 || baseSpd > 0.85 || baseTilted || !base.grounded) {
                prop.restingOn = null;
                prop.knockedOff = true;
                prop.vx = base.vx + (Math.random() - 0.5) * 1.2;
                prop.vz = base.vz + (Math.random() - 0.5) * 1.2;
                prop.vy = 1.4;
                prop.vRotX = base.vRotX * 0.6 + (Math.random() - 0.5) * 5;
                prop.vRotZ = base.vRotZ * 0.6 + (Math.random() - 0.5) * 5;
            } else {
                prop.x = base.x + offX;
                prop.z = base.z;
                prop.y = base.y + getPropHalfHeight(base) + getPropHalfHeight(prop) + 0.006;
                prop.rotY = base.rotY;
                prop.rotX = base.rotX;
                prop.rotZ = base.rotZ;
                prop.mesh.position.set(prop.x, prop.y, prop.z);
                prop.mesh.rotation.set(prop.rotX, prop.rotY, prop.rotZ);
            }
        }
    }

    // 2. Velocity integration & Surface physics
    for (const prop of dynamicProps) {
        if (prop.restingOn) continue;

        prop.x += prop.vx * dt;
        prop.z += prop.vz * dt;

        const surf = getPropSupportSurface(prop, t);
        const halfH = getPropHalfHeight(prop);

        if (surf.isWater) {
            const targetY = surf.height + halfH * 0.5;
            if (prop.y > targetY + 0.1) {
                // Falling into water
                prop.vy -= 18 * dt;
                prop.y += prop.vy * dt;
                prop.rotX += prop.vRotX * dt;
                prop.rotZ += prop.vRotZ * dt;
                prop.rotY += prop.vRotY * dt;
                if (prop.y <= targetY) {
                    if (!prop.floating) {
                        prop.floating = true;
                        spawnParticles(prop.x, surf.height, prop.z, 10, true);
                    }
                }
            } else {
                // Floating in water
                if (!prop.floating) {
                    prop.floating = true;
                    spawnParticles(prop.x, surf.height, prop.z, 8, true);
                }
                const diff = targetY - prop.y;
                prop.vy += diff * 22 * dt;
                prop.vy *= Math.exp(-3.5 * dt);
                prop.y += prop.vy * dt;

                prop.vx *= Math.exp(-2.5 * dt);
                prop.vz *= Math.exp(-2.5 * dt);
                prop.vRotY *= Math.exp(-2 * dt);
                prop.rotY += prop.vRotY * dt;

                prop.rotX += (Math.sin(t * 2.5 + prop.x * 2) * 0.15 - prop.rotX) * Math.min(1, 5 * dt);
                prop.rotZ += (Math.cos(t * 2.2 + prop.z * 2) * 0.15 - prop.rotZ) * Math.min(1, 5 * dt);
            }
        } else {
            // On solid ground (pier deck, Harbor green terrace, or shore)
            prop.floating = false;
            const targetGroundY = surf.height + halfH;

            if (prop.y > targetGroundY + 0.02) {
                // Falling in air
                prop.vy -= 18 * dt;
                prop.y += prop.vy * dt;
                prop.grounded = false;

                prop.rotX += prop.vRotX * dt;
                prop.rotY += prop.vRotY * dt;
                prop.rotZ += prop.vRotZ * dt;

                const postFallHalfH = getPropHalfHeight(prop);
                const base = prop.supportBase;
                const stackY = base && !prop.knockedOff && base.grounded && Math.abs(base.rotX) < 0.16 && Math.abs(base.rotZ) < 0.16
                    ? base.y + getPropHalfHeight(base) + postFallHalfH + 0.006
                    : null;

                if (stackY !== null && prop.y <= stackY + 0.02) {
                    prop.y = stackY;
                    prop.vy = 0;
                    prop.vx = 0;
                    prop.vz = 0;
                    prop.grounded = true;
                    prop.restingOn = base;
                    spawnParticles(prop.x, base.y + getPropHalfHeight(base), prop.z, 4, false);
                    continue;
                }

                const hardGroundY = surf.height + postFallHalfH;
                if (prop.y <= hardGroundY) {
                    prop.y = hardGroundY;
                    if (prop.vy < -2.0) {
                        prop.vy = -prop.vy * 0.25;
                        spawnParticles(prop.x, hardGroundY - postFallHalfH * 0.8, prop.z, 5, false);
                    } else {
                        prop.vy = 0;
                        prop.grounded = true;
                    }
                }
            } else {
                // Resting on ground
                prop.y = targetGroundY;
                prop.vy = 0;
                prop.grounded = true;

                prop.vx *= Math.exp(-4.4 * dt);
                prop.vz *= Math.exp(-4.4 * dt);
                if (Math.hypot(prop.vx, prop.vz) < 0.02) {
                    prop.vx = 0;
                    prop.vz = 0;
                }

                prop.vRotY *= Math.exp(-5 * dt);
                prop.rotY += prop.vRotY * dt;

                if (prop.isNameLetter) {
                    const ax = Math.abs(prop.rotX);
                    const az = Math.abs(prop.rotZ);
                    const tipX = ax >= az && (ax > 0.20 || Math.abs(prop.vRotX) > 2.2);
                    const tipZ = !tipX && (az > 0.20 || Math.abs(prop.vRotZ) > 2.2);
                    settleLetterAxis(prop, 'rotX', 'vRotX', 1, tipX, dt, surf.height);
                    settleLetterAxis(prop, 'rotZ', 'vRotZ', 1, tipZ, dt, surf.height);
                } else {
                    prop.vRotX *= Math.exp(-8 * dt);
                    prop.vRotZ *= Math.exp(-8 * dt);
                    prop.rotX += (0 - prop.rotX) * Math.min(1, 10 * dt);
                    prop.rotZ += (0 - prop.rotZ) * Math.min(1, 10 * dt);
                }

                // Re-enforce hard floor immediately after rotation so tilting never dips into ground
                const minGroundY = surf.height + getPropHalfHeight(prop);
                if (prop.y < minGroundY) prop.y = minGroundY;
            }
        }

        if (prop.y < -12 || Math.hypot(prop.x - prop.origX, prop.z - prop.origZ) > 100) {
            resetProps();
        }
    }

    // 3 & 4. Prop vs Prop & Static Obstacles (2 passes for solid non-overlapping separation)
    for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < dynamicProps.length; i++) {
            for (let j = i + 1; j < dynamicProps.length; j++) {
                const a = dynamicProps[i], b = dynamicProps[j];
                if (a.restingOn === b || b.restingOn === a) continue;

                const aHalfH = getPropHalfHeight(a), bHalfH = getPropHalfHeight(b);
                const aBot = a.y - aHalfH, aTop = a.y + aHalfH;
                const bBot = b.y - bHalfH, bTop = b.y + bHalfH;
                if (aBot > bTop || aTop < bBot) continue;

                const dx = b.x - a.x, dz = b.z - a.z;
                const dist = Math.hypot(dx, dz);
                const minDist = getPropRadius(a) + getPropRadius(b);
                if (dist < minDist && dist > 0.0001) {
                    const pen = minDist - dist;
                    const nx = dx / dist, nz = dz / dist;
                    const totalMass = a.mass + b.mass;
                    const aShare = b.mass / totalMass;
                    const bShare = a.mass / totalMass;

                    a.x -= nx * pen * aShare;
                    a.z -= nz * pen * aShare;
                    b.x += nx * pen * bShare;
                    b.z += nz * pen * bShare;

                    if (pass === 0) {
                        const relV = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
                        if (relV > 0) {
                            const imp = relV * 0.78;
                            a.vx -= imp * nx * aShare;
                            a.vz -= imp * nz * aShare;
                            b.vx += imp * nx * bShare;
                            b.vz += imp * nz * bShare;
                            a.vRotY += (Math.random() - 0.5) * 1.5;
                            b.vRotY += (Math.random() - 0.5) * 1.5;
                            if (b.isNameLetter && relV > 0.25) {
                                b.vRotX += nz * relV * 2.2;
                                b.vRotZ -= nx * relV * 2.2;
                            }
                            if (a.isNameLetter && relV > 0.25) {
                                a.vRotX -= nz * relV * 1.8;
                                a.vRotZ += nx * relV * 1.8;
                            }
                        }
                    }
                }
            }
        }

        for (const prop of dynamicProps) {
            if (prop.restingOn) continue;
            const pRad = getPropRadius(prop);
            const pushCircle = (sx, sz, sr) => {
                const dx = prop.x - sx, dz = prop.z - sz;
                const dist = Math.hypot(dx, dz);
                const minDist = pRad + sr;
                if (dist < minDist && dist > 0.0001) {
                    const pen = minDist - dist;
                    const nx = dx / dist, nz = dz / dist;
                    prop.x += nx * pen;
                    prop.z += nz * pen;
                    const dot = prop.vx * nx + prop.vz * nz;
                    if (dot < 0) {
                        prop.vx -= 1.3 * dot * nx;
                        prop.vz -= 1.3 * dot * nz;
                    }
                }
            };

            for (const s of SOLIDS) pushCircle(s.x, s.z, s.r);
            for (const d of islands) {
                if (Math.hypot(prop.x - d.x, prop.z - d.z) > d.radius + 2) continue;
                for (const s of d._solids || []) {
                    if (!s.h) pushCircle(d.x + s.x, d.z + s.z, s.r);
                }
            }

            // 4-sided push-out against Harbor house (box at x: -8..-4, z: -25.5..-22.5)
            const hx0 = -8.1 - pRad, hx1 = -3.9 + pRad;
            const hz0 = -25.6 - pRad, hz1 = -22.4 + pRad;
            if (prop.x > hx0 && prop.x < hx1 && prop.z > hz0 && prop.z < hz1) {
                const dl = prop.x - hx0, dr = hx1 - prop.x;
                const df = prop.z - hz0, db = hz1 - prop.z;
                const m = Math.min(dl, dr, df, db);
                if (m === dl) { prop.x = hx0; prop.vx = Math.min(0, prop.vx); }
                else if (m === dr) { prop.x = hx1; prop.vx = Math.max(0, prop.vx); }
                else if (m === df) { prop.z = hz0; prop.vz = Math.min(0, prop.vz); }
                else { prop.z = hz1; prop.vz = Math.max(0, prop.vz); }
            }
        }
    }

    // 5. Hard Ground Clamp + Update Meshes
    for (const prop of dynamicProps) {
        if (!prop.restingOn) {
            const hardSurf = getPropSupportSurface(prop, t);
            if (!hardSurf.isWater) {
                const hardMinY = hardSurf.height + getPropHalfHeight(prop) + 0.008;
                if (prop.y < hardMinY) {
                    prop.y = hardMinY;
                    if (prop.vy < 0) prop.vy = 0;
                    prop.grounded = true;
                }
            }
        }
        prop.mesh.position.set(prop.x, prop.y, prop.z);
        prop.mesh.rotation.set(prop.rotX, prop.rotY, prop.rotZ);
    }
}

function tryMove(dx, dz) {
    const p = manGroup.position;
    const nx = p.x + dx, nz = p.z + dz;
    const h = groundHeight(nx, nz);
    if (h === null || h > manY + 0.9) return;
    p.x = nx;
    p.z = nz;
}

function updateMan(dt) {
    const a = orbit.yaw; // camera direction (absolute while on foot)
    const f = (forward() ? 1 : 0) - (backward() ? 1 : 0);
    const s = (right() ? 1 : 0) - (left() ? 1 : 0);
    let mx = Math.sin(a) * f - Math.cos(a) * s;
    let mz = Math.cos(a) * f + Math.sin(a) * s;
    const len = Math.hypot(mx, mz);
    manMoving = len > 0.01;
    if (manMoving) {
        mx /= len; mz /= len;
        const sp = 4.2 * dt;
        tryMove(mx * sp, 0);
        tryMove(0, mz * sp);
        const face = Math.atan2(mx, mz);
        manGroup.rotation.y += wrapPI(face - manGroup.rotation.y) * Math.min(1, 12 * dt);
    }
    handlePlayerPropCollision(dt, mx, mz, manMoving);

    const p = manGroup.position;
    const gh = groundHeight(p.x, p.z);
    const groundY = gh === null ? manY : gh;
    if (manVy > 0 || manY > groundY + 0.02) {
        manVy -= 16 * dt;
        manY += manVy * dt;
        manGrounded = false;
        if (manY <= groundY) { manY = groundY; manVy = 0; manGrounded = true; }
    } else {
        manVy = 0;
        manGrounded = true;
        if (manY < groundY) manY = Math.min(groundY, manY + 7 * dt);
    }
    p.y = manY;
    airArms = !manGrounded;
}

// ---------- Game loop ----------
let camReady = false, errorShown = false;
const clock = new THREE.Clock();
const camTarget = new THREE.Vector3();

function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    try {
        // ---- Multi-Octave Ocean Waves with Whitecap Seafoam Crests ----
        const deepR = 0.07, deepG = 0.32, deepB = 0.65;    // Deep ocean blue in troughs
        const midR = 0.12, midG = 0.58, midB = 0.98;     // Tropical sapphire ocean body
        const crestR = 0.92, crestG = 0.98, crestB = 1.0;  // Foam whitecaps on wave crests

        for (let i = 0; i < wPos.count; i++) {
            const x = wPos.getX(i), z = wPos.getZ(i);
            const y = getWaveHeight(x, z, t);
            wPos.setY(i, y);

            // Dynamic wave coloring: Crests foam up white, troughs deepen
            const idx = i * 3;
            if (y > 0.42) {
                // Wave crest seafoam
                const f = Math.min(1.0, (y - 0.42) / 0.55);
                wColors[idx] = midR + (crestR - midR) * f;
                wColors[idx + 1] = midG + (crestG - midG) * f;
                wColors[idx + 2] = midB + (crestB - midB) * f;
            } else if (y < -0.25) {
                // Wave trough deep blue
                const d = Math.min(1.0, (-0.25 - y) / 0.65);
                wColors[idx] = midR + (deepR - midR) * d;
                wColors[idx + 1] = midG + (deepG - midG) * d;
                wColors[idx + 2] = midB + (deepB - midB) * d;
            } else {
                wColors[idx] = midR;
                wColors[idx + 1] = midG;
                wColors[idx + 2] = midB;
            }
        }
        wPos.needsUpdate = true;
        wGeo.attributes.color.needsUpdate = true;
        wGeo.computeVertexNormals();

        // Animate shoreline surf rings (waves washing up island shores)
        for (let s of shoreSurfs) {
            const p = (Math.sin(t * 1.8 + s.phase) + 1) * 0.5;
            s.mesh.scale.setScalar(s.baseRadius * (0.96 + p * 0.08));
            s.mesh.material.opacity = (1 - p) * 0.45;
            s.mesh.position.y = 0.06 + Math.sin(t * 1.4) * 0.03;
        }



        // ---- boat movement by state ----
        if (state === 'docked') {
            speed = 0;
            boat.position.x = BERTH.x + Math.sin(t * 0.9) * 0.03;
            boat.position.z = BERTH.z + Math.sin(t * 0.7) * 0.05;
            heading = BERTH.heading + Math.sin(t * 0.6) * 0.01;
        } else if (state === 'docking') {
            const k = 1 - Math.exp(-2.2 * dt);
            boat.position.x += (BERTH.x - boat.position.x) * k;
            boat.position.z += (BERTH.z - boat.position.z) * k;
            heading += wrapPI(BERTH.heading - heading) * k;
            speed = 0;
            if (
                Math.hypot(boat.position.x - BERTH.x, boat.position.z - BERTH.z) < 0.06 &&
                Math.abs(wrapPI(BERTH.heading - heading)) < 0.02
            ) {
                boat.position.x = BERTH.x;
                boat.position.z = BERTH.z;
                heading = BERTH.heading;
                state = 'docked';
                moorTarget = 1;
                camGoal = { ...DOCK_VIEW };
            }
        } else if (mode !== 'ship') {
            speed = 0; // ship waits while the explorer is ashore
        } else {
            const isFwd = forward();
            if (nitroBurstTimer > 0) nitroBurstTimer -= dt;

            // Unlimited high-speed nitro when double-tapped!
            const isBoosting = (nitroActive && isFwd) || nitroBurstTimer > 0;
            const maxSpeed = isBoosting ? 40 : 16;
            const accel = isBoosting ? 28 : 8;

            if (departTimer > 0) {
                departTimer -= dt;
                speed = Math.min(speed + 6 * dt, 7);
            } else if (isFwd || (isBoosting && speed > 5)) {
                speed = Math.min(speed + accel * dt, maxSpeed);
            } else if (backward()) {
                speed = Math.max(speed - 8 * dt, -5);
                nitroActive = false;
                nitroBurstTimer = 0;
            } else {
                speed *= 1 - (isBoosting ? 0.25 : 0.6) * dt;
            }

            const turn = departTimer > 0 ? 0 : (left() ? 1 : 0) - (right() ? 1 : 0);
            heading += turn * (isBoosting ? 1.4 : 1.2) * dt * Math.min(1, Math.abs(speed) / 4);

            boat.position.x += Math.sin(heading) * speed * dt;
            boat.position.z += Math.cos(heading) * speed * dt;
            boat.position.x = THREE.MathUtils.clamp(boat.position.x, -480, 480);
            boat.position.z = THREE.MathUtils.clamp(boat.position.z, -480, 480);
            resolveCollisions();
        }

        const isBoosting = ((nitroActive && forward()) || nitroBurstTimer > 0) && mode === 'ship' && state === 'sailing';
        updateNitroEffects(dt, isBoosting);

        // Dynamic pitch (bow lift out of sea) & bank (lean into turns at speed)
        const targetPitch = isBoosting ? -0.11 : 0;
        currentPitch += (targetPitch - currentPitch) * Math.min(1, 7 * dt);
        const turnInput = (left() ? 1 : 0) - (right() ? 1 : 0);
        const targetBank = (isBoosting ? 0.16 : 0.05) * turnInput;
        currentBank += (targetBank - currentBank) * Math.min(1, 6 * dt);

        // Sample actual ocean wave elevation & slope under the ship
        const boatWaveH = getWaveHeight(boat.position.x, boat.position.z, t);
        const bowSample = boat.localToWorld(_a.set(0, 0, 3.2));
        const sternSample = boat.localToWorld(_d.set(0, 0, -3.2));
        const bowWaveH = getWaveHeight(bowSample.x, bowSample.z, t);
        const sternWaveH = getWaveHeight(sternSample.x, sternSample.z, t);

        const starSample = boat.localToWorld(_deck.set(1.8, 0, 0));
        const portSample = boat.localToWorld(_a.set(-1.8, 0, 0));
        const starWaveH = getWaveHeight(starSample.x, starSample.z, t);
        const portWaveH = getWaveHeight(portSample.x, portSample.z, t);

        const wavePitch = (bowWaveH - sternWaveH) * 0.09;
        const waveRoll = (portWaveH - starWaveH) * 0.07;

        if (state === 'docked' || state === 'docking') {
            boat.position.y = 0.4 + Math.sin(t * 1.6) * 0.07;
            boat.rotation.set(Math.sin(t * 1.1) * 0.015, heading, Math.sin(t * 1.4) * 0.025);
        } else {
            // Galleon actively rides the ocean swell!
            const targetBoatY = 0.38 + boatWaveH * 0.72;
            boat.position.y += (targetBoatY - boat.position.y) * Math.min(1, 10 * dt);
            boat.rotation.set(
                wavePitch + currentPitch,
                heading,
                waveRoll + currentBank
            );
        }


        boat.updateMatrixWorld(true);
        flagPivot.rotation.y = Math.sin(t * 3) * 0.3;

        // ---- animated island scenery (lighthouse beam, crane, volcano, clock...) ----
        islandAnimators.forEach((fn) => fn(t));

        // ---- ropes + gangplank (fade in/out) ----
        const step = Math.min(Math.abs(moorTarget - moor), dt / 0.8);
        moor += Math.sign(moorTarget - moor) * step;
        ropes.forEach((r) => {
            r.mesh.visible = moor > 0.01;
            if (!r.mesh.visible) return;
            stretchRope(r.mesh, boat.localToWorld(_a.copy(r.cleat)), r.post);
            r.mesh.material.opacity = moor;
        });
        plankPivot.visible = moor > 0.01;
        plankPivot.rotation.z = -PLANK_ANGLE + (1 - moor) * 0.9;
        plankMat.opacity = moor;

        // ---- explorer ----
        if (mode === 'popping') updatePop(dt);
        else if (mode === 'onfoot') updateMan(dt);
        else if (mode === 'boarding') updateBoard(dt);
        if (mode !== 'ship') animateLimbs(dt);
        updateDynamicProps(dt, t);
        updateSeaCreatures(dt, t);
        updateParticles(dt);

        // ---- treasure chests ----
        chests.forEach((c) => {
            const near = mode === 'onfoot' && Math.hypot(manGroup.position.x - c.x, manGroup.position.z - c.z) < 2.4;
            c.open += ((near ? 1 : 0) - c.open) * Math.min(1, 5 * dt);
            c.pivot.rotation.x = -1.25 * c.open;
            c.glow.visible = c.open > 0.3;
            c.glow.scale.setScalar(1 + Math.sin(t * 6) * 0.15);
        });

        // ---- island info panel ----
        const onFoot = mode !== 'ship';
        const fp = onFoot ? manGroup.position : boat.position;
        let nearIsland = null;
        for (const d of islands) {
            if (Math.hypot(fp.x - d.x, fp.z - d.z) < d.radius + (onFoot ? 3 : 20)) nearIsland = d;
        }
        nearIsland ? showPanel(nearIsland) : hidePanel();

        // ---- on-screen prompts ----
        let spaceMsg = '', eMsg = '';
        if (mode === 'ship') {
            if (state === 'docked') spaceMsg = 'SPACE · Set sail ⛵';
            else if (state === 'sailing' && departTimer <= 0 && canDock()) spaceMsg = 'SPACE · Dock ⚓';
            if (canDisembark() && findLanding()) eMsg = 'E · Go ashore 🧍';
        } else if (mode === 'onfoot') {
            spaceMsg = 'SPACE · Jump';
            if (activeStudyProp && !hudDismissed) eMsg = `E · Study ${activeStudyProp.studyData.title} 📖`;
            else if (nearBoat()) eMsg = 'E · Board ship ⚓';
        }

        // Proximity detection for tech blocks to show study HUD
        let currentNearStudy = null;
        if (mode === 'onfoot') {
            let minDist = 3.2;
            for (const prop of dynamicProps) {
                if (prop.studyData) {
                    const dist = Math.hypot(manGroup.position.x - prop.x, manGroup.position.z - prop.z);
                    if (dist < minDist) {
                        minDist = dist;
                        currentNearStudy = prop;
                    }
                }
            }
        }
        if (currentNearStudy) {
            // Only auto-switch if Luffy physically walked to a DIFFERENT block
            if (lastNearStudyProp !== currentNearStudy) {
                lastNearStudyProp = currentNearStudy;
                if (lastDismissedPropId !== currentNearStudy.id) {
                    hudDismissed = false;
                }
                activeStudyProp = currentNearStudy;
                renderTechStudyHUD(currentNearStudy.studyData);
            }
            if (!hudDismissed) {
                techStudyHUD.style.display = 'block';
            }
        } else {
            // Player walked away from all study blocks
            const playerNearAnyProp = dynamicProps.some(
                (p) => p.studyData && Math.hypot(manGroup.position.x - p.x, manGroup.position.z - p.z) < 4.5
            );
            if (!playerNearAnyProp) {
                activeStudyProp = null;
                lastNearStudyProp = null;
                hudDismissed = false;
                lastDismissedPropId = null;
                techStudyHUD.style.display = 'none';
            }
        }
        setChip(spaceChip, spaceMsg);
        setChip(eChip, eMsg);

        // ---- Nitro HUD & Camera FOV kick ----
        const isBoostingNow = ((nitroActive && forward()) || nitroBurstTimer > 0) && mode === 'ship' && state === 'sailing';
        if (mode === 'ship' && state === 'sailing') {
            nitroHUD.style.display = 'flex';
            if (isBoostingNow) {
                nitroLabel.innerHTML = '🔥 <span style="color:#ff6b35;font-weight:900;letter-spacing:1px;">NITRO ACTIVE</span> <span style="color:#00f0ff;font-weight:bold;margin-left:4px;">' + Math.round(speed) + ' KTS</span>';
                nitroHUD.style.transform = 'scale(1.06)';
                nitroHUD.style.borderColor = '#ff6b35';
                nitroHUD.style.boxShadow = '0 0 25px rgba(255,107,53,0.8)';
            } else {
                nitroLabel.innerHTML = '⛵ <span style="color:#ffd166;">CRUISE: ' + Math.round(speed) + ' KTS</span> <span style="color:#8ab4f8;font-size:11px;margin-left:4px;">[Double-tap ↑ = NITRO]</span>';
                nitroHUD.style.transform = 'scale(1)';
                nitroHUD.style.borderColor = '#ffd166';
                nitroHUD.style.boxShadow = '0 4px 20px rgba(0,0,0,0.5)';
            }
        } else {
            nitroHUD.style.display = 'none';
        }

        // Camera FOV expansion during nitro for extreme sense of speed
        const targetFov = isBoostingNow ? 75 : 60;
        if (Math.abs(camera.fov - targetFov) > 0.1) {
            camera.fov += (targetFov - camera.fov) * Math.min(1, 5 * dt);
            camera.updateProjectionMatrix();
        }

        // ---- camera ----
        if (camGoal) {
            const k = 1 - Math.exp(-2.5 * dt);
            orbit.yaw += wrapPI(camGoal.yaw - orbit.yaw) * k;
            orbit.pitch += (camGoal.pitch - orbit.pitch) * k;
            orbit.dist += (camGoal.dist - orbit.dist) * k;
        }
        const manFocus = mode !== 'ship';
        const a = (manFocus ? 0 : heading) + orbit.yaw;
        const flat = Math.cos(orbit.pitch) * orbit.dist;
        const fx = manFocus ? manGroup.position.x : boat.position.x;
        const fz = manFocus ? manGroup.position.z : boat.position.z;
        const fy = manFocus ? manGroup.position.y + 0.5 : boat.position.y + 1.5;
        camTarget.set(
            fx - Math.sin(a) * flat,
            fy + Math.sin(orbit.pitch) * orbit.dist,
            fz - Math.cos(a) * flat
        );
        if (!camReady) { camera.position.copy(camTarget); camReady = true; }
        else camera.position.lerp(camTarget, 1 - Math.exp(-8 * dt));
        camera.lookAt(fx, manFocus ? fy : boat.position.y + 1.8, fz);
    } catch (err) {
        if (!errorShown) { console.error(err); toast('Error: ' + err.message); errorShown = true; }
    }

    renderer.render(scene, camera);
}
animate();

addEventListener('resize', () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
});