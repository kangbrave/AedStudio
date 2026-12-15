// 240+ Procedural Audio-Reactive Visualizer Presets for Aed Studio

export type VisualizerEngineType =
  | 'radial-bars'
  | 'dual-mirror-eq'
  | 'neon-ring-wave'
  | 'trap-bass-shock'
  | 'oscilloscope-pro'
  | 'cyber-horizon-3d'
  | 'dna-double-helix'
  | 'mandala-kaleido'
  | 'galaxy-vortex'
  | 'laser-club-beams'
  | 'led-matrix-retro'
  | 'seismic-pulse-orb'
  | 'aurora-ribbons'
  | 'diamond-prism'
  | 'fountain-sparks'
  | 'vinyl-hud-deck';

export type VisualizerCategoryId =
  | 'all'
  | 'circular'
  | 'trap'
  | 'equalizer'
  | 'waveform'
  | 'cyber3d'
  | 'mandala'
  | 'cosmic';

export type ParticleOverlayMode =
  | 'none'
  | 'stardust'
  | 'rising-embers'
  | 'bokeh-orbs'
  | 'cyber-bits'
  | 'warp-streaks';

export type MotionLoopId =
  | 'cyber-grid'
  | 'star-warp'
  | 'bokeh-drift'
  | 'matrix-rain'
  | 'aurora-sky'
  | 'plasma-wave';

export type StaticBackdropId =
  | 'obsidian-cyan'
  | 'deep-cosmos'
  | 'midnight-indigo'
  | 'crimson-noir'
  | 'emerald-abyss'
  | 'sunset-dusk'
  | 'violet-nebula'
  | 'pure-pitch';

export interface ColorPalette {
  id: string;
  name: string;
  primary: string;
  secondary: string;
  accent: string;
  glow: string;
}

export interface VisualizerPreset {
  id: string;
  index: number; // 1..240
  name: string;
  category: Exclude<VisualizerCategoryId, 'all'>;
  engine: VisualizerEngineType;
  palette: ColorPalette;
  barCount: number;
  symmetry: number; // 1, 2, 4, 6, 8, 12
  thickness: number;
  glowStrength: number;
  bassPunch: number;
  rotationSpeed: number;
  particleMode: ParticleOverlayMode;
  variantStyle: number; // 0, 1, 2 internal geometry sub-mode
}

export const COLOR_PALETTES: ColorPalette[] = [
  {
    id: 'aed-cyan',
    name: 'Aed Cosmic Cyan',
    primary: '#38bdf8',
    secondary: '#6366f1',
    accent: '#22d3ee',
    glow: 'rgba(56, 189, 248, 0.75)'
  },
  {
    id: 'cyber-magenta',
    name: 'Cyberpunk Neon',
    primary: '#f43f5e',
    secondary: '#a855f7',
    accent: '#22d3ee',
    glow: 'rgba(244, 63, 94, 0.75)'
  },
  {
    id: 'trap-gold',
    name: 'Trap Royal Gold',
    primary: '#fbbf24',
    secondary: '#f97316',
    accent: '#fef08a',
    glow: 'rgba(251, 191, 36, 0.75)'
  },
  {
    id: 'emerald-matrix',
    name: 'Matrix Emerald',
    primary: '#10b981',
    secondary: '#06b6d4',
    accent: '#6ee7b7',
    glow: 'rgba(16, 185, 129, 0.75)'
  },
  {
    id: 'inferno-lava',
    name: 'Inferno Bass',
    primary: '#ef4444',
    secondary: '#f59e0b',
    accent: '#fca5a5',
    glow: 'rgba(239, 68, 68, 0.8)'
  },
  {
    id: 'violet-dream',
    name: 'Ultraviolet Pulse',
    primary: '#c084fc',
    secondary: '#6366f1',
    accent: '#f472b6',
    glow: 'rgba(192, 132, 252, 0.75)'
  },
  {
    id: 'arctic-ice',
    name: 'Arctic Crystal',
    primary: '#e0f2fe',
    secondary: '#38bdf8',
    accent: '#7dd3fc',
    glow: 'rgba(125, 211, 252, 0.8)'
  },
  {
    id: 'vapor-sunset',
    name: 'Synthwave Sunset',
    primary: '#fb7185',
    secondary: '#fb923c',
    accent: '#c084fc',
    glow: 'rgba(251, 113, 133, 0.75)'
  },
  {
    id: 'tokyo-electric',
    name: 'Tokyo Shibuya',
    primary: '#00f5d4',
    secondary: '#f15bb5',
    accent: '#fee440',
    glow: 'rgba(0, 245, 212, 0.75)'
  },
  {
    id: 'blood-moon',
    name: 'Crimson Eclipse',
    primary: '#dc2626',
    secondary: '#9333ea',
    accent: '#f87171',
    glow: 'rgba(220, 38, 38, 0.75)'
  },
  {
    id: 'royal-cobalt',
    name: 'Sapphire Horizon',
    primary: '#3b82f6',
    secondary: '#1d4ed8',
    accent: '#60a5fa',
    glow: 'rgba(59, 130, 246, 0.75)'
  },
  {
    id: 'toxic-acid',
    name: 'Acid Rave Lime',
    primary: '#a3e635',
    secondary: '#10b981',
    accent: '#bef264',
    glow: 'rgba(163, 230, 53, 0.75)'
  },
  {
    id: 'rose-velvet',
    name: 'Rose Quartz Glow',
    primary: '#f472b6',
    secondary: '#fb7185',
    accent: '#fbcfe8',
    glow: 'rgba(244, 114, 182, 0.75)'
  },
  {
    id: 'monochrome-studio',
    name: 'Pure Studio White',
    primary: '#f8fafc',
    secondary: '#94a3b8',
    accent: '#ffffff',
    glow: 'rgba(248, 250, 252, 0.7)'
  },
  {
    id: 'solar-flare',
    name: 'Solaris Corona',
    primary: '#f97316',
    secondary: '#ec4899',
    accent: '#fde047',
    glow: 'rgba(249, 115, 22, 0.8)'
  }
];

