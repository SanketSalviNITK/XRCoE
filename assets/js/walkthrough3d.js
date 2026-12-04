import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ============================================================================
// MIT-WPU XR CoE — Interactive 3D Generated Floor Plan & Walkthrough Engine
// Parametric architectural layout faithfully matching 300 / 400 / 500 m² plans
// with Orbit, First-Person Walk (WASD + look), Guided Auto-Tour & Raycasting.
// ============================================================================

const SCENARIO_DIMS = {
  '300': { w: 20, d: 15, pcs: 6, desksCols: 3, desksRows: 3, areas: { A: 80, B: 70, C: 40, D: 30, E: 40, F: 20, G: 10, H: 10 } },
  '400': { w: 25, d: 16, pcs: 5, desksCols: 4, desksRows: 3, areas: { A: 100, B: 90, C: 60, D: 45, E: 55, F: 25, G: 15, H: 10 } },
  '500': { w: 25, d: 20, pcs: 4, desksCols: 4, desksRows: 4, areas: { A: 120, B: 110, C: 80, D: 60, E: 70, F: 30, G: 20, H: 10 } }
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

  // Scene & Renderer
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x11151c);
  scene.fog = new THREE.FogExp2(0x11151c, 0.0115);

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

  // OrbitControls
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.maxPolarAngle = Math.PI / 2 - 0.04;
  controls.minDistance = 2.5;
  controls.maxDistance = 46;
  controls.target.set(0, 0.6, 0.5);

  // Architectural Studio Lighting
  const hemiLight = new THREE.HemisphereLight(0xf6f2ea, 0x222938, 0.85);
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

  // Subtle architectural ground grid outside the plinth
  const gridHelper = new THREE.GridHelper(64, 64, 0x2c3444, 0x1d232e);
  gridHelper.position.y = -0.16;
  scene.add(gridHelper);

  // Root groups for rebuilding on scenario change
  let facilityGroup = new THREE.Group();
  let partitionGroup = new THREE.Group();
  let labelGroup = new THREE.Group();
  let clickableFloors = [];
  let animatedItems = [];
  let zoneCenters = {};
  let currentScenario = opts.scenario || '400';
  let showPartitions = true;
  let showLabels = true;
  let mode = 'orbit'; // 'orbit' | 'walk'

  // Camera Tweening state
  let tween = null;
  let autoTourTimer = null;
  let autoTourActive = false;

  // First-person Walk controls state
  const keys = {};
  let walkYaw = 0;
  let walkPitch = 0;
  let isDraggingLook = false;
  let lastPointer = { x: 0, y: 0 };

  // Helpers for dynamic canvas textures
  function makeScreenTexture(title, lines, bg = '#0f1722', accent = '#d6455d') {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 288;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 288);

    // Subtle grid
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x < 512; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 288); ctx.stroke();
    }
    for (let y = 0; y < 288; y += 32) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
    }

    // Top bar
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 512, 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(title, 16, 22);

    // Content lines
    ctx.fillStyle = '#e5ebf5';
    ctx.font = '600 18px sans-serif';
    lines.forEach((ln, i) => {
      ctx.fillText(ln, 20, 74 + i * 32);
    });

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

    // Concentric glowing tunnel rings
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
    canvas.width = 420;
    canvas.height = 110;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = 'rgba(16, 20, 27, 0.88)';
    ctx.fillRect(4, 4, 412, 102);

    ctx.fillStyle = '#' + hexColor.toString(16).padStart(6, '0');
    ctx.fillRect(4, 4, 10, 102);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, 412, 102);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px monospace';
    ctx.fillText(labelText, 28, 48);

    ctx.fillStyle = '#d7dbe3';
    ctx.font = '500 22px sans-serif';
    ctx.fillText(subText, 28, 84);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(3.8, 1.0, 1);
    return sprite;
  }

  // Materials library
  const mats = {
    plinth: new THREE.MeshStandardMaterial({ color: 0x252b36, roughness: 0.85, metalness: 0.1 }),
    outerWall: new THREE.MeshStandardMaterial({ color: 0xe9e4da, roughness: 0.82, metalness: 0.04 }),
    crimsonBand: new THREE.MeshStandardMaterial({ color: 0x7c152b, roughness: 0.55, metalness: 0.15 }),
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

  // Build full parametric 3D facility for selected scenario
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

    // Coordinate mapping helper from 25x16 base plan (x in [-12.5, 12.5], z in [-8, 8])
    const X = (v) => v * sx;
    const Z = (v) => v * sz;
    const Sx = (v) => v * sx;
    const Sz = (v) => v * sz;

    // Architectural Foundation Plinth
    addBox(facilityGroup, W + 1.0, 0.24, D + 1.0, 0, -0.12, 0, mats.plinth, false);

    // Define exact 8 zone rectangles matching layout-400-2d.png
    const zones = [
      { code: 'A', x1: X(-12.5), x2: X(-0.3), z1: Z(-8.0), z2: Z(0.2) },
      { code: 'C', x1: X(-0.3), x2: X(7.0), z1: Z(-8.0), z2: Z(0.2) },
      { code: 'D', x1: X(7.0), x2: X(12.5), z1: Z(-8.0), z2: Z(0.2) },
      { code: 'G', x1: X(-12.5), x2: X(-8.7), z1: Z(0.2), z2: Z(4.1) },
      { code: 'H', x1: X(-8.7), x2: X(-6.1), z1: Z(0.2), z2: Z(4.1) },
      { code: 'F', x1: X(-12.5), x2: X(-6.1), z1: Z(4.1), z2: Z(8.0) },
      { code: 'E', x1: X(-6.1), x2: X(1.0), z1: Z(0.2), z2: Z(8.0) },
      { code: 'B', x1: X(1.0), x2: X(12.5), z1: Z(0.2), z2: Z(8.0) }
    ];

    zones.forEach((z) => {
      const zw = z.x2 - z.x1;
      const zd = z.z2 - z.z1;
      const cx = (z.x1 + z.x2) / 2;
      const cz = (z.z1 + z.z2) / 2;
      zoneCenters[z.code] = { x: cx, z: cz, w: zw, d: zd };

      const floorMat = new THREE.MeshStandardMaterial({
        color: ZONE_COLORS[z.code],
        roughness: 0.78,
        metalness: 0.05
      });
      // Subtle desaturation blend toward architectural flooring
      floorMat.color.lerp(new THREE.Color(0xebe6dc), 0.52);

      const floor = new THREE.Mesh(new THREE.BoxGeometry(zw - 0.08, 0.05, zd - 0.08), floorMat);
      floor.position.set(cx, 0.025, cz);
      floor.receiveShadow = true;
      floor.userData = { zoneCode: z.code };
      facilityGroup.add(floor);
      clickableFloors.push(floor);

      // Subtle colored perimeter trim line per zone
      const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(zw - 0.12, 0.06, zd - 0.12));
      const edgeMat = new THREE.LineBasicMaterial({ color: ZONE_COLORS[z.code], transparent: true, opacity: 0.8 });
      const edgeLines = new THREE.LineSegments(edgeGeo, edgeMat);
      edgeLines.position.set(cx, 0.05, cz);
      facilityGroup.add(edgeLines);

      // Floating Sprite Label
      const sprite = makeZoneSprite(ZONE_TITLES[z.code], `${cfg.areas[z.code]} m²`, ZONE_COLORS[z.code]);
      sprite.position.set(cx, 3.65, cz);
      labelGroup.add(sprite);
    });

    // Cutaway Architectural Perimeter Walls (North, West, East full height; South low cutaway + Entrance portal)
    const wallH = 3.1;
    const t = 0.2;
    // North wall (back)
    addBox(facilityGroup, W, wallH, t, 0, wallH / 2, -D / 2, mats.outerWall);
    addBox(facilityGroup, W, 0.18, t + 0.02, 0, wallH - 0.12, -D / 2, mats.crimsonBand, false);
    // West wall (left)
    addBox(facilityGroup, t, wallH, D, -W / 2, wallH / 2, 0, mats.outerWall);
    // East wall (right)
    addBox(facilityGroup, t, wallH, D, W / 2, wallH / 2, 0, mats.outerWall);
    // South wall (front cutaway with open Entrance in Zone F)
    const entX = zoneCenters.F.x;
    const leftSegEnd = entX - 1.3;
    const leftSegW = leftSegEnd - (-W / 2);
    if (leftSegW > 0.2) {
      addBox(facilityGroup, leftSegW, 1.0, t, -W / 2 + leftSegW / 2, 0.5, D / 2, mats.outerWall);
    }
    const rightSegStart = entX + 1.3;
    const rightSegW = W / 2 - rightSegStart;
    addBox(facilityGroup, rightSegW, 1.0, t, rightSegStart + rightSegW / 2, 0.5, D / 2, mats.outerWall);

    // Entrance Archway Portal Frame + MIT-WPU Signboard
    addBox(facilityGroup, 0.18, 2.8, 0.3, entX - 1.35, 1.4, D / 2, mats.crimsonBand);
    addBox(facilityGroup, 0.18, 2.8, 0.3, entX + 1.35, 1.4, D / 2, mats.crimsonBand);
    addBox(facilityGroup, 3.0, 0.55, 0.34, entX, 2.95, D / 2, mats.crimsonBand);
    const signTex = makeScreenTexture('MIT-WPU · XR CENTRE OF EXCELLENCE', ['ENTRANCE · HOLOBOX SHOWCASE'], '#580d1d', '#a67521');
    const signMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.8, 0.46),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    signMesh.position.set(entX, 2.95, D / 2 + 0.18);
    facilityGroup.add(signMesh);

    // Frosted Glass Interior Partitions (with doorway openings!)
    function addGlassWall(x1, z1, x2, z2, doorCenterFrac = 0.5, doorWidth = 1.6) {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      const angle = Math.atan2(dz, dx);
      const gh = 2.65;

      const buildSeg = (start, end) => {
        const segLen = end - start;
        if (segLen < 0.25) return;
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

      if (doorWidth > 0 && len > doorWidth + 0.8) {
        const dc = len * doorCenterFrac;
        buildSeg(0, dc - doorWidth / 2);
        buildSeg(dc + doorWidth / 2, len);
      } else {
        buildSeg(0, len);
      }
    }

    // Main horizontal corridor wall separating North (A/C/D) and South (G/H/E/B)
    addGlassWall(X(-12.5), Z(0.2), X(-0.3), Z(0.2), 0.78, 1.8); // A -> E/H
    addGlassWall(X(-0.3), Z(0.2), X(7.0), Z(0.2), 0.5, 1.8);   // C -> B/E
    addGlassWall(X(7.0), Z(0.2), X(12.5), Z(0.2), 0.5, 1.6);   // D -> B
    // Vertical partitions
    addGlassWall(X(-0.3), Z(-8.0), X(-0.3), Z(0.2), 0.65, 1.5); // A | C
    addGlassWall(X(7.0), Z(-8.0), X(7.0), Z(0.2), 0.65, 1.5);   // C | D
    addGlassWall(X(-6.1), Z(0.2), X(-6.1), Z(8.0), 0.72, 1.8);  // F/H | E
    addGlassWall(X(1.0), Z(0.2), X(1.0), Z(8.0), 0.35, 1.8);    // E | B
    addGlassWall(X(-12.5), Z(4.1), X(-6.1), Z(4.1), 0.72, 1.3); // G/H | F
    addGlassWall(X(-8.7), Z(0.2), X(-8.7), Z(4.1), 0.5, 1.1);   // G | H

    // ========================================================================
    // ZONE F — HOLOBOX 86 SHOWCASE & RECEPTION (Entrance Anchor)
    // ========================================================================
    const zf = zoneCenters.F;
    const hbX = zf.x + zf.w * 0.24;
    const hbZ = zf.z + zf.d * 0.05;

    // Holobox 86 exact scale: 1.40 m W x 2.06 m H x 0.65 m D
    const holoGroup = new THREE.Group();
    holoGroup.position.set(hbX, 0.05, hbZ);
    // Cabinet shell (white back/top/base/sides)
    addBox(holoGroup, 1.42, 0.22, 0.68, 0, 0.11, 0, mats.whiteFrame);
    addBox(holoGroup, 1.42, 0.16, 0.68, 0, 1.98, 0, mats.whiteFrame);
    addBox(holoGroup, 0.1, 1.72, 0.68, -0.66, 1.08, 0, mats.whiteFrame);
    addBox(holoGroup, 0.1, 1.72, 0.68, 0.66, 1.08, 0, mats.whiteFrame);
    addBox(holoGroup, 1.3, 1.72, 0.08, 0, 1.08, -0.3, mats.whiteFrame);
    // Glowing inner studio light backdrop
    const holoBack = new THREE.Mesh(
      new THREE.PlaneGeometry(1.22, 1.7),
      new THREE.MeshBasicMaterial({ color: 0x16293d })
    );
    holoBack.position.set(0, 1.08, -0.24);
    holoGroup.add(holoBack);
    // Front transparent glass
    const holoGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(1.24, 1.72),
      new THREE.MeshPhysicalMaterial({ color: 0x8be4ff, transparent: true, opacity: 0.22, roughness: 0.05 })
    );
    holoGlass.position.set(0, 1.08, 0.33);
    holoGroup.add(holoGlass);

    // Animated Holographic Presenter Figure + Rings inside Holobox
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

    // Reception desk + showcase PC in Zone F
    addBox(facilityGroup, 1.6, 0.92, 0.65, zf.x - zf.w * 0.26, 0.48, zf.z + zf.d * 0.18, mats.woodDesk);
    addBox(facilityGroup, 0.24, 0.48, 0.45, hbX + 0.95, 0.29, hbZ, mats.pcChassis); // Dedicated RTX 5070 Ti showcase PC

    // ========================================================================
    // ZONE A — IMMERSIVE FREE-ROAM ARENA (EVA Mats + 75" Tunnel VR TV)
    // ========================================================================
    const za = zoneCenters.A;
    const matW = za.w * 0.78;
    const matD = za.d * 0.76;
    addBox(facilityGroup, matW, 0.03, matD, za.x - za.w * 0.04, 0.065, za.z, mats.evaMat, false);

    // Subtle EVA safety boundary ring
    const boundGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(matW - 0.15, 0.04, matD - 0.15));
    const boundLine = new THREE.LineSegments(boundGeo, new THREE.LineBasicMaterial({ color: 0x8cd2ff }));
    boundLine.position.set(za.x - za.w * 0.04, 0.09, za.z);
    facilityGroup.add(boundLine);

    // Two stylized VR users in the arena
    [[-1.6, -0.8, 0.5], [1.4, 1.0, -2.1]].forEach(([ox, oz, rot]) => {
      const user = new THREE.Group();
      user.position.set(za.x + ox * sx, 0.08, za.z + oz * sz);
      user.rotation.y = rot;
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2c3648, roughness: 0.6 });
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.85, 6, 12), bodyMat);
      body.position.y = 0.72;
      body.castShadow = true;
      user.add(body);
      const uHead = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), new THREE.MeshStandardMaterial({ color: 0xd9c2a3 }));
      uHead.position.y = 1.48;
      user.add(uHead);
      // Quest 3 visor
      addBox(user, 0.22, 0.11, 0.12, 0, 1.49, 0.11, mats.whiteFrame);
      const gRing = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.56, 24), new THREE.MeshBasicMaterial({ color: 0x57e6ff, side: THREE.DoubleSide, transparent: true, opacity: 0.55 }));
      gRing.rotation.x = -Math.PI / 2;
      gRing.position.y = 0.02;
      user.add(gRing);
      facilityGroup.add(user);
      animatedItems.push({ type: 'bob', obj: user, baseY: 0.08, phase: ox });
    });

    // 75" Spectator 4K TV mounted near right edge of Arena displaying Tunnel VR demo
    const tvX = za.x + za.w * 0.44;
    addBox(facilityGroup, 0.12, 1.15, 1.85, tvX, 1.65, za.z, mats.pcChassis);
    const tvScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.75, 1.02),
      new THREE.MeshBasicMaterial({ map: makeTunnelTexture() })
    );
    tvScreen.position.set(tvX - 0.07, 1.65, za.z);
    tvScreen.rotation.y = -Math.PI / 2;
    facilityGroup.add(tvScreen);

    // ========================================================================
    // ZONE B — XR & AI DEVELOPMENT STUDIO (RTX 5080 / 5070 Ti Workstations)
    // ========================================================================
    const zb = zoneCenters.B;
    const omniverseTex = makeScreenTexture('NVIDIA OMNIVERSE / UNITY 6', ['RTX 5080 · OpenUSD Twin', 'Live MQTT / ROS 2 Stream'], '#111923', '#3b965e');
    const pcCount = cfg.pcs;
    const row1 = Math.ceil(pcCount / 2);
    const row2 = pcCount - row1;

    function placeWorkstation(wx, wz, is5080) {
      const g = new THREE.Group();
      g.position.set(wx, 0.05, wz);
      addBox(g, 1.65, 0.06, 0.82, 0, 0.74, 0, mats.darkDesk);
      addBox(g, 0.06, 0.74, 0.76, -0.76, 0.37, 0, mats.metal);
      addBox(g, 0.06, 0.74, 0.76, 0.76, 0.37, 0, mats.metal);
      // 27" 4K Monitor
      addBox(g, 0.66, 0.4, 0.04, -0.1, 1.05, -0.2, mats.pcChassis);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.36), new THREE.MeshBasicMaterial({ map: omniverseTex }));
      scr.position.set(-0.1, 1.05, -0.175);
      g.add(scr);
      // RTX Tower PC with glowing accent strip
      addBox(g, 0.24, 0.5, 0.46, 0.52, 1.02, -0.12, mats.pcChassis);
      const led = new THREE.Mesh(
        new THREE.BoxGeometry(0.03, 0.36, 0.03),
        new THREE.MeshBasicMaterial({ color: is5080 ? 0xe0b25a : 0x57e6ff })
      );
      led.position.set(0.41, 1.02, 0.11);
      g.add(led);
      // Ergonomic chair
      addBox(g, 0.46, 0.08, 0.46, -0.05, 0.45, 0.55, mats.chair);
      addBox(g, 0.46, 0.52, 0.08, -0.05, 0.72, 0.76, mats.chair);
      facilityGroup.add(g);
    }

    for (let i = 0; i < row1; i++) {
      const fx = -0.32 + (row1 > 1 ? (i / (row1 - 1)) * 0.64 : 0);
      placeWorkstation(zb.x + zb.w * fx, zb.z - zb.d * 0.18, i < 3);
    }
    for (let i = 0; i < row2; i++) {
      const fx = -0.32 + (row2 > 1 ? (i / (row2 - 1)) * 0.64 : 0);
      placeWorkstation(zb.x + zb.w * fx, zb.z + zb.d * 0.22, false);
    }

    // NAS / UPS Rack in bottom-right corner of Zone B
    addBox(facilityGroup, 0.85, 1.55, 0.75, zb.x + zb.w * 0.41, 0.82, zb.z + zb.d * 0.35, mats.pcChassis);

    // ========================================================================
    // ZONE C — CAPTURE & MOTION-CAPTURE STUDIO
    // ========================================================================
    const zc = zoneCenters.C;
    addBox(facilityGroup, zc.w * 0.74, 0.03, zc.d * 0.68, zc.x, 0.065, zc.z + zc.d * 0.06, mats.mocapFloor, false);

    // White + Green Backdrop Stand on North wall of Zone C (for Holobox capture & VFX)
    const bdZ = zc.z - zc.d * 0.38;
    addBox(facilityGroup, 2.8, 2.35, 0.08, zc.x - 0.5, 1.22, bdZ, mats.whiteFrame);
    addBox(facilityGroup, 1.6, 2.35, 0.08, zc.x + 1.85, 1.22, bdZ, new THREE.MeshStandardMaterial({ color: 0x26a65b, roughness: 0.9 }));

    // 2x Godox LED Studio Lights on Tripods
    [-1.8, 1.8].forEach((ox) => {
      const lx = zc.x + ox * sx;
      const lz = zc.z + zc.d * 0.25;
      addBox(facilityGroup, 0.06, 1.9, 0.06, lx, 0.98, lz, mats.metal);
      addBox(facilityGroup, 0.42, 0.36, 0.22, lx, 1.98, lz, mats.pcChassis);
      const lamp = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.3), new THREE.MeshBasicMaterial({ color: 0xfff8e6 }));
      lamp.position.set(lx, 1.98, lz - 0.12);
      lamp.rotation.y = Math.PI;
      facilityGroup.add(lamp);
    });

    // Stylized Inertial Mocap Performer (Rokoko Smartsuit markers)
    const mocapFig = new THREE.Group();
    mocapFig.position.set(zc.x, 0.08, zc.z + 0.3);
    const suitMat = new THREE.MeshStandardMaterial({ color: 0x1a1e26, roughness: 0.7 });
    const mBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.82, 6, 10), suitMat);
    mBody.position.y = 0.72;
    mocapFig.add(mBody);
    const mHead = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 12), suitMat);
    mHead.position.y = 1.46;
    mocapFig.add(mHead);
    // Glowing orange mocap sensor dots
    [[0, 1.15, 0.16], [-0.26, 1.05, 0], [0.26, 1.05, 0], [0, 0.75, 0.17], [-0.14, 0.35, 0.12], [0.14, 0.35, 0.12]].forEach(([mx, my, mz]) => {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffa733 }));
      dot.position.set(mx, my, mz);
      mocapFig.add(dot);
    });
    facilityGroup.add(mocapFig);
    animatedItems.push({ type: 'spin', obj: mocapFig });

    // ========================================================================
    // ZONE D — HAPTICS & SIMULATION BAY
    // ========================================================================
    const zd = zoneCenters.D;
    // Driving / Tunnel Simulator Cockpit Rig
    const rigX = zd.x - zd.w * 0.18;
    const rigZ = zd.z + zd.d * 0.22;
    addBox(facilityGroup, 1.1, 0.18, 1.75, rigX, 0.14, rigZ, mats.pcChassis);
    addBox(facilityGroup, 0.56, 0.75, 0.52, rigX, 0.62, rigZ + 0.45, mats.crimsonBand); // Seat
    addBox(facilityGroup, 0.9, 0.55, 0.08, rigX, 1.05, rigZ - 0.62, mats.pcChassis); // Sim Screen
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.028, 8, 20), mats.metal);
    wheel.position.set(rigX, 0.85, rigZ - 0.18);
    facilityGroup.add(wheel);

    // Hand-tracking desk & Haptics station
    addBox(facilityGroup, 1.25, 0.76, 0.7, zd.x + zd.w * 0.22, 0.42, zd.z - zd.d * 0.28, mats.darkDesk);
    addBox(facilityGroup, 1.25, 0.76, 0.7, zd.x + zd.w * 0.22, 0.42, zd.z + zd.d * 0.02, mats.darkDesk);

    // ========================================================================
    // ZONE E — CLASS-SIZE TEACHING & WORKSHOP ROOM
    // ========================================================================
    const ze = zoneCenters.E;
    // 86" Samsung Interactive Flat Panel on North wall of Zone E
    const ifpZ = ze.z - ze.d * 0.44;
    addBox(facilityGroup, 2.1, 1.22, 0.1, ze.x + 0.2, 1.65, ifpZ, mats.pcChassis);
    const ifpScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.98, 1.1),
      new THREE.MeshBasicMaterial({
        map: makeScreenTexture('MIT-WPU MINOR: INTELLIGENT XR & DIGITAL TWINS', ['Module 1: Spatial Computing', 'Module 2: AI + Omniverse Twins', '18x Meta Quest 3S Class Fleet'], '#17202c', '#7c152b')
      })
    );
    ifpScreen.position.set(ze.x + 0.2, 1.65, ifpZ + 0.06);
    facilityGroup.add(ifpScreen);

    // 30-Bay Charging Cart (top-left of Zone E)
    addBox(facilityGroup, 0.78, 1.08, 0.62, ze.x - ze.w * 0.36, 0.58, ze.z - ze.d * 0.34, new THREE.MeshStandardMaterial({ color: 0x8a541b, roughness: 0.6 }));

    // Classroom Student Desks Grid with Quest 3S headsets
    const cols = cfg.desksCols;
    const rows = cfg.desksRows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const dx = ze.x - ze.w * 0.34 + (cols > 1 ? (c / (cols - 1)) * (ze.w * 0.68) : 0);
        const dz = ze.z - ze.d * 0.06 + (rows > 1 ? (r / (rows - 1)) * (ze.d * 0.42) : 0);
        addBox(facilityGroup, 1.05, 0.05, 0.52, dx, 0.72, dz, mats.woodDesk);
        addBox(facilityGroup, 0.05, 0.7, 0.48, dx - 0.46, 0.36, dz, mats.metal);
        addBox(facilityGroup, 0.05, 0.7, 0.48, dx + 0.46, 0.36, dz, mats.metal);
        // Quest 3S headset resting on desk
        addBox(facilityGroup, 0.18, 0.09, 0.11, dx, 0.79, dz, mats.whiteFrame);
      }
    }

    // ========================================================================
    // ZONE G (IT / STORAGE) & ZONE H (STAFF DESKS) + CEILING WI-FI 7 APs
    // ========================================================================
    const zg = zoneCenters.G;
    addBox(facilityGroup, 0.72, 2.05, 2.2 * sz, zg.x - zg.w * 0.28, 1.06, zg.z, mats.pcChassis);
    // Blinking LED bar on IT rack
    const rackLed = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.8, 0.05), new THREE.MeshBasicMaterial({ color: 0x4be38a }));
    rackLed.position.set(zg.x - zg.w * 0.28 + 0.38, 1.4, zg.z);
    facilityGroup.add(rackLed);

    const zh = zoneCenters.H;
    addBox(facilityGroup, 1.55 * sx, 0.74, 0.72, zh.x, 0.41, zh.z + zh.d * 0.15, mats.woodDesk);
    addBox(facilityGroup, 0.44, 0.5, 0.44, zh.x, 0.5, zh.z - zh.d * 0.18, mats.chair);

    // Overhead Wi-Fi 7 Ceiling Access Points (subtle floating white discs)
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

  // Smooth Camera Fly-To helper
  function getStopPose(stop) {
    const cfg = SCENARIO_DIMS[currentScenario] || SCENARIO_DIMS['400'];
    if (stop === 'overview' || !zoneCenters[stop]) {
      return {
        pos: new THREE.Vector3(cfg.w * 0.68, 15.5, cfg.d * 1.15),
        target: new THREE.Vector3(0, 0.5, 0.5)
      };
    }
    const c = zoneCenters[stop];
    if (mode === 'walk') {
      // Eye-level indoor vantage inside the zone
      const offZ = stop === 'F' ? 1.5 : 1.8;
      return {
        pos: new THREE.Vector3(c.x - 0.6, 1.65, Math.min(c.z + offZ, cfg.d / 2 - 0.6)),
        target: new THREE.Vector3(c.x + 0.3, 1.45, c.z - 0.4)
      };
    }
    // Elevated architectural inspection angle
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
      duration: 0.95
    };
    if (mode === 'walk') {
      const dir = pose.target.clone().sub(pose.pos).normalize();
      walkYaw = Math.atan2(-dir.x, -dir.z);
      walkPitch = Math.asin(Math.max(-0.5, Math.min(0.5, dir.y)));
    }
  }

  function setMode(newMode) {
    mode = newMode;
    controls.enabled = (mode === 'orbit');
    if (mode === 'walk') {
      // Drop user at the front entrance looking straight into the Holobox showcase
      const f = zoneCenters.F;
      camera.position.set(f.x - 0.4, 1.65, f.z + f.d * 0.42);
      walkYaw = -0.35;
      walkPitch = -0.05;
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

  // Pointer & Raycaster for clicking Zones A–H directly in 3D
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

  // Guided Auto-Tour
  const tourOrder = ['F', 'E', 'B', 'D', 'C', 'A', 'G', 'overview'];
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
    autoTourTimer = setInterval(advance, 4200);
    return true;
  }

  // Resize observer
  function resize() {
    const nw = container.clientWidth || 860;
    const nh = container.clientHeight || 580;
    if (nw <= 0 || nh <= 0) return;
    camera.aspect = nw / nh;
    camera.updateProjectionMatrix();
    renderer.setSize(nw, nh);
  }
  window.addEventListener('resize', resize);

  // Build initial scene
  buildFacility(currentScenario);

  // Animation loop
  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.getElapsedTime();

    // Smooth camera tween
    if (tween) {
      tween.t += dt / tween.duration;
      const k = Math.min(1, tween.t);
      const ease = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      camera.position.lerpVectors(tween.startPos, tween.endPos, ease);
      controls.target.lerpVectors(tween.startTarget, tween.endTarget, ease);
      if (mode === 'walk') camera.lookAt(controls.target);
      if (k >= 1) tween = null;
    }

    // First-person WASD / Arrow movement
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

    // Animate Holobox figure, VR users & mocap actor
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
