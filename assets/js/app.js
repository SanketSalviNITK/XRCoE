import { initWalkthrough3D } from './walkthrough3d.js';

// ============================================================================
// MIT-WPU XR CoE Interactive Dossier Controller
// Syncs Global Scenario (300/400/500 m²), 3D Walkthrough, BOM Sandbox,
// Cross-School Explorer, Cost-Recovery Simulator & Evidence Audit Drawer.
// ============================================================================

const INR = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const fmtINR = (n) => '₹' + INR.format(Math.round(n || 0));
const fmtLakh = (n) => '₹' + (n / 100000).toFixed(2) + ' L';

const ZONE_META = {
  A: {
    code: 'A',
    bomKey: 'A Immersive arena',
    name: 'Immersive / Free-Roam Arena',
    color: '#3B82B6',
    desc: 'Open multi-user wireless VR/MR arena with 12 mm EVA interlocking safety floor and 75" spectator cast display. Home of the Tunnel Engineering VR flagship demo.',
    siteNote: 'Site spec: Clear 3.2 m ceiling height, overhead Wi-Fi 7 AP, unobstructed safety perimeter, wall-mounted 75" 4K display.'
  },
  B: {
    code: 'B',
    bomKey: 'B Dev studio',
    name: 'XR & AI Development Studio',
    color: '#3B965E',
    desc: 'High-performance RTX 5080 / 5070 Ti workstation studio running Unity, Unreal, Blender, and NVIDIA Omniverse (OpenUSD), plus benches for the Free XR Startup Hub.',
    siteNote: 'Site spec: Dedicated 15A UPS-backed power drops per workstation, gigabit/2.5G Ethernet to NAS, acoustic desk layout.'
  },
  C: {
    code: 'C',
    bomKey: 'C Capture/mocap',
    name: 'Capture & Motion-Capture Studio',
    color: '#D9863B',
    desc: 'Inertial motion capture (Rokoko Smartsuit Pro II + Smartgloves II), Godox studio lighting, 360° & LiDAR scanning, plus white backdrop for Holobox hologram recording.',
    siteNote: 'Site spec: Matte light-controlled walls, overhead lighting rail, white backdrop clearance for Holoconnects capture.'
  },
  D: {
    code: 'D',
    bomKey: 'D Haptics & simulation',
    name: 'Haptics & Simulation Bay',
    color: '#7366AE',
    desc: 'Tactile & precision training bay featuring Logitech G923 driving/tunnel rig, bHaptics TactSuit X40, Ultraleap hand tracking, and SteamVR base-station VIVE Pro 2 + trackers.',
    siteNote: 'Site spec: Wall/ceiling mounts for SteamVR 2.0 base stations, dedicated cockpit footprint, low-reflective surfaces.'
  },
  E: {
    code: 'E',
    bomKey: 'E Teaching',
    name: 'Class-Size Teaching & Workshop Room',
    color: '#C5A73D',
    desc: 'Classroom-scale XR sessions, semesterly 2-day FDPs, and Minor in Intelligent XR lectures using the Quest 3S fleet, 86" Interactive Flat Panel, and 30-bay charging cart.',
    siteNote: 'Site spec: Movable swivel seating for 18–24 learners, 15A charging cart alcove, wall mount for 86" Samsung IFP.'
  },
  F: {
    code: 'F',
    bomKey: 'F Showcase',
    name: 'Public Showcase + HOLOBOX 86',
    color: '#C94D33',
    desc: 'High-visibility ground-floor entrance showcase anchored by the life-size 86" 4K transparent Holobox for live hologram guest lectures, exhibitions, and telepresence.',
    siteNote: 'Site spec (Holoconnects): 220V outlet (800W), wired ≥10 Mbps symmetrical internet, floor load ≥200 kg (stage ≥350 kg), clear delivery path.'
  },
  G: {
    code: 'G',
    bomKey: 'G Infra (network/power)',
    name: 'Storage, IT & Lending Rack',
    color: '#6F767E',
    desc: 'Secure equipment lending cage (1–7 day MIT.nano-style checkout), Synology 16 TB NAS, 24-port PoE+ switch, and 2× 3 kVA Online UPS units.',
    siteNote: 'Site spec: Ventilated lockable rack room, surge-protected feeder, structured Cat6A cabling to ceiling Wi-Fi 7 APs.'
  },
  H: {
    code: 'H',
    bomKey: null,
    name: 'Staff & Student Assistant Hot-Desks',
    color: '#94784F',
    desc: 'Operations hub for the Technical Officer, XR Developer/RA, and 4 part-time Student Assistants managing bookings, 1-hr safety inductions, and maintenance.',
    siteNote: 'Site spec: Sightline to Entrance (Zone F) and Arena (Zone A) for safety supervision during walk-in hours.'
  }
};