interface EngineBlueprint {
  engine: VisualizerEngineType;
  category: Exclude<VisualizerCategoryId, 'all'>;
  baseTitle: string;
  barCounts: [number, number, number];
  symmetries: [number, number, number];
  particles: [ParticleOverlayMode, ParticleOverlayMode, ParticleOverlayMode];
  rotSpeeds: [number, number, number];
}

const ENGINE_BLUEPRINTS: EngineBlueprint[] = [
  {
    engine: 'radial-bars',
    category: 'circular',
    baseTitle: 'Orbit Spectrum',
    barCounts: [72, 108, 144],
    symmetries: [2, 4, 2],
    particles: ['stardust', 'bokeh-orbs', 'warp-streaks'],
    rotSpeeds: [0.25, -0.4, 0.65]
  },
  {
    engine: 'neon-ring-wave',
    category: 'circular',
    baseTitle: 'Sonic Halo Ring',
    barCounts: [96, 128, 160],
    symmetries: [2, 2, 4],
    particles: ['stardust', 'rising-embers', 'bokeh-orbs'],
    rotSpeeds: [0.3, 0.5, -0.35]
  },
  {
    engine: 'trap-bass-shock',
    category: 'trap',
    baseTitle: 'Trap Nation Shock',
    barCounts: [80, 120, 96],
    symmetries: [2, 2, 4],
    particles: ['warp-streaks', 'rising-embers', 'stardust'],
    rotSpeeds: [0.15, -0.25, 0.45]
  },
  {
    engine: 'seismic-pulse-orb',
    category: 'trap',
    baseTitle: 'Subwoofer Core',
    barCounts: [64, 96, 128],
    symmetries: [2, 4, 6],
    particles: ['rising-embers', 'warp-streaks', 'bokeh-orbs'],
    rotSpeeds: [0.2, 0.4, -0.3]
  },
  {
    engine: 'dual-mirror-eq',
    category: 'equalizer',
    baseTitle: 'Studio Mirror EQ',
    barCounts: [48, 72, 96],
    symmetries: [1, 2, 2],
    particles: ['none', 'stardust', 'cyber-bits'],
    rotSpeeds: [0, 0, 0]
  },
  {
    engine: 'led-matrix-retro',
    category: 'equalizer',
    baseTitle: 'Hi-Fi LED Matrix',
    barCounts: [32, 48, 64],
    symmetries: [1, 2, 1],
    particles: ['cyber-bits', 'none', 'stardust'],
    rotSpeeds: [0, 0, 0]
  },
  {
    engine: 'oscilloscope-pro',
    category: 'waveform',
    baseTitle: 'Analog Wave Osc',
    barCounts: [128, 180, 220],
    symmetries: [1, 2, 3],
    particles: ['stardust', 'none', 'bokeh-orbs'],
    rotSpeeds: [0, 0, 0]
  },
  {
    engine: 'aurora-ribbons',
    category: 'waveform',
    baseTitle: 'Silk Harmonic Wave',
    barCounts: [96, 128, 160],
    symmetries: [1, 2, 2],
    particles: ['bokeh-orbs', 'stardust', 'rising-embers'],
    rotSpeeds: [0.1, 0.2, -0.15]
  },
  {
    engine: 'cyber-horizon-3d',
    category: 'cyber3d',
    baseTitle: 'Outrun Grid 3D',
    barCounts: [48, 64, 80],
    symmetries: [2, 2, 1],
    particles: ['cyber-bits', 'warp-streaks', 'stardust'],
    rotSpeeds: [0, 0, 0]
  },
  {
    engine: 'diamond-prism',
    category: 'cyber3d',
    baseTitle: 'Sacred Polygon Tunnel',
    barCounts: [60, 90, 120],
    symmetries: [4, 6, 8],
    particles: ['warp-streaks', 'cyber-bits', 'stardust'],
    rotSpeeds: [0.45, -0.6, 0.8]
  },
  {
    engine: 'mandala-kaleido',
    category: 'mandala',
    baseTitle: 'Kaleido Lotus',
    barCounts: [72, 96, 120],
    symmetries: [6, 8, 12],
    particles: ['stardust', 'bokeh-orbs', 'rising-embers'],
    rotSpeeds: [0.35, -0.5, 0.7]
  },
  {
    engine: 'dna-double-helix',
    category: 'mandala',
    baseTitle: 'Quantum Helix',
    barCounts: [44, 60, 76],
    symmetries: [2, 2, 4],
    particles: ['cyber-bits', 'stardust', 'bokeh-orbs'],
    rotSpeeds: [0.5, 0.8, 1.1]
  },
  {
    engine: 'galaxy-vortex',
    category: 'cosmic',
    baseTitle: 'Nebula Spiral',
    barCounts: [90, 130, 160],
    symmetries: [3, 4, 6],
    particles: ['stardust', 'warp-streaks', 'bokeh-orbs'],
    rotSpeeds: [0.6, -0.85, 1.1]
  },
  {
    engine: 'laser-club-beams',
    category: 'cosmic',
    baseTitle: 'Festival Laser Stage',
    barCounts: [24, 36, 48],
    symmetries: [2, 2, 4],
    particles: ['rising-embers', 'bokeh-orbs', 'warp-streaks'],
    rotSpeeds: [0.3, 0.5, 0.7]
  },
  {
    engine: 'fountain-sparks',
    category: 'cosmic',
    baseTitle: 'Pyro Beat Fountain',
    barCounts: [64, 96, 128],
    symmetries: [2, 4, 2],
    particles: ['rising-embers', 'warp-streaks', 'stardust'],
    rotSpeeds: [0.2, -0.35, 0.5]
  },
  {
    engine: 'vinyl-hud-deck',
    category: 'cosmic',
    baseTitle: 'Cyber Turntable HUD',
    barCounts: [72, 100, 128],
    symmetries: [2, 2, 4],
    particles: ['stardust', 'cyber-bits', 'bokeh-orbs'],
    rotSpeeds: [0.75, 1.0, -0.8]
  }
];

