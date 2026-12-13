// Boss Katana MkII Parameter Addresses & Definitions
// Derived from sysex-extended.txt (Zero DOM dependencies — reusable in React Native)

export const ADDR = {
  // System / Global
  SYS_EQ_SW: 0x00000010,
  SYS_EQ_TYPE: 0x00000011,       // 0=Parametric, 1=Graphic
  SYS_EQ_POS: 0x00000012,        // 0=Input, 1=Output
  SYS_EQ_GEQ_BASE: 0x0000001e,   // 10 bands + level at +10, -24..24 (ofs 24)
  SYS_LINE_OUT_MODE: 0x00000029, // 0=Rec, 1=Live, 2=Blend
  SYS_EXPAND_MODE: 0x0000002a,   // 0=Off, 1=On
  PATCH_SEL: 0x00010000,         // 2x7 (0..8)

  // Editor & Hardware Button Commands
  PATCH_WRITE: 0x7f000104,       // 2x7 target slot (0..3, 5..8)
  TAP_DELAY1: 0x7f010106,        // write 0x01 to tap
  TAP_DELAY2: 0x7f010107,        // write 0x01 to tap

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

  // FX1 (MOD) & FX2 (FX) — FX2 is always FX1 + 0x200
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

  // Pedal FX (Wah / Pedal Bend / Wah 95E)
  PEDAL_FX_SW: 0x60000550,
  PEDAL_FX_TYPE: 0x60000551,     // 0=Wah, 1=Pedal Bend, 2=Wah 95E
  PEDAL_WAH_TYPE: 0x60000552,    // 0..5
  PEDAL_WAH_POS: 0x60000553,     // 0..100
  PEDAL_WAH_LEVEL: 0x60000556,   // 0..100
  PEDAL_WAH_DIRECT: 0x60000557,  // 0..100
  PEDAL_BEND_PITCH: 0x60000558,  // -24..24 (ofs 24)
  PEDAL_BEND_POS: 0x60000559,    // 0..100
  PEDAL_BEND_LEVEL: 0x6000055a,  // 0..100

  // Foot Volume (Post-Amp Digital Output / Master Level)
  FOOT_VOL: 0x60000561,          // 0..100

  // Send / Return
  SR_SW: 0x60000562,
  SR_MODE: 0x60000563,           // 0=Series, 1=Parallel
  SR_SEND_LEVEL: 0x60000564,     // 0..100
  SR_RETURN_LEVEL: 0x60000565,   // 0..100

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
  { id: 0, label: 'PANEL', short: 'PNL', writable: false },
  { id: 1, label: 'CH A1', short: 'A1', writable: true },
  { id: 2, label: 'CH A2', short: 'A2', writable: true },
  { id: 3, label: 'CH A3', short: 'A3', writable: true },
  { id: 4, label: 'CH A4', short: 'A4', writable: true },
  { id: 5, label: 'CH B1', short: 'B1', writable: true },
  { id: 6, label: 'CH B2', short: 'B2', writable: true },
  { id: 7, label: 'CH B3', short: 'B3', writable: true },
  { id: 8, label: 'CH B4', short: 'B4', writable: true },
] as const;

export const AMP_VOICES = [
  { name: 'ACOUSTIC', stdId: 1, varId: 28 },
  { name: 'CLEAN', stdId: 8, varId: 29 },
  { name: 'CRUNCH', stdId: 11, varId: 30 },
  { name: 'LEAD', stdId: 24, varId: 31 },
  { name: 'BROWN', stdId: 23, varId: 32 },
] as const;

export const SNEAKY_AMPS: Array<{ id: number; name: string }> = [
  { id: 0, name: 'Natural Clean' },
  { id: 2, name: 'Combo Crunch' },
  { id: 3, name: 'Stack Crunch' },
  { id: 4, name: 'HiGain Stack' },
  { id: 5, name: 'Power Drive' },
  { id: 6, name: 'Extreme Lead' },
  { id: 7, name: 'Core Metal' },
  { id: 9, name: 'JC-120' },
  { id: 10, name: 'Clean Twin' },
  { id: 12, name: 'Pro Crunch' },
  { id: 13, name: 'Tweed' },
  { id: 14, name: 'Deluxe Crunch' },
  { id: 15, name: 'VO Drive' },
  { id: 16, name: 'VO Lead' },
  { id: 17, name: 'Match Drive' },
  { id: 18, name: 'BG Lead' },
  { id: 19, name: 'BG Drive' },
  { id: 20, name: 'MS1959 I' },
  { id: 21, name: 'MS1959 I+II' },
  { id: 22, name: 'R-Fier Vintage' },
  { id: 25, name: 'R-Fier Modern' },
  { id: 26, name: 'T-Amp Lead' },
  { id: 27, name: 'SLDN / 5150' },
];

