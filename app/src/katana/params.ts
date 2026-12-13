// Boss Katana MkII Parameter Addresses & Definitions
// Derived from sysex-extended.txt

export const ADDR = {
  // System
  PATCH_SEL: 0x00010000, // 2x7 (0..8)

  // Patch Name (16 bytes ASCII)
  PATCH_NAME: 0x60000000,

  // Booster (OD/DS)
  BOOST_SW: 0x60000010,
  BOOST_TYPE: 0x60000011,
  BOOST_DRIVE: 0x60000012,       // 0..120
  BOOST_BOTTOM: 0x60000013,      // -50..50 (ofs 50)
  BOOST_TONE: 0x60000014,        // -50..50 (ofs 50)
  BOOST_SOLO_SW: 0x60000015,
  BOOST_SOLO_LEVEL: 0x60000016,  // 0..100
  BOOST_LEVEL: 0x60000017,       // 0..100
  BOOST_DIRECT: 0x60000018,      // 0..100

  // Preamp / Amp
  AMP_TYPE: 0x60000021,          // 0..32 (MkII voices + variations + sneaky amps)
  AMP_GAIN: 0x60000022,          // 0..120
  AMP_BASS: 0x60000024,          // 0..100
  AMP_MIDDLE: 0x60000025,        // 0..100
  AMP_TREBLE: 0x60000026,        // 0..100
  AMP_PRESENCE: 0x60000027,      // 0..100
  AMP_LEVEL: 0x60000028,         // 0..100
  AMP_BRIGHT: 0x60000029,        // 0..1
  AMP_SOLO_SW: 0x6000002b,       // 0..1
  AMP_SOLO_LEVEL: 0x6000002c,    // 0..100

  // EQ
  EQ_SW: 0x60000040,
  EQ_TYPE: 0x60000041,           // 0=Parametric, 1=Graphic
  EQ_PEQ_LOW_CUT: 0x60000042,    // 0..17
  EQ_PEQ_LOW_GAIN: 0x60000043,   // -20..20 (ofs 20)
  EQ_PEQ_LM_FREQ: 0x60000044,    // 0..27
  EQ_PEQ_LM_Q: 0x60000045,       // 0..5
  EQ_PEQ_LM_GAIN: 0x60000046,    // -20..20 (ofs 20)
  EQ_PEQ_HM_FREQ: 0x60000047,    // 0..27
  EQ_PEQ_HM_Q: 0x60000048,       // 0..5
  EQ_PEQ_HM_GAIN: 0x60000049,    // -20..20 (ofs 20)
  EQ_PEQ_HIGH_GAIN: 0x6000004a,  // -20..20 (ofs 20)
  EQ_PEQ_HIGH_CUT: 0x6000004b,   // 0..14
  EQ_PEQ_LEVEL: 0x6000004c,      // -20..20 (ofs 20)
  EQ_GEQ_BASE: 0x6000004d,       // 10 bands (31Hz..16kHz) + level at +10, -24..24 (ofs 24)

  // FX1 (MOD) & FX2 (FX)
  MOD_SW: 0x60000100,
  MOD_TYPE: 0x60000101,
  FX_SW: 0x60000300,
  FX_TYPE: 0x60000301,

  // Delay
  DLY_SW: 0x60000520,
  DLY_TYPE: 0x60000521,          // 0..10
  DLY_TIME: 0x60000522,          // 2x7: 1..2000 ms
  DLY_FEEDBACK: 0x60000524,      // 0..100
  DLY_HIGH_CUT: 0x60000525,      // 0..14
  DLY_LEVEL: 0x60000526,         // 0..120
  DLY_DIRECT: 0x60000527,        // 0..100
  DLY_MOD_RATE: 0x60000533,      // 0..100
  DLY_MOD_DEPTH: 0x60000534,     // 0..100

  // Reverb
  REV_SW: 0x60000540,
  REV_TYPE: 0x60000541,          // 0..6
  REV_TIME: 0x60000542,          // 1..100 (ofs -1 -> raw = val - 1)
  REV_PRE_DELAY: 0x60000543,     // 2x7: 0..500 ms
  REV_LOW_CUT: 0x60000545,       // 0..17
  REV_HIGH_CUT: 0x60000546,      // 0..14
  REV_DENSITY: 0x60000547,       // 0..10
  REV_LEVEL: 0x60000548,         // 0..100
  REV_DIRECT: 0x60000549,        // 0..100
  REV_SPRING_COLOR: 0x6000054b,  // 0..100

  // Foot Volume (Post-Amp Digital Output / Master Level)
  FOOT_VOL: 0x60000561,          // 0..100

  // Noise Suppressor
  NS_SW: 0x60000566,
  NS_THRESHOLD: 0x60000567,      // 0..100
  NS_RELEASE: 0x60000568,        // 0..100

  // Chain, Color Slots, Cab Resonance
  CHAIN_PTN: 0x60000620,         // 0..3
  SEND_RETURN_POS: 0x60000621,   // 0=Post Amp, 1=Post Reverb
  EQ_POSITION: 0x60000622,       // 0=Amp In, 1=Amp Out
  PEDAL_FX_POS: 0x60000623,      // 0=Input, 1=Post Amp
  SEL_BOOST: 0x60000639,         // 0=Green, 1=Red, 2=Yellow
  SEL_MOD: 0x6000063a,
  SEL_FX: 0x6000063b,
  SEL_DELAY: 0x6000063c,
  SEL_REVERB: 0x6000063d,
  CAB_RESONANCE: 0x60000643,     // 0=Vintage, 1=Modern, 2=Deep

  // Panel Status
  LED_VARIATION: 0x6000065c,
} as const;