const SCHOOLS = [
  {
    name: 'School of Engineering & Technology (incl. CoETUC Tunnel Lab)',
    zones: ['A', 'B', 'D', 'F'],
    uses: [
      'Flagship Tunnel Engineering VR Twin for M.Tech & BRO/NHIDCL training cohorts',
      'Mechanical assembly-line simulation & predictive maintenance without halting real machinery',
      'Robotics / ROS 2 & PLC digital twins streamed into NVIDIA Omniverse + haptics safety rehearsal'
    ],
    precedent: 'DSU Bangalore (CAD/robotics Omniverse twins); Helsinki XR Center industrial twins; IIT Jodhpur iHub Drishti',
    badge: 'Flagship Seed Project Ready'
  },
  {
    name: 'School of Computer Science & Engineering',
    zones: ['B', 'A', 'C', 'E'],
    uses: [
      'AI-guided learning assistants, spatial computer vision & generative 3D pipelines on RTX 5080s',
      'Core tracks of the Minor in Intelligent XR & Digital Twin Systems (Unity, Unreal, OpenUSD)',
      'Eye-tracking HCI perception studies (VIVE Focus Vision) & multi-user Wi-Fi 7 streaming research'
    ],
    precedent: 'DSU Bangalore Minor in Intelligent XR; Univ. of Michigan Visualization Studio (31 RTX PCs); IIIT-H TatvaXR',
    badge: 'Core Technical Driver'
  },
  {
    name: 'Hastak School of Construction Engg. & Management',
    zones: ['A', 'B', 'E'],
    uses: [
      '4D BIM construction sequencing & clash-detection walk-throughs at 1:1 scale',
      'Site-safety & working-at-height hazard rehearsal with scored competency assessment',
      'Joint infrastructure & underground engineering digital twins with CoETUC'
    ],
    precedent: 'Helsinki XR Center urban/construction MR prototypes; CoETUC Tunnel VR model',
    badge: 'High Industry Demand'
  },
  {
    name: 'School of Health Sciences & Technology',
    zones: ['A', 'D', 'E'],
    uses: [
      'Repeatable clinical-skills & emergency triage simulation without patient risk',
      'Interactive 3D anatomical visualization & medical-device ergonomics testing',
      'Patient-communication & empathy training in mixed reality'
    ],
    precedent: 'NUS CAVE@NUS / VERSE nursing simulation; IIT Bombay IMXD hospital VRET collaboration',
    badge: 'Zero-Risk Clinical Practice'
  },
  {
    name: 'School of Science & Environmental Studies',
    zones: ['A', 'B', 'E'],
    uses: [
      'Immersive molecular & 3D scientific dataset visualization at room scale',
      'Virtual ecological, geological & biodiversity field trips for large cohorts',
      'Campus & watershed sustainability digital twins'
    ],
    precedent: 'Helsinki XR Center Immersive Sustainability Lab; MIT.nano Immersion Lab',
    badge: 'Virtual Labs (NEP §24.4)'
  },
  {
    name: 'School of Design',
    zones: ['B', 'C', 'A', 'F'],
    uses: [
      'Spatial UI/UX interaction prototyping across headsets and XREAL AR glasses',
      'Real-time 3D product configurators & industrial design critiques',
      'Immersive storytelling & hologram product launches on the Holobox 86'
    ],
    precedent: 'IIT Bombay IMXD Lab (IDC School of Design); Metropolia XR Design Degree (Helsinki)',
    badge: 'Spatial UX & Product Design'
  },
  {
    name: 'Hafeez Contractor School of Architecture',
    zones: ['A', 'C', 'B', 'F'],
    uses: [
      '1:1 walk-through juries of student architectural models before physical fabrication',
      'LiDAR iPad Pro photogrammetry & heritage building scans',
      'Urban planning & daylighting digital twins displayed in the Arena and Holobox'
    ],
    precedent: 'Aalto Studios (Finland); Helsinki XR Center urban planning MR prototype',
    badge: '1:1 Design Juries'
  },
  {
    name: 'Dadasaheb Phalke Intl. Film School & School of Photography',
    zones: ['C', 'F', 'B'],
    uses: [
      'Inertial motion-capture character animation (Rokoko Smartsuit Pro II + Smartgloves II)',
      '360° spatial filmmaking (Insta360 X5) & real-time Unreal Engine virtual production',
      'In-house Holobox hologram content production on Zone C’s white backdrop — cutting external content fees'
    ],
    precedent: 'Helsinki XR Center green-screen & mocap studio brokering; Aalto virtual production',
    badge: 'Holobox Content Engine'
  },
  {
    name: 'School of Liberal Arts',
    zones: ['A', 'C', 'F'],
    uses: [
      'Cultural & historical heritage reconstructions and virtual museum exhibitions',
      'Psychology-of-presence, behavioral & empathy research in VR',
      'Interactive humanities storytelling for open days'
    ],
    precedent: 'IIT Delhi GAMES Lab (Nalanda Museum / ASI); Stanford VHIL multisensory presence studies',
    badge: 'Heritage & Presence Research'
  },
  {
    name: 'School of Consciousness',
    zones: ['A', 'E'],
    uses: [
      'Multisensory contemplative, meditation & well-being immersive environments',
      'Empirical research on attention, stillness, and perceived presence in XR'
    ],
    precedent: 'MIT-WPU distinctive institutional proposal [Proposal]',
    badge: 'Signature MIT-WPU Niche'
  },
  {
    name: 'School of Law',
    zones: ['A', 'C', 'F'],
    uses: [
      'Virtual moot courtrooms with remote holographic expert witnesses on Holobox',
      'Interactive 3D crime-scene & forensic evidence spatial reconstruction'
    ],
    precedent: 'MIT-WPU cross-school proposal [Proposal]',
    badge: 'Spatial Forensics & Moot'
  },
  {
    name: 'School of Business & Ram Charan School of Leadership',
    zones: ['F', 'A', 'E'],
    uses: [
      'VR executive leadership, negotiation & DEI soft-skills role-play (PwC VR 4× training benchmark)',
      'Hologram CEO & global alumni keynotes beamed live via Holobox 86',
      'Immersive retail, brand experience & marketing XR prototypes'
    ],
    precedent: 'PwC VR Soft Skills Enterprise Study; Helsinki XR Center marketing XR services',
    badge: 'Executive Holobox Keynotes'
  },
  {
    name: 'School of Economics & Commerce',
    zones: ['E', 'A', 'B'],
    uses: [
      'Immersive 3D market, macroeconomic & policy scenario visualization rooms',
      'Collaborative data-storytelling workshops on the 86" interactive panel & Quest 3S fleet'
    ],
    precedent: 'MIT-WPU cross-school proposal [Proposal]',
    badge: 'Data Visualization Room'
  },
  {
    name: 'MIT School of Government',
    zones: ['A', 'D', 'F'],
    uses: [
      'Civic & smart-city digital twins for urban governance simulations',
      'Disaster-preparedness & emergency-response command-room drills'
    ],
    precedent: 'IIT Delhi GAMES Lab (DST disaster-preparedness toolkit)',
    badge: 'Civic Digital Twins'
  }
];

