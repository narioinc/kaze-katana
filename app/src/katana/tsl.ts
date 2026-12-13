// Boss Tone Studio (.tsl) & Kaze-Katana Patch Import / Export
import { ADDR } from './params';
import { KatanaHook } from './useKatana';

// Mapping between common Boss Tone Studio .tsl parameter keys and Katana MkII addresses
const TSL_KEY_TO_ADDR: Record<string, { addr: number; is2x7?: boolean }> = {
  booster_on_off: { addr: ADDR.BOOST_SW },
  booster_type: { addr: ADDR.BOOST_TYPE },
  booster_drive: { addr: ADDR.BOOST_DRIVE },
  booster_bottom: { addr: ADDR.BOOST_BOTTOM },
  booster_tone: { addr: ADDR.BOOST_TONE },
  booster_solo_sw: { addr: ADDR.BOOST_SOLO_SW },
  booster_solo_level: { addr: ADDR.BOOST_SOLO_LEVEL },
  booster_effect_level: { addr: ADDR.BOOST_LEVEL },
  booster_direct_mix: { addr: ADDR.BOOST_DIRECT },

  preamp_a_type: { addr: ADDR.AMP_TYPE },
  preamp_a_gain: { addr: ADDR.AMP_GAIN },
  preamp_a_bass: { addr: ADDR.AMP_BASS },
  preamp_a_middle: { addr: ADDR.AMP_MIDDLE },
  preamp_a_treble: { addr: ADDR.AMP_TREBLE },
  preamp_a_presence: { addr: ADDR.AMP_PRESENCE },
  preamp_a_level: { addr: ADDR.AMP_LEVEL },
  preamp_a_bright: { addr: ADDR.AMP_BRIGHT },

  eq_on_off: { addr: ADDR.EQ_SW },
  eq_type: { addr: ADDR.EQ_TYPE },
  eq_position: { addr: ADDR.EQ_POSITION },

  fx1_on_off: { addr: ADDR.MOD_SW },
  fx1_fx_type: { addr: ADDR.MOD_TYPE },
  fx2_on_off: { addr: ADDR.FX_SW },
  fx2_fx_type: { addr: ADDR.FX_TYPE },

  delay_on_off: { addr: ADDR.DLY_SW },
  delay_type: { addr: ADDR.DLY_TYPE },
  delay_delay_time: { addr: ADDR.DLY_TIME, is2x7: true },
  delay_feedback: { addr: ADDR.DLY_FEEDBACK },
  delay_high_cut: { addr: ADDR.DLY_HIGH_CUT },
  delay_effect_level: { addr: ADDR.DLY_LEVEL },
  delay_direct_mix: { addr: ADDR.DLY_DIRECT },

  reverb_on_off: { addr: ADDR.REV_SW },
  reverb_type: { addr: ADDR.REV_TYPE },
  reverb_time: { addr: ADDR.REV_TIME },
  reverb_pre_delay: { addr: ADDR.REV_PRE_DELAY, is2x7: true },
  reverb_low_cut: { addr: ADDR.REV_LOW_CUT },
  reverb_high_cut: { addr: ADDR.REV_HIGH_CUT },
  reverb_density: { addr: ADDR.REV_DENSITY },
  reverb_effect_level: { addr: ADDR.REV_LEVEL },
  reverb_direct_mix: { addr: ADDR.REV_DIRECT },

  ns_on_off: { addr: ADDR.NS_SW },
  ns_threshold: { addr: ADDR.NS_THRESHOLD },
  ns_release: { addr: ADDR.NS_RELEASE },

  fx_chain_ptn: { addr: ADDR.CHAIN_PTN },
  cabinet_resonance: { addr: ADDR.CAB_RESONANCE },
  foot_volume_level: { addr: ADDR.FOOT_VOL },
};

export interface ImportedPatchSummary {
  name: string;
  appliedCount: number;
}

export function exportCurrentPatchTSL(katana: KatanaHook): string {
  const name = katana.getPatchName();
  const params: Record<string, string> = {};

  for (const [key, spec] of Object.entries(TSL_KEY_TO_ADDR)) {
    const val = spec.is2x7 ? katana.get2x7(spec.addr, 0) : katana.getByte(spec.addr, 0);
    params[key] = String(val);
  }

  const tsl = {
    liveSetData: {
      name: 'Kaze-Katana Export',
      device: 'KATANA MkII',
    },
    patchList: [
      {
        memo: { name },
        params,
      },
    ],
  };
  return JSON.stringify(tsl, null, 2);
}

export function importPatchTSL(jsonText: string, katana: KatanaHook): ImportedPatchSummary {
  const parsed = JSON.parse(jsonText);
  const patch = Array.isArray(parsed.patchList) ? parsed.patchList[0] : parsed;
  if (!patch || typeof patch !== 'object') {
    throw new Error('Invalid .tsl patch file format');
  }

  const name: string =
    patch.memo?.name || patch.params?.patchname || patch.name || 'IMPORTED PATCH';
  const params: Record<string, unknown> = patch.params || patch;

  katana.setPatchName(name);

  let applied = 0;
  let delayIdx = 1;
  for (const [key, spec] of Object.entries(TSL_KEY_TO_ADDR)) {
    const raw = params[key];
    if (raw === undefined || raw === null) continue;
    const num = Number(raw);
    if (Number.isNaN(num)) continue;

    window.setTimeout(() => {
      if (spec.is2x7) {
        katana.set2x7(spec.addr, num);
      } else {
        katana.setByte(spec.addr, num);
      }
    }, delayIdx * 20);
    delayIdx++;
    applied++;
  }

  return { name, appliedCount: applied };
}