export const CHANNELS = [
  { id: 4, label: 'PANEL', short: 'PNL' },
  { id: 0, label: 'CH A1', short: 'A1' },
  { id: 1, label: 'CH A2', short: 'A2' },
  { id: 2, label: 'CH A3', short: 'A3' },
  { id: 3, label: 'CH A4', short: 'A4' },
  { id: 5, label: 'CH B1', short: 'B1' },
  { id: 6, label: 'CH B2', short: 'B2' },
  { id: 7, label: 'CH B3', short: 'B3' },
  { id: 8, label: 'CH B4', short: 'B4' },
] as const;

export const AMP_VOICES = [
  { name: 'ACOUSTIC', stdId: 1, varId: 28 },
  { name: 'CLEAN', stdId: 8, varId: 29 },
  { name: 'CRUNCH', stdId: 11, varId: 30 },
  { name: 'LEAD', stdId: 24, varId: 31 },
  { name: 'BROWN', stdId: 23, varId: 32 },
] as const;

export const CAB_RESONANCES = ['VINTAGE', 'MODERN', 'DEEP'] as const;

export const CHAIN_PATTERNS = [
  'BST → AMP → EQ → MOD → FX → DLY → REV',
  'BST → MOD → AMP → EQ → FX → DLY → REV',
  'BST → MOD → FX → AMP → EQ → DLY → REV',
  'MOD → BST → AMP → FX → EQ → DLY → REV',
] as const;

export const BOOSTER_TYPES = [
  'Mid Boost',
  'Clean Boost',
  'Treble Boost',
  'Crunch OD',
  'Natural OD',
  'Warm OD',
  'Fat DS',
  'Lead DS',
  'Metal DS',
  'Oct Fuzz',
  'Blues Drive',
  'Overdrive',
  'T-Scream',
  'Turbo OD',
  'Distortion',
  'RAT',
  'Guv DS',
  'DST+',
  'Metal Zone',
  '60s Fuzz',
  'Muff Fuzz',
  'HM-2',
  'Metal Core',
] as const;

export const REVERB_TYPES = [
  'Ambience',
  'Room',
  'Hall 1',
  'Hall 2',
  'Plate',
  'Spring',
  'Modulate',
] as const;

export const DELAY_TYPES = [
  'Digital',
  'Pan',
  'Stereo',
  'Dual Series',
  'Dual Parallel',
  'Dual L/R',
  'Reverse',
  'Analog',
  'Tape Echo',
  'Modulate',
  'SDE-3000',
] as const;

export const MOD_FX_TYPES = [
  'Touch Wah', 'Auto Wah', 'Sub Wah', 'Compressor', 'Limiter',
  'Graphic EQ', 'Parametric EQ', 'Tone Modify', 'Guitar Sim', 'Slow Gear',
  'Defretter', 'Wave Synth', 'Sitar Sim', 'Octave', 'Pitch Shifter',
  'Harmonist', 'Sound Hold', 'AC Processor', 'Phaser', 'Flanger',
  'Tremolo', 'Rotary 1', 'Uni-V', 'Pan', 'Slicer',
  'Vibrato', 'Ring Mod', 'Humanizer', '2x2 Chorus', 'Sub Delay',
  'Ac Guitar Sim', 'Rotary 2', 'Tera Echo', 'Overtone', 'Phaser 90E',
  'Flanger 117E', 'Wah 95E', 'DC-30', 'Heavy Octave', 'Pedal Bend',
] as const;

export const GEQ_BANDS = [
  '31', '62', '125', '250', '500', '1k', '2k', '4k', '8k', '16k',
] as const;

export const COLOR_SLOTS = [
  { id: 0, name: 'GREEN', hex: '#22c55e' },
  { id: 1, name: 'RED', hex: '#ef4444' },
  { id: 2, name: 'YELLOW', hex: '#f59e0b' },
] as const;

export const SYNC_BLOCKS: Array<[number, number]> = [
  [ADDR.PATCH_SEL, 0x02],
  [ADDR.PATCH_NAME, 0x10],
  [0x60000010, 0x48],
  [0x60000100, 0x02],
  [0x60000300, 0x02],
  [0x60000520, 0x1a],
  [0x60000540, 0x32],
  [0x60000620, 0x24],
  [0x60000650, 0x12],
];