const STYLE_ADJECTIVES = [
  'Prime',
  'Hyper',
  'Nova',
  'Vortex',
  'Zenith',
  'Flux',
  'Apex',
  'Mirage',
  'Overdrive',
  'Phantom',
  'Omega',
  'radiance',
  'Chrono',
  'Astral',
  'Quantum'
];

// Generate 16 engines * 15 palette/physics combinations = 240 genuinely distinct presets
export const VISUALIZER_PRESETS: VisualizerPreset[] = (() => {
  const list: VisualizerPreset[] = [];
  let counter = 1;

  for (let bIdx = 0; bIdx < ENGINE_BLUEPRINTS.length; bIdx++) {
    const bp = ENGINE_BLUEPRINTS[bIdx];
    for (let pIdx = 0; pIdx < COLOR_PALETTES.length; pIdx++) {
      const palette = COLOR_PALETTES[pIdx];
      const variant = pIdx % 3;
      const adj = STYLE_ADJECTIVES[(bIdx * 3 + pIdx) % STYLE_ADJECTIVES.length];
      const formattedNum = String(counter).padStart(3, '0');

      list.push({
        id: `vis-${formattedNum}-${bp.engine}-${palette.id}`,
        index: counter,
        name: `#${formattedNum} ${bp.baseTitle} · ${palette.name} (${adj[0].toUpperCase() + adj.slice(1)})`,
        category: bp.category,
        engine: bp.engine,
        palette,
        barCount: bp.barCounts[variant],
        symmetry: bp.symmetries[variant],
        thickness: variant === 0 ? 2.5 : variant === 1 ? 3.8 : 1.8,
        glowStrength: variant === 0 ? 14 : variant === 1 ? 22 : 10,
        bassPunch: variant === 0 ? 1.0 : variant === 1 ? 1.35 : 0.85,
        rotationSpeed: bp.rotSpeeds[variant],
        particleMode: bp.particles[variant],
        variantStyle: variant
      });

      counter++;
    }
  }

  return list;
})();