const EVIDENCE_DB = {
  'audit-summary': {
    title: 'Evidence & Verification Convention',
    status: 'Verified',
    summary: 'Every external benchmark, policy clause, and hardware price in this dossier is tagged as Verified, Proposal, Assumption, or To Verify. All hardware prices were collected on 2 Dec 2026; expanded DSU, Omniverse, Meta HMS, AICTE, and industry-study verifications were completed on 4 Dec 2026.',
    links: [{ label: 'Open Full Evidence Audit Ledger (docs/EVIDENCE.md)', url: 'docs/EVIDENCE.md' }]
  },
  'fx-basis': {
    title: 'RBI Currency Conversion Basis (1 Dec 2026)',
    status: 'Assumption',
    summary: 'Three imported BOM items (Rokoko Smartsuit Pro II, Rokoko Smartgloves II, bHaptics TactSuit X40) and optional Phase-3 items are converted from USD/EUR at RBI reference rates of 1 Dec 2026: USD 1 = ₹92.0456, EUR 1 = ₹100.2245. Conversions exclude import duty, GST, and freight — modeled separately in the Finance Stress-Test panel.',
    links: [{ label: 'View BOM Sources in docs/EVIDENCE.md', url: 'docs/EVIDENCE.md' }]
  },
  'forbes-skills': {
    title: 'India Engineering Applied-Skills Gap',
    status: 'Verified',
    summary: 'India graduates ~1.5 million engineers annually; ~72% are deemed employable on paper, yet ~83% fail to secure roles in their core discipline due to lack of hands-on applied capability.',
    links: [{ label: 'Forbes India (Nov 2025, citing TeamLease Degree Apprenticeship)', url: 'https://www.forbesindia.com/article/take-one-large-coffee-with-forbes-india/why-are-so-many-of-indias-1.5-million-fresh-engineers-every-year-unemployable/96075/1' }]
  },
  'mordor-xr': {
    title: 'Global Extended Reality (XR) Market Growth (2026–2031)',
    status: 'Verified',
    summary: 'Estimated at USD 10.64B in 2026, projected to reach USD 59.18B by 2031 (40.95% CAGR), led by education and enterprise training, with Asia-Pacific the fastest-growing region.',
    links: [{ label: 'Mordor Intelligence — Extended Reality Market', url: 'https://www.mordorintelligence.com/industry-reports/extended-reality-market' }]
  },
  'pwc-vr': {
    title: 'PwC Enterprise VR Soft Skills Study',
    status: 'Verified',
    summary: 'Controlled enterprise training study finding VR learners trained up to 4× faster than classroom learners, were 275% more confident applying skills, and achieved 52% greater cost-effectiveness at scale.',
    links: [{ label: 'PwC Official VR Study Overview', url: 'https://www.pwc.com/gx/en/issues/technology/virtual-reality-study.html' }]
  },
  'ge-siemens': {
    title: 'Industrial Digital Twin & AR Training Benchmarks',
    status: 'Verified',
    summary: 'GE Aerospace reduced field technician training time by 20–40% using AR/digital twins (AR Insider). Siemens Electronics Works Amberg sustains 99.999% production quality using end-to-end digital-twin simulation.',
    links: [{ label: 'Siemens Electronics Works Amberg', url: 'https://www.siemens.com/de/en/company/about/businesses/amberg.html' }]
  },
  'nep-2020': {
    title: 'National Education Policy (NEP) 2020',
    status: 'Verified',
    summary: '§11 calls for holistic, multidisciplinary higher education across schools; §24.4 explicitly promotes technology-enabled learning platforms and virtual laboratories.',
    links: [{ label: 'NEP 2020 Official English PDF (PIB)', url: 'https://static.pib.gov.in/WriteReadData/userfiles/NEP%5FFinal%5FEnglish%5F0.pdf' }]
  },
  'mh-avgc': {
    title: 'Maharashtra AVGC-XR Policy 2025',
    status: 'To Verify',
    summary: '§6.2.3 covers innovation labs (one-time capital support up to 25% capped at ₹5 crore + ₹50L/yr for 2 yrs for recognized incubation centres), §1.5 design studios, and §3.5 academic incubators. Administered via MAITRI single-window (LoI → Registration Certificate). Action: MIT-WPU Legal to confirm private-university trust eligibility.',
    links: [
      { label: 'Maharashtra Industries Policy Portal', url: 'https://industry.maharashtra.gov.in/en/services/policies/maharashtra-animation-visual-effects-gaming-comics-and-extended-reality-avgc-xr' },
      { label: 'Official Policy PDF', url: 'https://industry.maharashtra.gov.in/sites/default/files/2025-11/maharashtra-animation-visual-effects-gaming-comics-and-extended-reality-2_1.pdf' }
    ]
  },
  'aicte-idea': {
    title: 'AICTE IDEA Lab (2026–27) & Technovate Hubs',
    status: 'Verified',
    summary: 'AICTE IDEA Lab 2026–27: ₹90 lakh total project (₹60L non-recurring + ₹30L recurring; up to ₹45 lakh AICTE grant; ≥5-year AICTE-approved institution; ≥3,000 sq ft / ~279 m² furnished space — met by MIT-WPU’s 400 m² scenario; 24×7 access). AICTE Technovate Hubs also interconnect CoEs nationwide.',
    links: [
      { label: 'AICTE IDEALNET Portal', url: 'https://idealnet.aicte.gov.in/' },
      { label: 'AICTE Official Website', url: 'https://www.aicte-india.org' }
    ]
  },
  'naac-nba': {
    title: 'NAAC Metric 2.3.2 & NBA UG Tier-I (2026)',
    status: 'To Verify',
    summary: 'NAAC Metric 2.3.2 asks for evidence of ICT-enabled teaching-learning tools (verified via institutional AQARs; confirm exact wording in official NAAC manual). NBA UG Engineering Tier-I Manual (2026) PDF was blocked for download at check — confirm clause numbers directly.',
    links: [{ label: 'NBA Tier-I Manual Link', url: 'https://www.nbaind.org/files/Manual%20for%20UG%20Engineering%20Tier%20I-%202026%20Edition_Format_20260521165316.pdf' }]
  },
  'dsu-coe': {
    title: 'Dayananda Sagar University (DSU), Bangalore — AR, VR & XR CoE',
    status: 'Verified',
    summary: 'Indian private-university XR CoE deploying Holoboxes, holographic & transparent LED walls, Meta Quest 3, smart glasses (Vuzix/Rokid/Ray-Ban Meta), OptiTrack, Tobii eye tracking, haptics, centralized NVIDIA GPU compute (DSU AI Factory), and a Minor in Intelligent XR & Digital Twin Systems using NVIDIA Omniverse.',
    links: [{ label: 'DSU Official AR, VR & XR Centre Page', url: 'https://dsu.edu.in/centres-of-excellence/ar-vr-and-xr-centre' }]
  },
  'hxrc-about': {
    title: 'Helsinki XR Center (HXRC) — Metropolia UAS',
    status: 'Verified',
    summary: 'Opened 2019; 1,900 (2022) → 2,800 (2023) visitors; 18 staff; open multi-device Showroom testbed; published workshop pricing (€120–€590/person); free Developer/Startup Hub where founders keep IP; studio brokering staffed by technician + student assistants.',
    links: [
      { label: 'HXRC About', url: 'https://helsinkixrcenter.com/about/' },
      { label: 'HXRC Workshops & Pricing', url: 'https://helsinkixrcenter.com/xr-workshops/' },
      { label: 'HXRC Free Developer Hub', url: 'https://helsinkixrcenter.com/hub/' }
    ]
  },
  'xtic-mitnano': {
    title: 'IIT Madras XTIC, MIT.nano & UMich Visualization Studio',
    status: 'Verified',
    summary: 'IIT Madras XTIC runs an open transdisciplinary XR & Haptics Lab + CAVE industry consortium. MIT.nano Immersion Lab pioneered open-access onboarding (quick-start → training gate → booking), self vs. assisted internal rate cards, and 1–7 day equipment lending. UMich Visualization Studio runs campus-wide walk-in hours (Mon–Fri 9–5) with 31 RTX workstations.',
    links: [
      { label: 'IIT Madras XTIC', url: 'https://xtic.org/about-us/' },
      { label: 'MIT.nano Immersion Lab', url: 'https://nanousers.mit.edu/immersion-lab' },
      { label: 'UMich Visualization Studio', url: 'https://xr.engin.umich.edu/visualization-studio/' }
    ]
  },
  'holobox-specs': {
    title: 'Holobox 86 Technical & Pricing Evidence',
    status: 'Verified',
    summary: 'Manufacturer specs: 86" transparent 4K UHD multitouch, 140×65×206 cm, 200 kg (stage ≥350 kg), 220V / 800W, 2×80W speakers, wired ≥10 Mbps live telepresence link, white backdrop recording. Indian partner Trzy X dated list (9 Jun 2025): ₹19,00,000 unit + ₹3,00,000/yr licence (GST not stated; fresh formal quote required before PO).',
    links: [
      { label: 'Holoconnects Product Specs', url: 'https://holoconnects.com/products/holobox' },
      { label: 'Trzy X India Price Reference', url: 'https://trzyx.in/blog/holobox-pricing/' }
    ]
  },
  'software-free': {
    title: '₹0 Core XR & Digital Twin Software Stack',
    status: 'Verified',
    summary: 'Unity Education Grant (₹0 institutional renewal), Blender (GPL ₹0), NVIDIA Omniverse + OpenUSD (free for local dev & production on RTX workstations), and Meta Horizon Managed Services (confirmed free from 20 Feb 2026; placed in maintenance mode through 4 Jan 2030 — optional ManageXR/ArborXR can layer on later if desired).',
    links: [
      { label: 'Unity Education Grant', url: 'https://unity.com/products/unity-education-grant-license' },
      { label: 'NVIDIA Omniverse', url: 'https://www.nvidia.com/en-us/omniverse/' },
      { label: 'Meta HMS Free Update (Feb 2026)', url: 'https://help.managexr.com/en/articles/13394353-update-meta-horizon-managed-services-will-be-free-starting-feb-20-2026' }
    ]
  },
  'holobox-gst': {
    title: 'Holobox GST Stress-Test Assumption',
    status: 'Assumption',
    summary: 'The Trzy X list price (₹19,00,000, dated 9 Jun 2025) does not explicitly state whether GST is included. Assuming 18% GST adds ₹3,42,000 — fully covered inside the 400 m² contingency reserve of ₹4,55,002.',
    links: [{ label: 'Trzy X Holobox Pricing', url: 'https://trzyx.in/blog/holobox-pricing/' }]
  },
  'revenue-assumptions': {
    title: 'External Cost-Recovery Assumptions',
    status: 'Assumption',
    summary: 'Every Pune INR price and annual unit volume in the Cost-Recovery Simulator is an editable institutional planning assumption, benchmarked conservatively below Helsinki XR Center’s published workshop rates (€240–€470/person) and Indian Holobox commercial rental rates (₹1.25L/day + 10%).',
    links: [{ label: 'HXRC Published Workshop Rates', url: 'https://helsinkixrcenter.com/xr-workshops/' }]
  },
  'meity-xr': {
    title: 'MeitY / Meta XR Startup Program & TIDE 2.0',
    status: 'Verified',
    summary: 'CIE IIIT-Hyderabad ran the Meta × MeitY XR Startup Program with ₹20 lakh grants per startup; Chitkara University IITL received ₹7 lakh under MeitY TIDE 2.0 for academic XR commercialization.',
    links: [{ label: 'CIE IIIT-H XR Startup Program', url: 'https://cie.iiit.ac.in/xr-startup-program-details/about.html' }]
  },
  'iict-technovate': {
    title: 'IICT Mumbai & AICTE Technovate Hubs',
    status: 'Verified',
    summary: 'IICT Mumbai is India’s national AVGC-XR NCoE backed by ₹391.15 crore one-time GoI support (GoI 48%, FICCI 26%, CII 26%). AICTE Technovate Hubs build hub-and-spoke CoE collaborations across Indian engineering campuses.',
    links: [{ label: 'Ministry of I&B — IICT Mumbai Release', url: 'https://mib.gov.in/en/node/1965' }]
  },
  'kpi-targets': {
    title: 'Year-1 Institutional KPIs',
    status: 'Proposal',
    summary: 'Proposed accountability metrics reviewed quarterly by the interdisciplinary Steering Committee: ≥10 of 15 schools booked, ≥1,500 user-hours, ≥12 XR courses, ≥60 faculty trained via FDPs, ≥8 cross-school projects, ≥6 industry workshops, ≥2 PoCs, and 4 Holobox lectures.',
    links: [{ label: 'Full KPIs in docs/PROPOSAL.md', url: 'docs/PROPOSAL.md' }]
  }
};