export const CAB_RESONANCES = ['VINTAGE', 'MODERN', 'DEEP'] as const;
export const LINE_OUT_MODES = ['REC', 'LIVE', 'BLEND'] as const;
export const PEDAL_FX_TYPES = ['Wah', 'Pedal Bend', 'Wah 95E'] as const;
export const WAH_MODELS = ['Cry Wah', 'VO Wah', 'Fat Wah', 'Light Wah', '7-String Wah', 'Reso Wah'] as const;

export const BOOSTER_TYPES = [
  'Mid Boost', 'Clean Boost', 'Treble Boost', 'Crunch OD', 'Natural OD',
  'Warm OD', 'Fat DS', 'Lead DS', 'Metal DS', 'Oct Fuzz',
  'Blues Drive', 'Overdrive', 'T-Scream', 'Turbo OD', 'Distortion',
  'RAT', 'Guv DS', 'DST+', 'Metal Zone', '60s Fuzz',
  'Muff Fuzz', 'HM-2', 'Metal Core',
] as const;

export const REVERB_TYPES = [
  'Ambience', 'Room', 'Hall 1', 'Hall 2', 'Plate', 'Spring', 'Modulate',
] as const;

export const DELAY_TYPES = [
  'Digital', 'Pan', 'Stereo', 'Dual Series', 'Dual Parallel',
  'Dual L/R', 'Reverse', 'Analog', 'Tape Echo', 'Modulate', 'SDE-3000',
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

export interface DeepFxKnob {
  label: string;
  fx1Addr: number; // FX2 automatically adds +0x200
  min: number;
  max: number;
  offset?: number;
  bipolar?: boolean;
  is2x7?: boolean;
  unit?: string;
}

// Per-effect parameter definitions for MOD (FX1) and FX (FX2)
export const DEEP_FX_PARAMS: Record<number, DeepFxKnob[]> = {
  3: [ // Compressor
    { label: 'SUSTAIN', fx1Addr: 0x60000116, min: 0, max: 100 },
    { label: 'ATTACK', fx1Addr: 0x60000117, min: 0, max: 100 },
    { label: 'TONE', fx1Addr: 0x60000118, min: -50, max: 50, offset: 50, bipolar: true },
    { label: 'LEVEL', fx1Addr: 0x6000011a, min: 0, max: 100 },
  ],
  13: [ // Octave
    { label: 'RANGE', fx1Addr: 0x60000147, min: 0, max: 3 },
    { label: 'LEVEL', fx1Addr: 0x60000148, min: 0, max: 100 },
    { label: 'DIRECT MIX', fx1Addr: 0x60000149, min: 0, max: 100 },
  ],
  14: [ // Pitch Shifter
    { label: 'PS1 PITCH', fx1Addr: 0x6000014c, min: -24, max: 24, offset: 24, bipolar: true },
    { label: 'PS1 FINE', fx1Addr: 0x6000014d, min: -50, max: 50, offset: 50, bipolar: true },
    { label: 'PS1 LEVEL', fx1Addr: 0x60000150, min: 0, max: 100 },
    { label: 'PS2 PITCH', fx1Addr: 0x60000152, min: -24, max: 24, offset: 24, bipolar: true },
    { label: 'PS2 LEVEL', fx1Addr: 0x60000156, min: 0, max: 100 },
    { label: 'DIRECT MIX', fx1Addr: 0x60000158, min: 0, max: 100 },
  ],
  18: [ // Phaser
    { label: 'TYPE', fx1Addr: 0x60000203, min: 0, max: 3 },
    { label: 'RATE', fx1Addr: 0x60000204, min: 0, max: 100 },
    { label: 'DEPTH', fx1Addr: 0x60000205, min: 0, max: 100 },
    { label: 'MANUAL', fx1Addr: 0x60000206, min: 0, max: 100 },
    { label: 'RESONANCE', fx1Addr: 0x60000207, min: 0, max: 100 },
    { label: 'LEVEL', fx1Addr: 0x60000209, min: 0, max: 100 },
  ],
  19: [ // Flanger
    { label: 'RATE', fx1Addr: 0x6000020b, min: 0, max: 100 },
    { label: 'DEPTH', fx1Addr: 0x6000020c, min: 0, max: 100 },
    { label: 'MANUAL', fx1Addr: 0x6000020d, min: 0, max: 100 },
    { label: 'RESONANCE', fx1Addr: 0x6000020e, min: 0, max: 100 },
    { label: 'LEVEL', fx1Addr: 0x60000211, min: 0, max: 100 },
    { label: 'DIRECT MIX', fx1Addr: 0x60000212, min: 0, max: 100 },
  ],
  20: [ // Tremolo
    { label: 'WAVE SHAPE', fx1Addr: 0x60000213, min: 0, max: 100 },
    { label: 'RATE', fx1Addr: 0x60000214, min: 0, max: 100 },
    { label: 'DEPTH', fx1Addr: 0x60000215, min: 0, max: 100 },
    { label: 'LEVEL', fx1Addr: 0x60000216, min: 0, max: 100 },
  ],
  21: [ // Rotary 1
    { label: 'RATE', fx1Addr: 0x60000219, min: 0, max: 100 },
    { label: 'DEPTH', fx1Addr: 0x6000021c, min: 0, max: 100 },
    { label: 'LEVEL', fx1Addr: 0x6000021d, min: 0, max: 100 },
  ],
  22: [ // Uni-V
    { label: 'RATE', fx1Addr: 0x6000021e, min: 0, max: 100 },
    { label: 'DEPTH', fx1Addr: 0x6000021f, min: 0, max: 100 },
    { label: 'LEVEL', fx1Addr: 0x60000220, min: 0, max: 100 },
  ],
  24: [ // Slicer
    { label: 'PATTERN', fx1Addr: 0x60000221, min: 0, max: 19 },
    { label: 'RATE', fx1Addr: 0x60000222, min: 0, max: 100 },
    { label: 'TRIG SENS', fx1Addr: 0x60000223, min: 0, max: 100 },
    { label: 'LEVEL', fx1Addr: 0x60000224, min: 0, max: 100 },
  ],
  25: [ // Vibrato
    { label: 'RATE', fx1Addr: 0x60000226, min: 0, max: 100 },
    { label: 'DEPTH', fx1Addr: 0x60000227, min: 0, max: 100 },
    { label: 'LEVEL', fx1Addr: 0x6000022a, min: 0, max: 100 },
  ],
  28: [ // 2x2 Chorus
    { label: 'LOW RATE', fx1Addr: 0x60000238, min: 0, max: 100 },
    { label: 'LOW DEPTH', fx1Addr: 0x60000239, min: 0, max: 100 },
    { label: 'LOW LEVEL', fx1Addr: 0x6000023b, min: 0, max: 100 },
    { label: 'HIGH RATE', fx1Addr: 0x6000023c, min: 0, max: 100 },
    { label: 'HIGH DEPTH', fx1Addr: 0x6000023d, min: 0, max: 100 },
    { label: 'HIGH LEVEL', fx1Addr: 0x6000023f, min: 0, max: 100 },
    { label: 'DIRECT MIX', fx1Addr: 0x60000240, min: 0, max: 100 },
  ],
  34: [ // Phaser 90E
    { label: 'SCRIPT', fx1Addr: 0x60000246, min: 0, max: 1 },
    { label: 'SPEED', fx1Addr: 0x60000247, min: 0, max: 100 },
  ],
  35: [ // Flanger 117E
    { label: 'MANUAL', fx1Addr: 0x60000248, min: 0, max: 100 },
    { label: 'WIDTH', fx1Addr: 0x60000249, min: 0, max: 100 },
    { label: 'SPEED', fx1Addr: 0x6000024a, min: 0, max: 100 },
    { label: 'REGEN', fx1Addr: 0x6000024b, min: 0, max: 100 },
  ],
  37: [ // DC-30
    { label: 'INPUT VOL', fx1Addr: 0x60000252, min: 0, max: 100 },
    { label: 'CHORUS INT', fx1Addr: 0x60000253, min: 0, max: 100 },
    { label: 'ECHO RATE', fx1Addr: 0x60000254, min: 40, max: 600, is2x7: true, unit: 'ms' },
    { label: 'ECHO INT', fx1Addr: 0x60000256, min: 0, max: 100 },
    { label: 'TONE', fx1Addr: 0x60000258, min: 0, max: 100 },
  ],
  38: [ // Heavy Octave
    { label: '1OCT LEVEL', fx1Addr: 0x6000025a, min: 0, max: 100 },
    { label: '2OCT LEVEL', fx1Addr: 0x6000025b, min: 0, max: 100 },
    { label: 'DIRECT MIX', fx1Addr: 0x6000025c, min: 0, max: 100 },
  ],
};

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
  [0x00000010, 0x1e], // Global System EQ + Air Feel
];