export const VISUALIZER_CATEGORIES: {
  id: VisualizerCategoryId;
  label: string;
  count: number;
}[] = [
  { id: 'all', label: `Semua Visual (${VISUALIZER_PRESETS.length})`, count: VISUALIZER_PRESETS.length },
  {
    id: 'circular',
    label: 'Circular & Orbit',
    count: VISUALIZER_PRESETS.filter((p) => p.category === 'circular').length
  },
  {
    id: 'trap',
    label: 'Trap & Bass Shock',
    count: VISUALIZER_PRESETS.filter((p) => p.category === 'trap').length
  },
  {
    id: 'equalizer',
    label: 'Equalizer & LED',
    count: VISUALIZER_PRESETS.filter((p) => p.category === 'equalizer').length
  },
  {
    id: 'waveform',
    label: 'Waveform & Ribbon',
    count: VISUALIZER_PRESETS.filter((p) => p.category === 'waveform').length
  },
  {
    id: 'cyber3d',
    label: '3D Cyber & Tunnel',
    count: VISUALIZER_PRESETS.filter((p) => p.category === 'cyber3d').length
  },
  {
    id: 'mandala',
    label: 'Mandala & Helix',
    count: VISUALIZER_PRESETS.filter((p) => p.category === 'mandala').length
  },
  {
    id: 'cosmic',
    label: 'Cosmic, Laser & HUD',
    count: VISUALIZER_PRESETS.filter((p) => p.category === 'cosmic').length
  }
];

export const STATIC_BACKDROPS: {
  id: StaticBackdropId;
  name: string;
  colors: [string, string, string];
}[] = [
  { id: 'obsidian-cyan', name: 'Obsidian Aed Cyan', colors: ['#01040d', '#06152d', '#020617'] },
  { id: 'deep-cosmos', name: 'Deep Space Indigo', colors: ['#02030a', '#11183c', '#030712'] },
  { id: 'midnight-indigo', name: 'Royal Midnight', colors: ['#040816', '#1e1b4b', '#020617'] },
  { id: 'crimson-noir', name: 'Crimson Studio Noir', colors: ['#090206', '#2e0716', '#040104'] },
  { id: 'emerald-abyss', name: 'Emerald Cyber Abyss', colors: ['#010a08', '#062c24', '#020806'] },
  { id: 'sunset-dusk', name: 'Vaporwave Dusk', colors: ['#0c0414', '#3b0a2a', '#120822'] },
  { id: 'violet-nebula', name: 'Ultraviolet Nebula', colors: ['#060312', '#261047', '#04020b'] },
  { id: 'pure-pitch', name: 'Pure Pitch Black', colors: ['#000000', '#05070e', '#000000'] }
];

export const MOTION_VIDEO_LOOPS: {
  id: MotionLoopId;
  name: string;
  description: string;
}[] = [
  {
    id: 'cyber-grid',
    name: '3D Synthwave Highway',
    description: 'Jalanan grid perspektif bergerak menuju cakrawala neon'
  },
  {
    id: 'star-warp',
    name: 'Hyperspace Star Warp',
    description: 'Terowongan bintang kosmik melaju mengikuti dentuman lagu'
  },
  {
    id: 'bokeh-drift',
    name: 'Cinematic Neon Bokeh',
    description: 'Partikel cahaya lensa sinematik mengambang lembut'
  },
  {
    id: 'matrix-rain',
    name: 'Cyber Digital Rain',
    description: 'Aliran kode matriks vertikal futuristik bernuansa siber'
  },
  {
    id: 'aurora-sky',
    name: 'Northern Aurora Waves',
    description: 'Tirai cahaya aurora bergerak dinamis di langit malam'
  },
  {
    id: 'plasma-wave',
    name: 'Liquid Plasma Mesh',
    description: 'Gelombang gradien cair organik yang terus bermutasi'
  }
];