const ESTATE_BUDGET = {
  '300': {
    a: 677020, b: 2044615, c: 1218450,
    hvacTr: '12 TR',
    items: [
      { part: 'A · Furniture', item: 'XR Dev Workstation Desks (9× 1600×800 mm, raceways)', basis: '₹16,500/desk', amt: 148500, note: 'GeM modular' },
      { part: 'A · Furniture', item: 'Ergonomic Task Chairs (12×) + Zone E Learner Chairs (16×) & Caster Tables (9×)', basis: 'GeM seating/tables', amt: 236700, note: 'Movable VR layout' },
      { part: 'A · Furniture', item: 'Zone F Reception + Lounge, Zone D Sim Cockpit Frame, Zone H Staff & Zone G Lending Cabinets (3×)', basis: 'Sets + Signage', amt: 291820, note: 'Includes TV/IFP mounts' },
      { part: 'B · Civil', item: '10–12 mm Toughened Acoustic Glass Partitions & 8 Doors (1.8 m Gallery Corridor)', basis: '1,150 sq ft @ ₹650', amt: 747500, note: 'Zero pass-through rooms' },
      { part: 'B · Civil', item: 'Anti-Static Seamless Flooring, Holobox Plinth, Acoustic Wall Panels & Grid Ceiling/LEDs', basis: '3,229 sq ft gross', amt: 1297115, note: 'Excl. Zone A EVA mats' },
      { part: 'C · MEP/HVAC', item: 'Electrical DB + UPS Circuits, Cat6A + 24U Rack, 12 TR HVAC & Fire Safety', basis: 'Bare-shell only', amt: 1218450, note: 'Waived if central AC hall' }
    ]
  },
  '400': {
    a: 779000, b: 2661910, c: 1573000,
    hvacTr: '16 TR',
    items: [
      { part: 'A · Furniture', item: 'XR Dev Workstation Desks (8× 1600×800 mm, raceways & CPU mounts)', basis: '₹16,500/desk', amt: 132000, note: 'GeM modular' },
      { part: 'A · Furniture', item: 'Ergonomic Task Chairs (14×) + Zone E Learner Chairs (20×) & Caster Tables (12×)', basis: 'GeM seating/tables', amt: 293000, note: 'Matches 18 Quest 3S fleet' },
      { part: 'A · Furniture', item: 'Zone F Reception + Lounge, Zone D Sim Cockpit Frame, Zone H Staff & Zone G Lending Cabinets (4×)', basis: 'Sets + Signage', amt: 354000, note: 'Includes TV/IFP mounts' },
      { part: 'B · Civil', item: '10–12 mm Toughened Acoustic Glass Partitions & 8 Doors (1.8 m Gallery Corridor)', basis: '1,420 sq ft @ ₹650', amt: 923000, note: 'Zero pass-through rooms' },
      { part: 'B · Civil', item: 'Anti-Static Seamless Flooring, 200 kg Holobox Plinth, Acoustic Panels & Grid Ceiling/LEDs', basis: '4,306 sq ft gross', amt: 1738910, note: 'Excl. Zone A EVA mats' },
      { part: 'C · MEP/HVAC', item: 'Electrical DB + UPS Circuits, Cat6A + 24U Rack, 16 TR VRV HVAC & NBC Fire Safety', basis: 'Bare-shell only', amt: 1573000, note: 'Waived if central AC hall' }
    ]
  },
  '500': {
    a: 860380, b: 3266220, c: 1919850,
    hvacTr: '20 TR',
    items: [
      { part: 'A · Furniture', item: 'XR Dev Workstation Desks (7× 1600×800 mm, raceways)', basis: '₹16,500/desk', amt: 115500, note: 'GeM modular' },
      { part: 'A · Furniture', item: 'Ergonomic Task Chairs (15×) + Zone E Learner Chairs (24×) & Caster Tables (16×)', basis: 'GeM seating/tables', amt: 348300, note: 'Matches 22 Quest 3S fleet' },
      { part: 'A · Furniture', item: 'Zone F Reception + Lounge, Zone D Sim Cockpit Frame, Zone H Staff & Zone G Lending Cabinets (5×)', basis: 'Sets + Signage', amt: 396580, note: 'Includes TV/IFP mounts' },
      { part: 'B · Civil', item: '10–12 mm Toughened Acoustic Glass Partitions & 8 Doors (1.8 m Gallery Corridor)', basis: '1,680 sq ft @ ₹650', amt: 1092000, note: 'Zero pass-through rooms' },
      { part: 'B · Civil', item: 'Anti-Static Seamless Flooring, Holobox Plinth, Acoustic Wall Panels & Grid Ceiling/LEDs', basis: '5,382 sq ft gross', amt: 2174220, note: 'Excl. Zone A EVA mats' },
      { part: 'C · MEP/HVAC', item: 'Electrical DB + UPS Circuits, Cat6A + 24U Rack, 20 TR VRV HVAC & Fire Safety', basis: 'Bare-shell only', amt: 1919850, note: 'Waived if central AC hall' }
    ]
  }
};

// Application State
const state = {
  data: null,
  scenario: '400',
  estateTier: 'existing-ac',
  selectedZone: 'F',
  bomPhase: 'ALL',
  bomZone: 'ALL',
  bomSearch: '',
  stressGst: false,
  stressDuty: false,
  stressGlasses: false,
  revUnits: {},
  walkthrough: null
};

async function init() {
  try {
    const res = await fetch('data/proposal-data.json');
    if (!res.ok) throw new Error('Could not load proposal-data.json');
    state.data = await res.json();
  } catch (err) {
    console.error(err);
    document.getElementById('bom-tbody').innerHTML =
      '<tr><td colspan="7" style="color:var(--ev-verify);">Failed to load data/proposal-data.json. Please serve via HTTP (e.g., GitHub Pages or local web server).</td></tr>';
    return;
  }

  // Initialize default revenue slider volumes
  state.data.revenue_streams.forEach((s, i) => {
    state.revUnits[i] = s.units;
  });

  bindGlobalEvents();
  renderSchools();
  renderOptionalItems();
  renderRevenueSimulator();
  updateScenarioUI();

  // Initialize Interactive 3D Floor Plan & Walkthrough
  const container = document.getElementById('three-canvas-container');
  state.walkthrough = initWalkthrough3D(container, {
    scenario: state.scenario,
    onZoneSelect: (zoneCode) => {
      selectZone(zoneCode);
    },
    onModeChange: (mode) => {
      const hint = document.getElementById('controls-hint');
      if (mode === 'walk') {
        hint.textContent = 'WASD / Arrows: Walk · Drag: Look Around · Click Zone: Inspect';
      } else {
        hint.textContent = 'Drag: Orbit · Scroll: Zoom · Right-Drag: Pan · Click Zone: Inspect';
      }
    }
  });
}

