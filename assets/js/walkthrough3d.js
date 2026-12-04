import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ============================================================================
// MIT-WPU XR CoE — Interactive 3D Generated Floor Plan & Walkthrough Engine
// Real architectural circulation design: 1.8 m T-shaped Central XR Gallery
// Spine gives independent doorway access to EVERY zone (A–H) with zero
// pass-through rooms, full sightlines, and smooth First-Person / Guided Tour.
// ============================================================================

const SCENARIO_DIMS = {
  '300': {
    w: 20, d: 15, pcs: 6, desksCols: 3, desksRows: 3,
    areas: { A: 72, B: 62, C: 36, D: 27, E: 36, F: 20, G: 9, H: 8, CORRIDOR: 30 }
  },
  '400': {
    w: 25, d: 16, pcs: 5, desksCols: 4, desksRows: 3,
    areas: { A: 90, B: 75, C: 51, D: 42, E: 51, F: 25, G: 12, H: 10, CORRIDOR: 44 }
  },
  '500': {
    w: 25, d: 20, pcs: 4, desksCols: 4, desksRows: 4,
    areas: { A: 112, B: 96, C: 70, D: 54, E: 64, F: 30, G: 16, H: 10, CORRIDOR: 48 }
  }
};

const ZONE_COLORS = {
  A: 0x3b82b6,
  B: 0x3b965e,
  C: 0xd9863b,
  D: 0x7366ae,
  E: 0xc5a73d,
  F: 0xc94d33,
  G: 0x6f767e,
  H: 0x94784f
};

const ZONE_TITLES = {
  A: 'A · FREE-ROAM ARENA',
  B: 'B · XR/AI DEV STUDIO',
  C: 'C · CAPTURE / MOCAP',
  D: 'D · HAPTICS & SIM BAY',
  E: 'E · TEACHING ROOM',
  F: 'F · HOLOBOX SHOWCASE',
  G: 'G · IT / STORAGE',
  H: 'H · STAFF DESKS'
};