function bindGlobalEvents() {
  // Scenario toggle buttons
  document.querySelectorAll('.scenario-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.scenario-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.scenario = btn.dataset.scenario;
      updateScenarioUI();
      if (state.walkthrough) state.walkthrough.setScenario(state.scenario);
    });
  });

  // 2-Minute Brief toggle
  const briefBtn = document.getElementById('brief-toggle');
  briefBtn.addEventListener('click', () => {
    const active = document.body.classList.toggle('brief-mode');
    briefBtn.classList.toggle('active', active);
    briefBtn.textContent = active ? 'Full Dossier' : '2-Min Brief';
  });

  // Benchmark filters
  document.querySelectorAll('#benchmark-filters .pill-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#benchmark-filters .pill-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const f = btn.dataset.bmFilter;
      document.querySelectorAll('#benchmark-table tbody tr').forEach((row) => {
        if (f === 'all' || row.dataset.group.includes(f)) {
          row.style.display = '';
        } else {
          row.style.display = 'none';
        }
      });
    });
  });

  // Spatial Studio Tabs (3D Orbit / 3D Walk / 2D CAD / Original Isometric)
  document.querySelectorAll('.studio-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.studio-tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      const v = tab.dataset.view;
      const canvasEl = document.getElementById('three-canvas-container');
      const hudEl = document.getElementById('studio-hud');
      const cadEl = document.getElementById('view-2d-cad');
      const isoEl = document.getElementById('view-iso-render');

      cadEl.classList.toggle('active', v === '2d-cad');
      isoEl.classList.toggle('active', v === 'iso-render');
      const is3D = v === '3d-orbit' || v === '3d-walk';
      canvasEl.style.display = is3D ? 'block' : 'none';
      hudEl.style.display = is3D ? 'flex' : 'none';

      if (is3D && state.walkthrough) {
        state.walkthrough.setMode(v === '3d-walk' ? 'walk' : 'orbit');
        state.walkthrough.resize();
      }
    });
  });

  // 3D Tour Stops
  document.querySelectorAll('.tour-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tour-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const stop = btn.dataset.stop;
      if (state.walkthrough) state.walkthrough.flyTo(stop);
      if (ZONE_META[stop]) selectZone(stop);
    });
  });

  // 3D Toolbar Controls
  const autoTourBtn = document.getElementById('btn-autotour');
  autoTourBtn.addEventListener('click', () => {
    if (!state.walkthrough) return;
    const running = state.walkthrough.toggleAutoTour((stop) => {
      document.querySelectorAll('.tour-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.stop === stop);
      });
      if (ZONE_META[stop]) selectZone(stop);
    });
    autoTourBtn.classList.toggle('active', running);
    autoTourBtn.textContent = running ? '■ Stop Tour' : '▶ Guided Tour';
  });

  const wallsBtn = document.getElementById('btn-toggle-walls');
  wallsBtn.addEventListener('click', () => {
    if (!state.walkthrough) return;
    const on = state.walkthrough.togglePartitions();
    wallsBtn.classList.toggle('active', on);
    wallsBtn.textContent = on ? 'Glass Partitions: ON' : 'Glass Partitions: OFF';
  });

  const labelsBtn = document.getElementById('btn-toggle-labels');
  labelsBtn.addEventListener('click', () => {
    if (!state.walkthrough) return;
    const on = state.walkthrough.toggleLabels();
    labelsBtn.classList.toggle('active', on);
    labelsBtn.textContent = on ? 'Zone Labels: ON' : 'Zone Labels: OFF';
  });

  const fsBtn = document.getElementById('btn-fullscreen-3d');
  fsBtn.addEventListener('click', () => {
    const studio = document.getElementById('spatial-studio');
    const isFs = studio.classList.toggle('is-fullscreen');
    fsBtn.textContent = isFs ? '✕ Exit Fullscreen' : '⛶ Fullscreen';
    if (state.walkthrough) setTimeout(() => state.walkthrough.resize(), 60);
  });

  // Quick Zone Buttons in Inspector
  document.querySelectorAll('#zone-quick-grid .zone-mini-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const z = btn.dataset.zone;
      selectZone(z);
      if (state.walkthrough) state.walkthrough.flyTo(z);
    });
  });

  // BOM Phase / Zone / Search Filters
  document.querySelectorAll('#bom-phase-filters .pill-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#bom-phase-filters .pill-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.bomPhase = btn.dataset.phase;
      renderBOMTable();
    });
  });

  document.getElementById('bom-zone-select').addEventListener('change', (e) => {
    state.bomZone = e.target.value;
    renderBOMTable();
  });

  document.getElementById('bom-search').addEventListener('input', (e) => {
    state.bomSearch = e.target.value.trim().toLowerCase();
    renderBOMTable();
  });

  // Stress-Test Checkboxes
  document.getElementById('chk-holobox-gst').addEventListener('change', (e) => {
    state.stressGst = e.target.checked;
    renderStressTest();
  });
  document.getElementById('chk-usd-duty').addEventListener('change', (e) => {
    state.stressDuty = e.target.checked;
    renderStressTest();
  });
  document.getElementById('chk-smart-glasses').addEventListener('change', (e) => {
    state.stressGlasses = e.target.checked;
    renderStressTest();
  });

  // Estate Fit-Out Tier Selector
  document.querySelectorAll('#estate-tier-filters .pill-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#estate-tier-filters .pill-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.estateTier = btn.dataset.estateTier;
      renderEstateBudget();
    });
  });

  // Reset Revenue Simulator
  document.getElementById('btn-reset-sim').addEventListener('click', () => {
    state.data.revenue_streams.forEach((s, i) => {
      state.revUnits[i] = s.units;
    });
    renderRevenueSimulator();
  });

  // Copy Dean Meeting Summary
  document.getElementById('btn-copy-minutes').addEventListener('click', () => {
    const sc = state.data.scenarios[state.scenario];
    const checks = Array.from(document.querySelectorAll('.dean-chk'))
      .map((c) => `[${c.checked ? 'x' : ' '}] ${c.dataset.label}`)
      .join('\n');
    const txt = `MIT-WPU XR CoE Proposal Review Summary (${sc.area_m2} m² Scenario)\n` +
      `Capital Ceiling: ₹90,00,000 | Priced BOM: ${fmtINR(sc.bom.totals.subtotal)} | Reserve: ${fmtINR(sc.bom.totals.reserve)}\n` +
      `Decisions:\n${checks}\n` +
      `Reference: https://sanketsalvinitk.github.io/XRCoE/`;
    navigator.clipboard?.writeText(txt).then(() => {
      const btn = document.getElementById('btn-copy-minutes');
      btn.textContent = '✓ Copied to Clipboard';
      setTimeout(() => { btn.textContent = 'Copy Meeting Status Summary'; }, 2200);
    });
  });

  // Evidence Audit Drawer triggers
  document.addEventListener('click', (e) => {
    const tag = e.target.closest('[data-evidence]');
    if (tag) {
      e.preventDefault();
      openEvidenceDrawer(tag.dataset.evidence);
    }
  });
  document.getElementById('open-audit-btn').addEventListener('click', () => openEvidenceDrawer('ALL'));
  document.getElementById('drawer-close').addEventListener('click', closeEvidenceDrawer);
  document.getElementById('drawer-backdrop').addEventListener('click', closeEvidenceDrawer);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeEvidenceDrawer();
  });
}

function updateScenarioUI() {
  const sc = state.data.scenarios[state.scenario];
  const t = sc.bom.totals;

  // Masthead Spec Sheet
  document.getElementById('spec-badge').textContent = `${sc.area_m2} m² · ${sc.badge}`;
  document.getElementById('spec-area').textContent = `${sc.area_m2} m²`;
  document.getElementById('spec-dims').textContent = `${sc.dimensions} · ${sc.area_m2 >= 300 ? 'Exceeds 3,000 sq ft AICTE IDEA Lab floor' : ''}`;
  document.getElementById('spec-headsets').textContent = sc.headsets;
  document.getElementById('spec-pcs').textContent = `${sc.workstations} + 1`;
  document.getElementById('spec-phasing').textContent = `${(t.phase1 / 100000).toFixed(1)}L / ${(t.phase2 / 100000).toFixed(1)}L`;
  document.getElementById('spec-reserve').textContent = fmtLakh(t.reserve);

  // 2D / Original 3D images + Interactive 2D Corridor SVG
  document.getElementById('img-2d-cad').src = sc.layout_2d;
  document.getElementById('img-iso-render').src = sc.layout_3d;
  renderCorridorPlanSVG();

  // Update quick zone areas
  document.querySelectorAll('#zone-quick-grid .zone-mini-btn').forEach((btn) => {
    const z = btn.dataset.zone;
    btn.textContent = `${z} · ${sc.zones[z]}m²`;
  });

  selectZone(state.selectedZone);
  renderStressTest();
  renderBOMTable();
  renderEstateBudget();
}

function renderEstateBudget() {
  const est = ESTATE_BUDGET[state.scenario];
  if (!est) return;
  document.getElementById('estate-scenario-label').textContent = `${state.scenario} m² Scenario`;
  document.getElementById('est-part-a').textContent = fmtLakh(est.a);
  document.getElementById('est-part-b').textContent = fmtLakh(est.b);
  document.getElementById('est-part-c').textContent = fmtLakh(est.c);

  let selTotal = est.a + est.b;
  let selDesc = 'Option 2 · Furniture + Glass Corridor Fit-Out (Existing AC Hall)';
  let activeParts = ['A · Furniture', 'B · Civil'];
  if (state.estateTier === 'furniture') {
    selTotal = est.a;
    selDesc = 'Option 1 · Modular Furniture & Seating Only (Finished AC Lab)';
    activeParts = ['A · Furniture'];
  } else if (state.estateTier === 'bare-shell') {
    selTotal = Math.round((est.a + est.b + est.c) * 1.05);
    selDesc = `Option 3 · Full Bare-Shell Turnkey (${est.hvacTr} HVAC + 5% Contingency)`;
    activeParts = ['A · Furniture', 'B · Civil', 'C · MEP/HVAC'];
  }
  document.getElementById('est-selected-total').textContent = fmtLakh(selTotal);
  document.getElementById('est-selected-desc').textContent = selDesc;

  const tbody = document.getElementById('estate-tbody');
  if (tbody) {
    tbody.innerHTML = est.items
      .filter((it) => activeParts.includes(it.part))
      .map((it) => `
        <tr>
          <td class="mono" style="font-size:0.74rem;white-space:nowrap;">${it.part}</td>
          <td><strong>${it.item}</strong></td>
          <td class="mono" style="font-size:0.75rem;white-space:nowrap;">${it.basis}</td>
          <td class="mono tabular" style="text-align:right;font-weight:600;white-space:nowrap;">${fmtINR(it.amt)}</td>
          <td style="font-size:0.8rem;color:var(--ink-secondary);">${it.note}</td>
        </tr>
      `)
      .join('');
  }
}

function selectZone(zoneCode) {
  if (!ZONE_META[zoneCode]) return;
  state.selectedZone = zoneCode;
  const meta = ZONE_META[zoneCode];
  const sc = state.data.scenarios[state.scenario];

  document.querySelectorAll('#zone-quick-grid .zone-mini-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.zone === zoneCode);
  });

  const tag = document.getElementById('ins-tag');
  tag.textContent = `ZONE ${meta.code} · ${sc.area_m2} m² SCENARIO`;
  tag.style.background = meta.color;
  document.getElementById('ins-title').textContent = meta.name;
  document.getElementById('ins-desc').textContent = meta.desc;
  document.getElementById('ins-area').textContent = `${sc.zones[zoneCode]} m²`;

  const zoneItems = meta.bomKey
    ? sc.bom.items.filter((it) => it.zone === meta.bomKey)
    : [];
  const zoneTotal = zoneItems.reduce((acc, it) => acc + it.line_total, 0);
  document.getElementById('ins-cost').textContent = zoneTotal > 0 ? fmtINR(zoneTotal) : 'Civil / Ops';

  const listEl = document.getElementById('ins-bom-list');
  if (zoneItems.length === 0) {
    listEl.innerHTML = '<li><span>Staff desks &amp; operations hub (civil fit-out / HR staffing)</span><span class="qty-pill">Ops</span></li>';
  } else {
    listEl.innerHTML = zoneItems
      .map((it) => `<li><span>${it.item}</span><span class="qty-pill">${it.qty}× · ${it.phase}</span></li>`)
      .join('');
  }
  document.getElementById('ins-site-note').textContent = meta.siteNote;
  renderCorridorPlanSVG();
}