export function initWalkthrough3D(container, opts = {}) {
  const onZoneSelect = opts.onZoneSelect || (() => {});
  const onModeChange = opts.onModeChange || (() => {});

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x11151c);
  scene.fog = new THREE.FogExp2(0x11151c, 0.011);

  const width = container.clientWidth || 860;
  const height = container.clientHeight || 580;

  const camera = new THREE.PerspectiveCamera(46, width / height, 0.1, 160);
  camera.position.set(17, 16.5, 20);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.maxPolarAngle = Math.PI / 2 - 0.04;
  controls.minDistance = 2.2;
  controls.maxDistance = 46;
  controls.target.set(0, 0.6, 0.4);

  // Architectural Studio Lighting
  const hemiLight = new THREE.HemisphereLight(0xf6f2ea, 0x222938, 0.88);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfff7e8, 1.35);
  dirLight.position.set(16, 26, 18);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(2048, 2048);
  dirLight.shadow.camera.near = 2;
  dirLight.shadow.camera.far = 70;
  dirLight.shadow.camera.left = -22;
  dirLight.shadow.camera.right = 22;
  dirLight.shadow.camera.top = 22;
  dirLight.shadow.camera.bottom = -22;
  dirLight.shadow.bias = -0.0005;
  scene.add(dirLight);

  const rimLight = new THREE.DirectionalLight(0x88b4ff, 0.45);
  rimLight.position.set(-18, 12, -16);
  scene.add(rimLight);

  const gridHelper = new THREE.GridHelper(64, 64, 0x2c3444, 0x1d232e);
  gridHelper.position.y = -0.16;
  scene.add(gridHelper);

  let facilityGroup = new THREE.Group();
  let partitionGroup = new THREE.Group();
  let labelGroup = new THREE.Group();
  let clickableFloors = [];
  let animatedItems = [];
  let zoneCenters = {};
  let corridorMeta = {};
  let currentScenario = opts.scenario || '400';
  let showPartitions = true;
  let showLabels = true;
  let mode = 'orbit';

  let tween = null;
  let autoTourTimer = null;
  let autoTourActive = false;

  const keys = {};
  let walkYaw = 0;
  let walkPitch = 0;
  let isDraggingLook = false;
  let lastPointer = { x: 0, y: 0 };

  function makeScreenTexture(title, lines, bg = '#0f1722', accent = '#d6455d') {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 288;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 288);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    for (let x = 0; x < 512; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 288); ctx.stroke(); }
    for (let y = 0; y < 288; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke(); }
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 512, 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(title, 16, 22);
    ctx.fillStyle = '#e5ebf5';
    ctx.font = '600 18px sans-serif';
    lines.forEach((ln, i) => ctx.fillText(ln, 20, 74 + i * 32));
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeTunnelTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 288;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0d1520';
    ctx.fillRect(0, 0, 512, 288);
    const cx = 256, cy = 154;
    for (let i = 1; i <= 9; i++) {
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(92, 186, 240, 0.65)' : 'rgba(224, 178, 90, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, i * 24, Math.PI, 0, false);
      ctx.lineTo(cx + i * 24, 270);
      ctx.moveTo(cx - i * 24, cy);
      ctx.lineTo(cx - i * 24, 270);
      ctx.stroke();
    }
    ctx.fillStyle = '#7c152b';
    ctx.fillRect(0, 0, 512, 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px monospace';
    ctx.fillText('FLAGSHIP SEED DEMO · TUNNEL ENGINEERING VR TWIN', 16, 22);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeZoneSprite(labelText, subText, hexColor) {
    const canvas = document.createElement('canvas');
    canvas.width = 430;
    canvas.height = 110;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(16, 20, 27, 0.88)';
    ctx.fillRect(4, 4, 422, 102);
    ctx.fillStyle = '#' + hexColor.toString(16).padStart(6, '0');
    ctx.fillRect(4, 4, 10, 102);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, 422, 102);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 25px monospace';
    ctx.fillText(labelText, 28, 48);
    ctx.fillStyle = '#d7dbe3';
    ctx.font = '500 21px sans-serif';
    ctx.fillText(subText, 28, 84);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(3.7, 0.96, 1);
    return sprite;
  }

  const mats = {
    plinth: new THREE.MeshStandardMaterial({ color: 0x252b36, roughness: 0.85, metalness: 0.1 }),
    outerWall: new THREE.MeshStandardMaterial({ color: 0xe9e4da, roughness: 0.82, metalness: 0.04 }),
    crimsonBand: new THREE.MeshStandardMaterial({ color: 0x7c152b, roughness: 0.55, metalness: 0.15 }),
    corridorFloor: new THREE.MeshStandardMaterial({ color: 0xdad5ca, roughness: 0.72, metalness: 0.06 }),
    wayfinding: new THREE.MeshBasicMaterial({ color: 0x9e1b35 }),
    brassStrip: new THREE.MeshBasicMaterial({ color: 0xd9a441 }),
    doorThreshold: new THREE.MeshBasicMaterial({ color: 0xe0b25a }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0xaad4f5,
      transparent: true,
      opacity: 0.22,
      roughness: 0.12,
      metalness: 0.1,
      side: THREE.DoubleSide
    }),
    mullion: new THREE.MeshStandardMaterial({ color: 0x22262e, roughness: 0.4, metalness: 0.7 }),
    woodDesk: new THREE.MeshStandardMaterial({ color: 0xb99164, roughness: 0.7 }),
    darkDesk: new THREE.MeshStandardMaterial({ color: 0x2c323d, roughness: 0.5, metalness: 0.3 }),
    whiteFrame: new THREE.MeshStandardMaterial({ color: 0xf4f2ed, roughness: 0.35, metalness: 0.15 }),
    pcChassis: new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.35, metalness: 0.65 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x7d8594, roughness: 0.35, metalness: 0.8 }),
    chair: new THREE.MeshStandardMaterial({ color: 0x2c3340, roughness: 0.8 }),
    evaMat: new THREE.MeshStandardMaterial({ color: 0x3574a6, roughness: 0.9, metalness: 0.02 }),
    mocapFloor: new THREE.MeshStandardMaterial({ color: 0xd0833c, roughness: 0.85 })
  };

  function addBox(parent, w, h, d, x, y, z, material, cast = true) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function buildFacility(scKey) {
    scene.remove(facilityGroup);
    scene.remove(partitionGroup);
    scene.remove(labelGroup);

    facilityGroup = new THREE.Group();
    partitionGroup = new THREE.Group();
    labelGroup = new THREE.Group();
    clickableFloors = [];
    animatedItems = [];
    zoneCenters = {};

    const cfg = SCENARIO_DIMS[scKey] || SCENARIO_DIMS['400'];
    const W = cfg.w;
    const D = cfg.d;
    const sx = W / 25;
    const sz = D / 16;

    const X = (v) => v * sx;
    const Z = (v) => v * sz;

    // Central 1.8 m wide horizontal spine (scaled gently so always >= 1.6 m accessible)
    const corrHalf = Math.max(0.82, 0.9 * sz);
    const zNorthEnd = -corrHalf;     // ~ -0.9 in 400 m² (North studios A, C, D sit in [-D/2, zNorthEnd])
    const zSouthStart = corrHalf;    // ~ +0.9 in 400 m² (South studios G, H, E, B sit in [zSouthStart, +D/2])
    const zLobbyTop = Z(4.2);        // Zone F showcase sits in [zLobbyTop, +D/2]
    const xEntryLeft = X(-7.6);      // Vertical entry corridor connecting Zone F -> Central Spine
    const xEntryRight = X(-5.8);     // 1.8 m wide entry spine!
    const xEntryMid = (xEntryLeft + xEntryRight) / 2;

    corridorMeta = {
      zCenter: 0,
      zNorthEnd,
      zSouthStart,
      xEntryMid,
      xMin: -W / 2 + 0.6,
      xMax: W / 2 - 0.6,
      zLobbyTop
    };

    // Architectural Foundation Plinth
    addBox(facilityGroup, W + 1.0, 0.24, D + 1.0, 0, -0.12, 0, mats.plinth, false);

    // ========================================================================
    // CENTRAL T-SHAPED XR GALLERY CORRIDOR (1.8 m Wide — Zero Pass-Through!)
    // ========================================================================
    // 1. Main East-West Gallery Spine spanning full facility width
    addBox(facilityGroup, W - 0.2, 0.055, corrHalf * 2, 0, 0.028, 0, mats.corridorFloor, false);
    // 2. Entry Connector Spine (Zone F -> Main Gallery Spine)
    const entryLen = zLobbyTop - zSouthStart;
    addBox(facilityGroup, xEntryRight - xEntryLeft, 0.055, entryLen + 0.1, xEntryMid, 0.028, (zSouthStart + zLobbyTop) / 2, mats.corridorFloor, false);

    // Architectural Crimson + Brass Floor Wayfinding Strip along the T-Corridor
    addBox(facilityGroup, W - 1.4, 0.012, 0.14, 0, 0.062, 0, mats.wayfinding, false);
    addBox(facilityGroup, W - 1.4, 0.01, 0.26, 0, 0.058, 0, mats.brassStrip, false);
    addBox(facilityGroup, 0.14, 0.012, entryLen + 1.4, xEntryMid, 0.062, (0 + zLobbyTop) / 2 + 0.35, mats.wayfinding, false);
    addBox(facilityGroup, 0.26, 0.01, entryLen + 1.4, xEntryMid, 0.058, (0 + zLobbyTop) / 2 + 0.35, mats.brassStrip, false);

    // Floating Gallery Spine Label
    const spineLabel = makeZoneSprite('CENTRAL XR GALLERY SPINE', '1.8m Corridor · Direct Access to All 8 Zones', 0x7c152b);
    spineLabel.scale.set(4.6, 0.85, 1);
    spineLabel.position.set(X(1.5), 3.3, 0);
    labelGroup.add(spineLabel);

    // Define all 8 independent zones (NONE block another zone!)
    const zones = [
      // North of Central Spine
      { code: 'A', x1: X(-12.5), x2: X(-0.2), z1: -D / 2, z2: zNorthEnd },
      { code: 'C', x1: X(-0.2), x2: X(6.8), z1: -D / 2, z2: zNorthEnd },
      { code: 'D', x1: X(6.8), x2: X(12.5), z1: -D / 2, z2: zNorthEnd },
      // South-West (West of Entry Connector Spine)
      { code: 'G', x1: X(-12.5), x2: X(-9.9), z1: zSouthStart, z2: zLobbyTop },
      { code: 'H', x1: X(-9.9), x2: xEntryLeft, z1: zSouthStart, z2: zLobbyTop },
      // Entrance Showcase (South-West Corner, opens straight into Entry Spine)
      { code: 'F', x1: X(-12.5), x2: xEntryRight, z1: zLobbyTop, z2: D / 2 },
      // South-Center & South-East (East of Entry Connector Spine)
      { code: 'E', x1: xEntryRight, x2: X(1.6), z1: zSouthStart, z2: D / 2 },
      { code: 'B', x1: X(1.6), x2: X(12.5), z1: zSouthStart, z2: D / 2 }
    ];

    zones.forEach((z) => {
      const zw = z.x2 - z.x1;
      const zd = z.z2 - z.z1;
      const cx = (z.x1 + z.x2) / 2;
      const cz = (z.z1 + z.z2) / 2;
      zoneCenters[z.code] = { x: cx, z: cz, w: zw, d: zd, x1: z.x1, x2: z.x2, z1: z.z1, z2: z.z2 };

      const floorMat = new THREE.MeshStandardMaterial({
        color: ZONE_COLORS[z.code],
        roughness: 0.78,
        metalness: 0.05
      });
      floorMat.color.lerp(new THREE.Color(0xebe6dc), 0.52);

      const floor = new THREE.Mesh(new THREE.BoxGeometry(zw - 0.08, 0.05, zd - 0.08), floorMat);
      floor.position.set(cx, 0.025, cz);
      floor.receiveShadow = true;
      floor.userData = { zoneCode: z.code };
      facilityGroup.add(floor);
      clickableFloors.push(floor);

      const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(zw - 0.12, 0.06, zd - 0.12));
      const edgeMat = new THREE.LineBasicMaterial({ color: ZONE_COLORS[z.code], transparent: true, opacity: 0.85 });
      const edgeLines = new THREE.LineSegments(edgeGeo, edgeMat);
      edgeLines.position.set(cx, 0.052, cz);
      facilityGroup.add(edgeLines);

      const sprite = makeZoneSprite(ZONE_TITLES[z.code], `${cfg.areas[z.code]} m²`, ZONE_COLORS[z.code]);
      sprite.position.set(cx, 3.65, cz);
      labelGroup.add(sprite);
    });

    // Cutaway Perimeter Walls
    const wallH = 3.1;
    const t = 0.2;
    addBox(facilityGroup, W, wallH, t, 0, wallH / 2, -D / 2, mats.outerWall);
    addBox(facilityGroup, W, 0.18, t + 0.02, 0, wallH - 0.12, -D / 2, mats.crimsonBand, false);
    addBox(facilityGroup, t, wallH, D, -W / 2, wallH / 2, 0, mats.outerWall);
    addBox(facilityGroup, t, wallH, D, W / 2, wallH / 2, 0, mats.outerWall);

    // South wall with wide Main Entrance aligned cleanly with Zone F + Entry Spine
    const entX = xEntryMid - 1.1;
    const leftSegW = (entX - 1.3) - (-W / 2);
    if (leftSegW > 0.2) addBox(facilityGroup, leftSegW, 1.0, t, -W / 2 + leftSegW / 2, 0.5, D / 2, mats.outerWall);
    const rightSegStart = entX + 1.3;
    const rightSegW = W / 2 - rightSegStart;
    addBox(facilityGroup, rightSegW, 1.0, t, rightSegStart + rightSegW / 2, 0.5, D / 2, mats.outerWall);

    // Entrance Archway & Signboard
    addBox(facilityGroup, 0.18, 2.8, 0.3, entX - 1.35, 1.4, D / 2, mats.crimsonBand);
    addBox(facilityGroup, 0.18, 2.8, 0.3, entX + 1.35, 1.4, D / 2, mats.crimsonBand);
    addBox(facilityGroup, 3.1, 0.55, 0.34, entX, 2.95, D / 2, mats.crimsonBand);
    const signTex = makeScreenTexture('MIT-WPU · XR CENTRE OF EXCELLENCE', ['ENTRANCE · HOLOBOX & GALLERY SPINE'], '#580d1d', '#a67521');
    const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 0.46), new THREE.MeshBasicMaterial({ map: signTex }));
    signMesh.position.set(entX, 2.95, D / 2 + 0.18);
    facilityGroup.add(signMesh);

    // Glass Partition Builder with Highlighted Independent Doorway Thresholds
    function addGlassWall(x1, z1, x2, z2, doorCenterFrac = null, doorWidth = 1.6) {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const angle = Math.atan2(dz, dx);
      const gh = 2.65;

      const buildSeg = (start, end) => {
        const segLen = end - start;
        if (segLen < 0.2) return;
        const mid = (start + end) / 2;
        const px = x1 + (dx / len) * mid;
        const pz = z1 + (dz / len) * mid;

        const pane = new THREE.Mesh(new THREE.BoxGeometry(segLen, gh - 0.12, 0.05), mats.glass);
        pane.position.set(px, gh / 2, pz);
        pane.rotation.y = -angle;
        partitionGroup.add(pane);

        const topRail = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.07, 0.09), mats.mullion);
        topRail.position.set(px, gh, pz);
        topRail.rotation.y = -angle;
        partitionGroup.add(topRail);

        const botRail = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.1, 0.09), mats.mullion);
        botRail.position.set(px, 0.06, pz);
        botRail.rotation.y = -angle;
        partitionGroup.add(botRail);
      };

      if (doorCenterFrac !== null && doorWidth > 0 && len > doorWidth + 0.4) {
        const dc = len * doorCenterFrac;
        const dStart = Math.max(0.15, dc - doorWidth / 2);
        const dEnd = Math.min(len - 0.15, dc + doorWidth / 2);
        buildSeg(0, dStart);
        buildSeg(dEnd, len);

        // Door frame lintel + golden threshold marker on floor
        const dMid = (dStart + dEnd) / 2;
        const dpx = x1 + (dx / len) * dMid;
        const dpz = z1 + (dz / len) * dMid;
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(dEnd - dStart, 0.14, 0.12), mats.crimsonBand);
        lintel.position.set(dpx, gh - 0.03, dpz);
        lintel.rotation.y = -angle;
        partitionGroup.add(lintel);

        const thresh = new THREE.Mesh(new THREE.BoxGeometry(dEnd - dStart, 0.015, 0.22), mats.doorThreshold);
        thresh.position.set(dpx, 0.063, dpz);
        thresh.rotation.y = -angle;
        facilityGroup.add(thresh);
      } else {
        buildSeg(0, len);
      }
    }

    // --- NORTH CORRIDOR WALL (z = zNorthEnd) — Independent Doors to A, C, and D! ---
    addGlassWall(X(-12.5), zNorthEnd, X(-0.2), zNorthEnd, 0.56, 1.9);  // Door to Zone A (Free-Roam Arena)
    addGlassWall(X(-0.2), zNorthEnd, X(6.8), zNorthEnd, 0.48, 1.5);    // Door to Zone C (Capture / Mocap)
    addGlassWall(X(6.8), zNorthEnd, X(12.5), zNorthEnd, 0.45, 1.5);    // Door to Zone D (Haptics & Sim Bay — corner!)

    // Solid Acoustic Glass Dividers between North Studios (NO pass-through traffic!)
    addGlassWall(X(-0.2), -D / 2, X(-0.2), zNorthEnd, null, 0);        // A | C sealed acoustic wall
    addGlassWall(X(6.8), -D / 2, X(6.8), zNorthEnd, null, 0);          // C | D sealed acoustic wall

    // --- SOUTH CORRIDOR WALL (z = zSouthStart) — Independent Doors to G, E, and B! ---
    addGlassWall(X(-12.5), zSouthStart, X(-9.9), zSouthStart, 0.5, 1.15); // Door to Zone G (IT / Lending — corner!)
    addGlassWall(X(-9.9), zSouthStart, xEntryLeft, zSouthStart, null, 0); // Zone H north glass wall
    // Gap [xEntryLeft .. xEntryRight] is the OPEN 1.8m Entry Spine!
    addGlassWall(xEntryRight, zSouthStart, X(1.6), zSouthStart, 0.42, 1.6); // Door to Zone E (Teaching Room)
    addGlassWall(X(1.6), zSouthStart, X(12.5), zSouthStart, 0.35, 1.8);     // Door to Zone B (Dev Studio)

    // --- ENTRY SPINE WALLS & SOUTH DIVIDERS ---
    addGlassWall(X(-9.9), zSouthStart, X(-9.9), zLobbyTop, null, 0);         // G | H divider
    addGlassWall(xEntryLeft, zSouthStart, xEntryLeft, zLobbyTop, 0.55, 1.15); // Door to Zone H (Staff Desk off Entry Spine!)
    addGlassWall(xEntryRight, zSouthStart, xEntryRight, D / 2, null, 0);      // Entry Spine & Zone F | Zone E sealed!
    addGlassWall(X(1.6), zSouthStart, X(1.6), D / 2, null, 0);                // E | B sealed!
    addGlassWall(X(-12.5), zLobbyTop, xEntryLeft, zLobbyTop, null, 0);        // G/H | F wall (Zone F opens straight into Entry Spine!)

    // ========================================================================
    // ZONE F — HOLOBOX 86 SHOWCASE & RECEPTION
    // ========================================================================
    const zf = zoneCenters.F;
    const hbX = zf.x + zf.w * 0.22;
    const hbZ = zf.z + zf.d * 0.04;

    const holoGroup = new THREE.Group();
    holoGroup.position.set(hbX, 0.05, hbZ);
    addBox(holoGroup, 1.42, 0.22, 0.68, 0, 0.11, 0, mats.whiteFrame);
    addBox(holoGroup, 1.42, 0.16, 0.68, 0, 1.98, 0, mats.whiteFrame);
    addBox(holoGroup, 0.1, 1.72, 0.68, -0.66, 1.08, 0, mats.whiteFrame);
    addBox(holoGroup, 0.1, 1.72, 0.68, 0.66, 1.08, 0, mats.whiteFrame);
    addBox(holoGroup, 1.3, 1.72, 0.08, 0, 1.08, -0.3, mats.whiteFrame);
    const holoBack = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 1.7), new THREE.MeshBasicMaterial({ color: 0x16293d }));
    holoBack.position.set(0, 1.08, -0.24);
    holoGroup.add(holoBack);
    const holoGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(1.24, 1.72),
      new THREE.MeshPhysicalMaterial({ color: 0x8be4ff, transparent: true, opacity: 0.22, roughness: 0.05 })
    );
    holoGlass.position.set(0, 1.08, 0.33);
    holoGroup.add(holoGlass);

    const holoFig = new THREE.Group();
    holoFig.position.set(0, 0.28, 0);
    const holoMat = new THREE.MeshBasicMaterial({ color: 0x57e6ff, wireframe: true, transparent: true, opacity: 0.85 });
    const holoCoreMat = new THREE.MeshBasicMaterial({ color: 0xaaf5ff, transparent: true, opacity: 0.35 });
    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 1), holoMat);
    head.position.y = 1.38;
    holoFig.add(head);
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.68, 12), holoMat);
    torso.position.y = 0.86;
    holoFig.add(torso);
    const torsoCore = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, 0.64, 12), holoCoreMat);
    torsoCore.position.y = 0.86;
    holoFig.add(torsoCore);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.015, 8, 32), new THREE.MeshBasicMaterial({ color: 0xe0b25a }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.15;
    holoFig.add(ring);

    const holoLight = new THREE.PointLight(0x57e6ff, 1.8, 5.5);
    holoLight.position.set(0, 1.2, 0.45);
    holoGroup.add(holoLight);
    holoGroup.add(holoFig);
    facilityGroup.add(holoGroup);
    animatedItems.push({ type: 'holo', obj: holoFig, ring });

    // Reception desk + showcase PC
    addBox(facilityGroup, 1.5, 0.92, 0.62, zf.x - zf.w * 0.28, 0.48, zf.z + zf.d * 0.14, mats.woodDesk);
    addBox(facilityGroup, 0.24, 0.48, 0.45, hbX + 0.92, 0.29, hbZ, mats.pcChassis);

    // ========================================================================
    // ZONE A — IMMERSIVE FREE-ROAM ARENA
    // ========================================================================
    const za = zoneCenters.A;
    const matW = za.w * 0.78;
    const matD = za.d * 0.74;
    addBox(facilityGroup, matW, 0.03, matD, za.x - za.w * 0.04, 0.065, za.z, mats.evaMat, false);
    const boundGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(matW - 0.15, 0.04, matD - 0.15));
    const boundLine = new THREE.LineSegments(boundGeo, new THREE.LineBasicMaterial({ color: 0x8cd2ff }));
    boundLine.position.set(za.x - za.w * 0.04, 0.09, za.z);
    facilityGroup.add(boundLine);

    [[-1.6, -0.7, 0.5], [1.4, 0.8, -2.1]].forEach(([ox, oz, rot]) => {
      const user = new THREE.Group();
      user.position.set(za.x + ox * sx, 0.08, za.z + oz * sz);
      user.rotation.y = rot;
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.85, 6, 12), new THREE.MeshStandardMaterial({ color: 0x2c3648, roughness: 0.6 }));
      body.position.y = 0.72;
      body.castShadow = true;
      user.add(body);
      const uHead = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), new THREE.MeshStandardMaterial({ color: 0xd9c2a3 }));
      uHead.position.y = 1.48;
      user.add(uHead);
      addBox(user, 0.22, 0.11, 0.12, 0, 1.49, 0.11, mats.whiteFrame);
      const gRing = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.56, 24), new THREE.MeshBasicMaterial({ color: 0x57e6ff, side: THREE.DoubleSide, transparent: true, opacity: 0.55 }));
      gRing.rotation.x = -Math.PI / 2;
      gRing.position.y = 0.02;
      user.add(gRing);
      facilityGroup.add(user);
      animatedItems.push({ type: 'bob', obj: user, baseY: 0.08, phase: ox });
    });

    const tvX = za.x + za.w * 0.44;
    addBox(facilityGroup, 0.12, 1.15, 1.85, tvX, 1.65, za.z, mats.pcChassis);
    const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.02), new THREE.MeshBasicMaterial({ map: makeTunnelTexture() }));
    tvScreen.position.set(tvX - 0.07, 1.65, za.z);
    tvScreen.rotation.y = -Math.PI / 2;
    facilityGroup.add(tvScreen);

    // ========================================================================
    // ZONE B — XR & AI DEVELOPMENT STUDIO
    // ========================================================================
    const zb = zoneCenters.B;
    const omniverseTex = makeScreenTexture('NVIDIA OMNIVERSE / UNITY 6', ['RTX 5080 · OpenUSD Twin', 'Live MQTT / ROS 2 Stream'], '#111923', '#3b965e');
    const pcCount = cfg.pcs;
    const row1 = Math.ceil(pcCount / 2);
    const row2 = pcCount - row1;

    function placeWorkstation(wx, wz, is5080) {
      const g = new THREE.Group();
      g.position.set(wx, 0.05, wz);
      addBox(g, 1.6, 0.06, 0.8, 0, 0.74, 0, mats.darkDesk);
      addBox(g, 0.06, 0.74, 0.74, -0.74, 0.37, 0, mats.metal);
      addBox(g, 0.06, 0.74, 0.74, 0.74, 0.37, 0, mats.metal);
      addBox(g, 0.64, 0.38, 0.04, -0.1, 1.04, -0.2, mats.pcChassis);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.34), new THREE.MeshBasicMaterial({ map: omniverseTex }));
      scr.position.set(-0.1, 1.04, -0.175);
      g.add(scr);
      addBox(g, 0.24, 0.5, 0.46, 0.5, 1.02, -0.12, mats.pcChassis);
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.36, 0.03), new THREE.MeshBasicMaterial({ color: is5080 ? 0xe0b25a : 0x57e6ff }));
      led.position.set(0.39, 1.02, 0.11);
      g.add(led);
      addBox(g, 0.44, 0.08, 0.44, -0.05, 0.45, 0.52, mats.chair);
      addBox(g, 0.44, 0.5, 0.08, -0.05, 0.71, 0.72, mats.chair);
      facilityGroup.add(g);
    }

    for (let i = 0; i < row1; i++) {
      const fx = -0.3 + (row1 > 1 ? (i / (row1 - 1)) * 0.6 : 0);
      placeWorkstation(zb.x + zb.w * fx, zb.z - zb.d * 0.16, i < 3);
    }
    for (let i = 0; i < row2; i++) {
      const fx = -0.3 + (row2 > 1 ? (i / (row2 - 1)) * 0.6 : 0);
      placeWorkstation(zb.x + zb.w * fx, zb.z + zb.d * 0.22, false);
    }
    addBox(facilityGroup, 0.85, 1.55, 0.75, zb.x + zb.w * 0.42, 0.82, zb.z + zb.d * 0.34, mats.pcChassis);

    // ========================================================================
    // ZONE C — CAPTURE & MOTION-CAPTURE STUDIO
    // ========================================================================
    const zc = zoneCenters.C;
    addBox(facilityGroup, zc.w * 0.74, 0.03, zc.d * 0.64, zc.x, 0.065, zc.z + zc.d * 0.06, mats.mocapFloor, false);
    const bdZ = zc.z - zc.d * 0.38;
    addBox(facilityGroup, 2.6, 2.35, 0.08, zc.x - 0.5, 1.22, bdZ, mats.whiteFrame);
    addBox(facilityGroup, 1.5, 2.35, 0.08, zc.x + 1.65, 1.22, bdZ, new THREE.MeshStandardMaterial({ color: 0x26a65b, roughness: 0.9 }));

    [-1.7, 1.7].forEach((ox) => {
      const lx = zc.x + ox * sx;
      const lz = zc.z + zc.d * 0.24;
      addBox(facilityGroup, 0.06, 1.9, 0.06, lx, 0.98, lz, mats.metal);
      addBox(facilityGroup, 0.42, 0.36, 0.22, lx, 1.98, lz, mats.pcChassis);
      const lamp = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.3), new THREE.MeshBasicMaterial({ color: 0xfff8e6 }));
      lamp.position.set(lx, 1.98, lz - 0.12);
      lamp.rotation.y = Math.PI;
      facilityGroup.add(lamp);
    });

    const mocapFig = new THREE.Group();
    mocapFig.position.set(zc.x, 0.08, zc.z + 0.25);
    const suitMat = new THREE.MeshStandardMaterial({ color: 0x1a1e26, roughness: 0.7 });
    const mBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.82, 6, 10), suitMat);
    mBody.position.y = 0.72;
    mocapFig.add(mBody);
    const mHead = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 12), suitMat);
    mHead.position.y = 1.46;
    mocapFig.add(mHead);
    [[0, 1.15, 0.16], [-0.26, 1.05, 0], [0.26, 1.05, 0], [0, 0.75, 0.17], [-0.14, 0.35, 0.12], [0.14, 0.35, 0.12]].forEach(([mx, my, mz]) => {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffa733 }));
      dot.position.set(mx, my, mz);
      mocapFig.add(dot);
    });
    facilityGroup.add(mocapFig);
    animatedItems.push({ type: 'spin', obj: mocapFig });

    // ========================================================================
    // ZONE D — HAPTICS & SIMULATION BAY (Now directly reachable via Spine!)
    // ========================================================================
    const zd = zoneCenters.D;
    const rigX = zd.x - zd.w * 0.18;
    const rigZ = zd.z + zd.d * 0.15;
    addBox(facilityGroup, 1.1, 0.18, 1.7, rigX, 0.14, rigZ, mats.pcChassis);
    addBox(facilityGroup, 0.56, 0.75, 0.52, rigX, 0.62, rigZ + 0.42, mats.crimsonBand);
    addBox(facilityGroup, 0.9, 0.55, 0.08, rigX, 1.05, rigZ - 0.6, mats.pcChassis);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.028, 8, 20), mats.metal);
    wheel.position.set(rigX, 0.85, rigZ - 0.18);
    facilityGroup.add(wheel);
    addBox(facilityGroup, 1.2, 0.76, 0.68, zd.x + zd.w * 0.22, 0.42, zd.z - zd.d * 0.26, mats.darkDesk);
    addBox(facilityGroup, 1.2, 0.76, 0.68, zd.x + zd.w * 0.22, 0.42, zd.z + zd.d * 0.06, mats.darkDesk);

    // ========================================================================
    // ZONE E — CLASS-SIZE TEACHING ROOM (Quiet, isolated from corridor!)
    // ========================================================================
    const ze = zoneCenters.E;
    const ifpZ = ze.z + ze.d * 0.43; // Placed on South wall or North wall facing learners
    addBox(facilityGroup, 2.05, 1.2, 0.1, ze.x + 0.15, 1.65, ze.z - ze.d * 0.42, mats.pcChassis);
    const ifpScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.92, 1.08),
      new THREE.MeshBasicMaterial({
        map: makeScreenTexture('MIT-WPU MINOR: INTELLIGENT XR & DIGITAL TWINS', ['Module 1: Spatial Computing', 'Module 2: AI + Omniverse Twins', '18x Meta Quest 3S Class Fleet'], '#17202c', '#7c152b')
      })
    );
    ifpScreen.position.set(ze.x + 0.15, 1.65, ze.z - ze.d * 0.42 + 0.06);
    facilityGroup.add(ifpScreen);

    addBox(facilityGroup, 0.76, 1.06, 0.6, ze.x - ze.w * 0.36, 0.58, ze.z - ze.d * 0.32, new THREE.MeshStandardMaterial({ color: 0x8a541b, roughness: 0.6 }));

    const cols = cfg.desksCols;
    const rows = cfg.desksRows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const dx = ze.x - ze.w * 0.34 + (cols > 1 ? (c / (cols - 1)) * (ze.w * 0.68) : 0);
        const dz = ze.z - ze.d * 0.04 + (rows > 1 ? (r / (rows - 1)) * (ze.d * 0.4) : 0);
        addBox(facilityGroup, 1.0, 0.05, 0.5, dx, 0.72, dz, mats.woodDesk);
        addBox(facilityGroup, 0.05, 0.7, 0.46, dx - 0.44, 0.36, dz, mats.metal);
        addBox(facilityGroup, 0.05, 0.7, 0.46, dx + 0.44, 0.36, dz, mats.metal);
        addBox(facilityGroup, 0.18, 0.09, 0.11, dx, 0.79, dz, mats.whiteFrame);
      }
    }

    // ========================================================================
    // ZONE G (IT / STORAGE) & ZONE H (STAFF DESKS) + CEILING WI-FI 7 APs
    // ========================================================================
    const zg = zoneCenters.G;
    addBox(facilityGroup, 0.7, 2.05, Math.min(2.1, zg.d * 0.72), zg.x - zg.w * 0.25, 1.06, zg.z, mats.pcChassis);
    const rackLed = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.8, 0.05), new THREE.MeshBasicMaterial({ color: 0x4be38a }));
    rackLed.position.set(zg.x - zg.w * 0.25 + 0.36, 1.4, zg.z);
    facilityGroup.add(rackLed);

    const zh = zoneCenters.H;
    addBox(facilityGroup, Math.min(1.45, zh.w * 0.68), 0.74, 0.68, zh.x, 0.41, zh.z + zh.d * 0.14, mats.woodDesk);
    addBox(facilityGroup, 0.42, 0.5, 0.42, zh.x, 0.5, zh.z - zh.d * 0.16, mats.chair);

    ['A', 'B', 'C', 'E', 'F'].forEach((zcCode) => {
      const c = zoneCenters[zcCode];
      const ap = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.05, 16), mats.whiteFrame);
      ap.position.set(c.x, 2.95, c.z);
      facilityGroup.add(ap);
    });

    partitionGroup.visible = showPartitions;
    labelGroup.visible = showLabels;
    scene.add(facilityGroup);
    scene.add(partitionGroup);
    scene.add(labelGroup);
  }

  function getStopPose(stop) {
    const cfg = SCENARIO_DIMS[currentScenario] || SCENARIO_DIMS['400'];
    if (stop === 'overview') {
      return {
        pos: new THREE.Vector3(cfg.w * 0.68, 15.8, cfg.d * 1.15),
        target: new THREE.Vector3(0, 0.5, 0.4)
      };
    }
    if (stop === 'corridor') {
      // Dramatic eye-level architectural view straight down the 1.8m Central XR Gallery Spine!
      return {
        pos: new THREE.Vector3(corridorMeta.xEntryMid, 1.75, 0),
        target: new THREE.Vector3(cfg.w * 0.35, 1.5, 0)
      };
    }
    if (!zoneCenters[stop]) {
      return { pos: new THREE.Vector3(16, 15, 18), target: new THREE.Vector3(0, 0.5, 0) };
    }
    const c = zoneCenters[stop];
    if (mode === 'walk') {
      // Step right up to the zone's corridor doorway at eye level!
      const isNorth = ['A', 'C', 'D'].includes(stop);
      if (stop === 'F') {
        return {
          pos: new THREE.Vector3(corridorMeta.xEntryMid - 1.1, 1.65, cfg.d / 2 - 0.5),
          target: new THREE.Vector3(c.x + 0.6, 1.45, c.z)
        };
      }
      if (stop === 'H') {
        return {
          pos: new THREE.Vector3(corridorMeta.xEntryMid, 1.65, c.z),
          target: new THREE.Vector3(c.x, 1.35, c.z)
        };
      }
      return {
        pos: new THREE.Vector3(c.x, 1.65, isNorth ? 0.15 : -0.15),
        target: new THREE.Vector3(c.x, 1.35, c.z)
      };
    }

    const camOffset = {
      F: [2.2, 4.6, 5.2],
      A: [-3.5, 7.2, 6.2],
      B: [4.2, 6.8, 6.2],
      C: [0.5, 6.4, 6.0],
      D: [3.8, 5.8, 5.2],
      E: [-1.5, 6.2, 6.4],
      G: [-3.2, 5.2, 4.6],
      H: [-2.0, 5.0, 4.4]
    }[stop] || [3, 6, 6];

    return {
      pos: new THREE.Vector3(c.x + camOffset[0], camOffset[1], c.z + camOffset[2]),
      target: new THREE.Vector3(c.x, 0.9, c.z)
    };
  }

  function flyTo(stop) {
    const pose = getStopPose(stop);
    tween = {
      startPos: camera.position.clone(),
      endPos: pose.pos,
      startTarget: controls.target.clone(),
      endTarget: pose.target,
      t: 0,
      duration: 1.05
    };
    if (mode === 'walk' || stop === 'corridor') {
      const dir = pose.target.clone().sub(pose.pos).normalize();
      walkYaw = Math.atan2(-dir.x, -dir.z);
      walkPitch = Math.asin(Math.max(-0.5, Math.min(0.5, dir.y)));
    }
  }

  function setMode(newMode) {
    mode = newMode;
    controls.enabled = (mode === 'orbit');
    if (mode === 'walk') {
      // Spawn at the main Entrance facing the Holobox & looking straight down the Entry Spine
      const cfg = SCENARIO_DIMS[currentScenario];
      camera.position.set(corridorMeta.xEntryMid - 0.5, 1.65, cfg.d / 2 - 0.35);
      walkYaw = -0.08;
      walkPitch = -0.04;
      updateWalkLook();
    } else {
      flyTo('overview');
    }
    onModeChange(mode);
  }

  function updateWalkLook() {
    const lookDir = new THREE.Vector3(
      -Math.sin(walkYaw) * Math.cos(walkPitch),
      Math.sin(walkPitch),
      -Math.cos(walkYaw) * Math.cos(walkPitch)
    );
    controls.target.copy(camera.position).add(lookDir);
    camera.lookAt(controls.target);
  }

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let pointerDownPos = { x: 0, y: 0 };

  renderer.domElement.addEventListener('pointerdown', (e) => {
    pointerDownPos = { x: e.clientX, y: e.clientY };
    if (mode === 'walk') {
      isDraggingLook = true;
      lastPointer = { x: e.clientX, y: e.clientY };
    }
  });

  window.addEventListener('pointermove', (e) => {
    if (mode === 'walk' && isDraggingLook) {
      const dx = e.clientX - lastPointer.x;
      const dy = e.clientY - lastPointer.y;
      lastPointer = { x: e.clientX, y: e.clientY };
      walkYaw -= dx * 0.0045;
      walkPitch = Math.max(-0.6, Math.min(0.55, walkPitch - dy * 0.0038));
      updateWalkLook();
    }
  });

  window.addEventListener('pointerup', (e) => {
    isDraggingLook = false;
    const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
    if (moved < 6) {
      const rect = renderer.domElement.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) return;
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableFloors, false);
      if (hits.length > 0 && hits[0].object.userData.zoneCode) {
        onZoneSelect(hits[0].object.userData.zoneCode);
      }
    }
  });

  window.addEventListener('keydown', (e) => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    keys[e.code] = true;
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });

  // Corridor-aware Guided Auto-Tour
  const tourOrder = ['F', 'corridor', 'A', 'E', 'C', 'B', 'D', 'G', 'overview'];
  let tourIdx = 0;

  function toggleAutoTour(onStep) {
    if (autoTourActive) {
      clearInterval(autoTourTimer);
      autoTourActive = false;
      return false;
    }
    autoTourActive = true;
    tourIdx = 0;
    const advance = () => {
      const stop = tourOrder[tourIdx % tourOrder.length];
      flyTo(stop);
      if (onStep) onStep(stop);
      tourIdx++;
    };
    advance();
    autoTourTimer = setInterval(advance, 4000);
    return true;
  }

  function resize() {
    const nw = container.clientWidth || 860;
    const nh = container.clientHeight || 580;
    if (nw <= 0 || nh <= 0) return;
    camera.aspect = nw / nh;
    camera.updateProjectionMatrix();
    renderer.setSize(nw, nh);
  }
  window.addEventListener('resize', resize);

  buildFacility(currentScenario);

  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.getElapsedTime();

    if (tween) {
      tween.t += dt / tween.duration;
      const k = Math.min(1, tween.t);
      const ease = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      camera.position.lerpVectors(tween.startPos, tween.endPos, ease);
      controls.target.lerpVectors(tween.startTarget, tween.endTarget, ease);
      if (mode === 'walk') camera.lookAt(controls.target);
      if (k >= 1) tween = null;
    }

    if (mode === 'walk' && !tween) {
      const speed = 4.5 * dt;
      const forward = new THREE.Vector3(-Math.sin(walkYaw), 0, -Math.cos(walkYaw));
      const right = new THREE.Vector3(Math.cos(walkYaw), 0, -Math.sin(walkYaw));
      let moved = false;
      if (keys.KeyW || keys.ArrowUp) { camera.position.addScaledVector(forward, speed); moved = true; }
      if (keys.KeyS || keys.ArrowDown) { camera.position.addScaledVector(forward, -speed); moved = true; }
      if (keys.KeyD || keys.ArrowRight) { camera.position.addScaledVector(right, speed); moved = true; }
      if (keys.KeyA || keys.ArrowLeft) { camera.position.addScaledVector(right, -speed); moved = true; }
      if (moved) {
        const cfg = SCENARIO_DIMS[currentScenario];
        camera.position.x = Math.max(-cfg.w / 2 + 0.5, Math.min(cfg.w / 2 - 0.5, camera.position.x));
        camera.position.z = Math.max(-cfg.d / 2 + 0.5, Math.min(cfg.d / 2 + 1.2, camera.position.z));
        camera.position.y = 1.65;
        updateWalkLook();
      }
    } else {
      controls.update();
    }

    animatedItems.forEach((it) => {
      if (it.type === 'holo') {
        it.obj.rotation.y = elapsed * 0.7;
        it.obj.position.y = 0.28 + Math.sin(elapsed * 2.2) * 0.04;
        it.ring.rotation.z = elapsed * 1.4;
      } else if (it.type === 'bob') {
        it.obj.position.y = it.baseY + Math.sin(elapsed * 1.8 + it.phase) * 0.03;
      } else if (it.type === 'spin') {
        it.obj.rotation.y = Math.sin(elapsed * 0.9) * 0.65;
      }
    });

    renderer.render(scene, camera);
  }
  animate();

  return {
    setScenario(scKey) {
      currentScenario = scKey;
      buildFacility(scKey);
      flyTo('overview');
    },
    setMode,
    flyTo,
    toggleAutoTour,
    togglePartitions() {
      showPartitions = !showPartitions;
      partitionGroup.visible = showPartitions;
      return showPartitions;
    },
    toggleLabels() {
      showLabels = !showLabels;
      labelGroup.visible = showLabels;
      return showLabels;
    },
    resize
  };
}