function renderCorridorPlanSVG() {
  const wrap = document.getElementById('svg-corridor-plan');
  if (!wrap || !state.data) return;
  const sc = state.data.scenarios[state.scenario];
  const corrArea = state.scenario === '300' ? 30 : state.scenario === '500' ? 48 : 44;
  const netAreas = {
    '300': { A: 72, B: 62, C: 36, D: 27, E: 36, F: 20, G: 9, H: 8 },
    '400': { A: 90, B: 75, C: 51, D: 42, E: 51, F: 25, G: 12, H: 10 },
    '500': { A: 112, B: 96, C: 70, D: 54, E: 64, F: 30, G: 16, H: 10 }
  }[state.scenario];

  // ViewBox 0 0 1000 640 corresponds to 25m x 16m (40px per meter)
  const rooms = [
    { code: 'A', x: 10, y: 10, w: 486, h: 276, label: 'A · Free-Roam Arena', door: [280, 286, 76, 6] },
    { code: 'C', x: 500, y: 10, w: 276, h: 276, label: 'C · Capture / Mocap', door: [604, 286, 60, 6] },
    { code: 'D', x: 780, y: 10, w: 210, h: 276, label: 'D · Haptics & Sim', door: [845, 286, 60, 6] },
    { code: 'G', x: 10, y: 360, w: 100, h: 124, label: 'G · IT', door: [38, 354, 46, 6] },
    { code: 'H', x: 114, y: 360, w: 80, h: 124, label: 'H · Staff', door: [194, 405, 6, 46] },
    { code: 'F', x: 10, y: 488, w: 256, h: 142, label: 'F · Showcase + HOLOBOX 86', door: [110, 628, 96, 8] },
    { code: 'E', x: 270, y: 360, w: 290, h: 270, label: 'E · Teaching Room', door: [365, 354, 64, 6] },
    { code: 'B', x: 564, y: 360, w: 426, h: 270, label: 'B · XR & AI Dev Studio', door: [680, 354, 72, 6] }
  ];

  const roomEls = rooms.map((r) => {
    const active = state.selectedZone === r.code;
    const stroke = active ? '#7C152B' : '#262421';
    const sw = active ? 4 : 1.5;
    const col = ZONE_META[r.code].color;
    return `
      <g class="svg-zone" data-svg-zone="${r.code}" style="cursor:pointer;">
        <rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${col}" fill-opacity="${active ? 0.34 : 0.18}" stroke="${stroke}" stroke-width="${sw}" />
        <rect x="${r.door[0]}" y="${r.door[1]}" width="${r.door[2]}" height="${r.door[3]}" fill="#D99B26" />
        <text x="${r.x + r.w / 2}" y="${r.y + r.h / 2 - 4}" text-anchor="middle" font-family="Instrument Sans, sans-serif" font-size="15" font-weight="700" fill="#161514">${r.label}</text>
        <text x="${r.x + r.w / 2}" y="${r.y + r.h / 2 + 16}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="12" fill="#4D4944">~${netAreas[r.code]} m² net</text>
      </g>
    `;
  }).join('');

  wrap.innerHTML = `
    <svg viewBox="0 0 1000 665" style="width:100%;height:auto;background:#FBF9F4;border:1px solid #C8BFB0;">
      <!-- Outer Perimeter -->
      <rect x="6" y="6" width="988" height="628" fill="#EFECE4" stroke="#161514" stroke-width="4" />

      <!-- 1.8 m T-Shaped Central XR Gallery Corridor -->
      <rect x="10" y="290" width="980" height="66" fill="#E6E1D6" />
      <rect x="198" y="354" width="68" height="136" fill="#E6E1D6" />

      <!-- Crimson + Brass Wayfinding Spine -->
      <line x1="28" y1="323" x2="972" y2="323" stroke="#7C152B" stroke-width="4" stroke-dasharray="10 6" />
      <line x1="232" y1="323" x2="232" y2="540" stroke="#7C152B" stroke-width="4" stroke-dasharray="10 6" />
      <text x="560" y="317" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="12" font-weight="700" fill="#7C152B">CENTRAL XR GALLERY CORRIDOR (1.8 m WIDE · ~${corrArea} m²) — DIRECT DOOR TO EVERY ZONE</text>

      <!-- All 8 Zones with Independent Doors (gold bars) -->
      ${roomEls}

      <!-- Holobox Icon inside Zone F -->
      <rect x="172" y="540" width="54" height="26" fill="#7C152B" rx="2" />
      <text x="199" y="557" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="9" font-weight="700" fill="#FFFFFF">HOLOBOX</text>

      <!-- Entrance Callout -->
      <text x="158" y="655" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="13" font-weight="700" fill="#7C152B">▲ MAIN ENTRANCE (${sc.dimensions} · ${sc.area_m2} m² GROSS)</text>
      <text x="825" y="655" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="11" fill="#57534E">■ Gold bars = Independent corridor doors</text>
    </svg>
  `;

  wrap.querySelectorAll('[data-svg-zone]').forEach((el) => {
    el.addEventListener('click', () => {
      const z = el.dataset.svgZone;
      selectZone(z);
      if (state.walkthrough) state.walkthrough.flyTo(z);
    });
  });
}

function renderStressTest() {
  const sc = state.data.scenarios[state.scenario];
  const ceiling = 9000000;
  let extra = 0;
  if (state.stressGst) extra += 342000;
  if (state.stressDuty) extra += 89376;
  if (state.stressGlasses) extra += 90000;

  const committed = sc.bom.totals.subtotal + extra;
  const reserve = ceiling - committed;

  document.getElementById('stress-scenario-label').textContent = `${sc.area_m2} m² Scenario`;
  document.getElementById('stress-committed').textContent = fmtINR(committed);
  document.getElementById('stress-reserve').textContent = reserve >= 0 ? fmtINR(reserve) : `−${fmtINR(Math.abs(reserve))}`;
  document.getElementById('stress-reserve').style.color = reserve >= 0 ? 'var(--ev-verified)' : 'var(--ev-verify)';

  const statusEl = document.getElementById('stress-status');
  if (reserve >= 0) {
    statusEl.className = 'stress-status ok';
    statusEl.textContent = `WITHIN ₹90.0L CEILING (${fmtLakh(reserve)} BUFFER)`;
  } else {
    statusEl.className = 'stress-status warn';
    statusEl.textContent = `OVER BY ${fmtINR(Math.abs(reserve))} — DEFER TO PHASE 3`;
  }

  // Group spend by zone for stacked allocation bar
  const zoneOrder = [
    { key: 'F Showcase', label: 'F Showcase', color: '#C94D33' },
    { key: 'B Dev studio', label: 'B Dev PCs', color: '#3B965E' },
    { key: 'A Immersive arena', label: 'A Arena', color: '#3B82B6' },
    { key: 'E Teaching', label: 'E Teaching', color: '#C5A73D' },
    { key: 'C Capture/mocap', label: 'C Capture', color: '#D9863B' },
    { key: 'G Infra (network/power)', label: 'G Infra', color: '#6F767E' },
    { key: 'D Haptics & simulation', label: 'D Haptics', color: '#7366AE' }
  ];

  const segs = zoneOrder.map((z) => {
    const sum = sc.bom.items.filter((i) => i.zone === z.key).reduce((a, b) => a + b.line_total, 0);
    return { ...z, val: sum };
  });
  if (extra > 0) segs.push({ label: 'Stress Buffer', color: '#7C152B', val: extra });
  if (reserve > 0) segs.push({ label: 'Reserve', color: '#D8D1C4', val: reserve });

  const denom = Math.max(ceiling, committed);
  document.getElementById('allocation-bar').innerHTML = segs
    .map((s) => `<div class="alloc-seg" style="width:${(s.val / denom) * 100}%;background:${s.color};" title="${s.label}: ${fmtINR(s.val)}"></div>`)
    .join('');

  document.getElementById('alloc-legend').innerHTML = segs
    .map((s) => `<span><i class="alloc-dot" style="background:${s.color};"></i>${s.label} <strong class="tabular">${fmtLakh(s.val)}</strong></span>`)
    .join('');
}

function renderBOMTable() {
  const sc = state.data.scenarios[state.scenario];
  const filtered = sc.bom.items.filter((it) => {
    if (state.bomPhase !== 'ALL' && it.phase !== state.bomPhase) return false;
    if (state.bomZone !== 'ALL' && it.zone !== state.bomZone) return false;
    if (state.bomSearch) {
      const hay = `${it.item} ${it.spec} ${it.zone} ${it.source}`.toLowerCase();
      if (!hay.includes(state.bomSearch)) return false;
    }
    return true;
  });

  const tbody = document.getElementById('bom-tbody');
  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--ink-muted);padding:1.5rem;">No BOM lines match the active filters.</td></tr>';
    return;
  }

  tbody.innerHTML = filtered
    .map((it) => {
      const proofClass = it.basis.includes('Live page') || it.basis.includes('Verified')
        ? 'ev-verified'
        : it.basis.includes('Converted')
          ? 'ev-assumption'
          : 'ev-verify';
      const proofLabel = it.basis.includes('Live page')
        ? 'Live Seller'
        : it.basis.includes('Verified')
          ? 'Verified ₹0'
          : it.basis.includes('Converted')
            ? 'USD Conv.'
            : 'Re-confirm';
      const linkHtml = it.link
        ? `<a href="${it.link}" target="_blank" rel="noopener" class="ev-tag ${proofClass}" style="text-decoration:none;">${proofLabel} ↗</a>`
        : `<span class="ev-tag ${proofClass}">${proofLabel}</span>`;
      return `
        <tr>
          <td class="mono" style="font-size:0.74rem;white-space:nowrap;">${it.zone}</td>
          <td>
            <strong>${it.item}</strong>
            <div style="font-size:0.77rem;color:var(--ink-muted);">${it.spec}</div>
          </td>
          <td class="mono" style="font-size:0.76rem;">${it.phase}</td>
          <td class="mono tabular" style="text-align:right;">${it.qty}</td>
          <td class="mono tabular" style="text-align:right;white-space:nowrap;">${fmtINR(it.unit_price)}</td>
          <td class="mono tabular" style="text-align:right;font-weight:600;white-space:nowrap;">${fmtINR(it.line_total)}</td>
          <td>${linkHtml}</td>
        </tr>
      `;
    })
    .join('');
}

function renderOptionalItems() {
  const tbody = document.getElementById('optional-tbody');
  tbody.innerHTML = state.data.optional_items
    .map((it) => `
      <tr>
        <td><strong>${it.item}</strong></td>
        <td class="mono tabular" style="white-space:nowrap;">${it.price_label}</td>
        <td style="font-size:0.8rem;">${it.link ? `<a href="${it.link}" target="_blank" rel="noopener">${it.source} ↗</a>` : it.source}</td>
        <td style="font-size:0.8rem;color:var(--ink-secondary);">${it.notes || it.basis}</td>
      </tr>
    `)
    .join('');
}

function renderSchools() {
  const listEl = document.getElementById('school-list');
  listEl.innerHTML = SCHOOLS.map((s, idx) => `
    <button class="school-item ${idx === 0 ? 'active' : ''}" data-school-idx="${idx}" role="option">
      <span>${s.name}</span>
      <span class="zone-codes">${s.zones.join('·')}</span>
    </button>
  `).join('');

  listEl.querySelectorAll('.school-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      listEl.querySelectorAll('.school-item').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      showSchoolDetail(Number(btn.dataset.schoolIdx));
    });
  });

  showSchoolDetail(0);
}

function showSchoolDetail(idx) {
  const s = SCHOOLS[idx];
  const detailEl = document.getElementById('school-detail');
  const zoneChips = s.zones
    .map((z) => `<span class="zone-badge-chip" style="background:${ZONE_META[z].color};">Zone ${z} · ${ZONE_META[z].name}</span>`)
    .join('');

  detailEl.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;flex-wrap:wrap;">
      <span class="mono" style="font-size:0.72rem;text-transform:uppercase;color:var(--crimson);font-weight:700;">${s.badge}</span>
      <a href="#spatial-3d" class="mono" style="font-size:0.74rem;" data-jump-zone="${s.zones[0]}">Inspect Zone ${s.zones[0]} in 3D ↑</a>
    </div>
    <h3>${s.name}</h3>
    <div class="zone-chip-row">${zoneChips}</div>
    <div>
      <div class="mono" style="font-size:0.7rem;text-transform:uppercase;color:var(--ink-muted);margin-bottom:0.45rem;">Concrete Course, Lab &amp; Showcase Use Cases</div>
      <ul style="margin:0;padding-left:1.15rem;display:flex;flex-direction:column;gap:0.45rem;font-size:0.9rem;color:var(--ink-secondary);">
        ${s.uses.map((u) => `<li>${u}</li>`).join('')}
      </ul>
    </div>
    <div style="margin-top:auto;padding:0.85rem 1rem;background:var(--paper-alt);border-left:3px solid var(--crimson);font-size:0.83rem;">
      <strong>Peer University Precedent / Basis:</strong> ${s.precedent}
    </div>
  `;

  detailEl.querySelector('[data-jump-zone]')?.addEventListener('click', (e) => {
    const z = e.currentTarget.dataset.jumpZone;
    selectZone(z);
    if (state.walkthrough) state.walkthrough.flyTo(z);
  });
}

function renderRevenueSimulator() {
  const wrap = document.getElementById('revenue-sliders');
  const streams = state.data.revenue_streams;
  wrap.innerHTML = streams
    .map((s, i) => {
      const maxVal = Math.max(s.units * 2.5, 12);
      const val = state.revUnits[i];
      return `
        <div class="slider-row">
          <div class="slider-top">
            <span>${s.stream} <span class="mono" style="font-weight:400;color:var(--ink-muted);">(${fmtINR(s.unit_price)}/unit)</span></span>
            <span class="mono tabular" id="rev-val-${i}">${val} units · <strong>${fmtINR(val * s.unit_price)}</strong></span>
          </div>
          <input type="range" min="0" max="${Math.round(maxVal)}" step="1" value="${val}" data-rev-idx="${i}" />
          <div style="font-size:0.72rem;color:var(--ink-muted);">Benchmark: ${s.benchmark}</div>
        </div>
      `;
    })
    .join('');

  wrap.querySelectorAll('input[type="range"]').forEach((inp) => {
    inp.addEventListener('input', (e) => {
      const idx = Number(e.target.dataset.revIdx);
      const v = Number(e.target.value);
      state.revUnits[idx] = v;
      const st = streams[idx];
      document.getElementById(`rev-val-${idx}`).innerHTML = `${v} units · <strong>${fmtINR(v * st.unit_price)}</strong>`;
      updateSimTotals();
    });
  });

  updateSimTotals();
}

function updateSimTotals() {
  const total = state.data.revenue_streams.reduce((sum, s, i) => sum + s.unit_price * state.revUnits[i], 0);
  const baseline = state.data.recurring.baseline_total_400;
  const net = total - baseline;
  document.getElementById('sim-total-rev').textContent = fmtINR(total);
  const netEl = document.getElementById('sim-net');
  netEl.textContent = `${net >= 0 ? '+' : '−'}${fmtINR(Math.abs(net))} / yr`;
  netEl.style.color = net >= 0 ? 'var(--ev-verified)' : 'var(--ev-verify)';
}

function openEvidenceDrawer(key) {
  const drawer = document.getElementById('evidence-drawer');
  const backdrop = document.getElementById('drawer-backdrop');
  const titleEl = document.getElementById('drawer-title');
  const bodyEl = document.getElementById('drawer-body');

  if (key === 'ALL') {
    titleEl.textContent = 'Complete Evidence & Audit Index';
    bodyEl.innerHTML = Object.entries(EVIDENCE_DB)
      .map(([, item]) => renderEvidenceCard(item))
      .join('');
  } else if (EVIDENCE_DB[key]) {
    titleEl.textContent = EVIDENCE_DB[key].title;
    bodyEl.innerHTML = renderEvidenceCard(EVIDENCE_DB[key]) +
      `<div style="margin-top:1.5rem;padding-top:1rem;border-top:1px solid var(--rule);">
        <button class="pill-btn" id="drawer-show-all" type="button">View All Verified Sources (${Object.keys(EVIDENCE_DB).length})</button>
      </div>`;
    bodyEl.querySelector('#drawer-show-all')?.addEventListener('click', () => openEvidenceDrawer('ALL'));
  }

  drawer.classList.add('open');
  drawer.setAttribute('aria-hidden', 'false');
  backdrop.classList.add('open');
}

function renderEvidenceCard(item) {
  const cls = item.status === 'Verified'
    ? 'ev-verified'
    : item.status === 'Proposal'
      ? 'ev-proposal'
      : item.status === 'Assumption'
        ? 'ev-assumption'
        : 'ev-verify';
  const linksHtml = (item.links || [])
    .map((l) => `<a href="${l.url}" target="_blank" rel="noopener" style="display:block;font-size:0.82rem;margin-top:0.35rem;">→ ${l.label} ↗</a>`)
    .join('');
  return `
    <div style="padding-bottom:1.1rem;margin-bottom:1.1rem;border-bottom:1px solid var(--rule);">
      <span class="ev-tag ${cls}" style="margin-bottom:0.45rem;">${item.status}</span>
      <h4 style="font-family:var(--font-display);font-size:1.12rem;margin:0 0 0.35rem;">${item.title}</h4>
      <p style="font-size:0.85rem;color:var(--ink-secondary);margin:0;">${item.summary}</p>
      ${linksHtml}
    </div>
  `;
}

function closeEvidenceDrawer() {
  document.getElementById('evidence-drawer').classList.remove('open');
  document.getElementById('evidence-drawer').setAttribute('aria-hidden', 'true');
  document.getElementById('drawer-backdrop').classList.remove('open');
}

init();
