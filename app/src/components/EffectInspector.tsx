import React, { useEffect } from 'react';
import {
  ADDR,
  BOOSTER_TYPES,
  COLOR_SLOTS,
  DEEP_FX_PARAMS,
  DELAY_TYPES,
  GEQ_BANDS,
  MOD_FX_TYPES,
  PEDAL_FX_TYPES,
  REVERB_TYPES,
  WAH_MODELS,
} from '../katana/params';
import { KatanaHook } from '../katana/useKatana';
import { RotaryKnob } from './RotaryKnob';
import { EffectBlockId } from './SignalChain';
import { EqCurveSvg } from './EqCurveSvg';

interface EffectInspectorProps {
  katana: KatanaHook;
  block: EffectBlockId;
}

export const EffectInspector: React.FC<EffectInspectorProps> = ({ katana, block }) => {
  // Auto-query deep MOD (FX1) or FX (FX2) parameter blocks when selected
  useEffect(() => {
    if (block === 'mod') {
      katana.queryBlock(0x60000100, 0x60);
      window.setTimeout(() => katana.queryBlock(0x60000200, 0x60), 60);
    } else if (block === 'fx') {
      katana.queryBlock(0x60000300, 0x60);
      window.setTimeout(() => katana.queryBlock(0x60000400, 0x60), 60);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [block]);
  const renderHeader = (
    title: string,
    swAddr: number,
    colorAddr?: number,
    typeSelect?: { value: number; options: readonly string[]; onChange: (v: number) => void }
  ) => {
    const isOn = katana.getByte(swAddr, 0) === 1;
    const colorIdx = colorAddr !== undefined ? katana.getByte(colorAddr, 0) : 0;
    const accent = colorAddr !== undefined ? (COLOR_SLOTS[colorIdx]?.hex ?? '#e59922') : '#e59922';

    return (
      <div className="inspector-header">
        <div className="inspector-title-group">
          <button
            type="button"
            className={`bypass-btn ${isOn ? 'on' : ''}`}
            onClick={() => katana.setByte(swAddr, isOn ? 0 : 1)}
          >
            <span
              className="stomp-led"
              style={isOn ? { backgroundColor: accent, boxShadow: `0 0 8px ${accent}` } : undefined}
            />
            {isOn ? 'ACTIVE' : 'BYPASSED'}
          </button>
          <h2 className="inspector-title">{title}</h2>
        </div>

        <div className="inspector-controls">
          {typeSelect && (
            <select
              className="hw-select"
              value={typeSelect.value}
              onChange={(e) => typeSelect.onChange(Number(e.target.value))}
            >
              {typeSelect.options.map((opt, idx) => (
                <option key={opt} value={idx}>
                  {opt}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>
    );
  };

  if (block === 'boost') {
    const colorIdx = katana.getByte(ADDR.SEL_BOOST, 0);
    const accent = COLOR_SLOTS[colorIdx]?.hex ?? '#22c55e';
    const soloSw = katana.getByte(ADDR.BOOST_SOLO_SW, 0) === 1;
    return (
      <section className="inspector-deck">
        {renderHeader('BOOSTER / OVERDRIVE', ADDR.BOOST_SW, ADDR.SEL_BOOST, {
          value: katana.getByte(ADDR.BOOST_TYPE, 10),
          options: BOOSTER_TYPES,
          onChange: (v) => katana.setByte(ADDR.BOOST_TYPE, v),
        })}
        <div className="inspector-body">
          <RotaryKnob label="DRIVE" value={katana.getByte(ADDR.BOOST_DRIVE, 50)} min={0} max={120} accent={accent} onChange={(v) => katana.setByte(ADDR.BOOST_DRIVE, v)} />
          <RotaryKnob label="TONE" value={katana.getByte(ADDR.BOOST_TONE, 50) - 50} min={-50} max={50} bipolar accent={accent} onChange={(v) => katana.setByte(ADDR.BOOST_TONE, v + 50)} />
          <RotaryKnob label="BOTTOM" value={katana.getByte(ADDR.BOOST_BOTTOM, 50) - 50} min={-50} max={50} bipolar accent={accent} onChange={(v) => katana.setByte(ADDR.BOOST_BOTTOM, v + 50)} />
          <RotaryKnob label="LEVEL" value={katana.getByte(ADDR.BOOST_LEVEL, 40)} min={0} max={100} accent={accent} onChange={(v) => katana.setByte(ADDR.BOOST_LEVEL, v)} />
          <RotaryKnob label="DIRECT MIX" value={katana.getByte(ADDR.BOOST_DIRECT, 0)} min={0} max={100} accent={accent} onChange={(v) => katana.setByte(ADDR.BOOST_DIRECT, v)} />
          <div className="inspector-subpanel">
            <button
              type="button"
              className={`hw-toggle ${soloSw ? 'active-amber' : ''}`}
              onClick={() => katana.setByte(ADDR.BOOST_SOLO_SW, soloSw ? 0 : 1)}
            >
              <span className={`led-dot ${soloSw ? 'led-amber' : ''}`} />
              SOLO BOOST
            </button>
            <RotaryKnob label="SOLO LVL" value={katana.getByte(ADDR.BOOST_SOLO_LEVEL, 50)} min={0} max={100} size="sm" accent={accent} onChange={(v) => katana.setByte(ADDR.BOOST_SOLO_LEVEL, v)} />
          </div>
        </div>
      </section>
    );
  }

  if (block === 'reverb') {
    const colorIdx = katana.getByte(ADDR.SEL_REVERB, 0);
    const accent = COLOR_SLOTS[colorIdx]?.hex ?? '#22c55e';
    const revType = katana.getByte(ADDR.REV_TYPE, 4);
    return (
      <section className="inspector-deck">
        {renderHeader('REVERB', ADDR.REV_SW, ADDR.SEL_REVERB, {
          value: revType,
          options: REVERB_TYPES,
          onChange: (v) => katana.setByte(ADDR.REV_TYPE, v),
        })}
        <div className="inspector-body">
          <RotaryKnob label="TIME" value={katana.getByte(ADDR.REV_TIME, 29) + 1} min={1} max={100} accent={accent} onChange={(v) => katana.setByte(ADDR.REV_TIME, v - 1)} />
          <RotaryKnob label="PRE DELAY" value={katana.get2x7(ADDR.REV_PRE_DELAY, 10)} min={0} max={500} unit="ms" accent={accent} onChange={(v) => katana.set2x7(ADDR.REV_PRE_DELAY, v)} />
          <RotaryKnob label="LOW CUT" value={katana.getByte(ADDR.REV_LOW_CUT, 14)} min={0} max={17} accent={accent} onChange={(v) => katana.setByte(ADDR.REV_LOW_CUT, v)} />
          <RotaryKnob label="HIGH CUT" value={katana.getByte(ADDR.REV_HIGH_CUT, 8)} min={0} max={14} accent={accent} onChange={(v) => katana.setByte(ADDR.REV_HIGH_CUT, v)} />
          <RotaryKnob label="DENSITY" value={katana.getByte(ADDR.REV_DENSITY, 8)} min={0} max={10} accent={accent} onChange={(v) => katana.setByte(ADDR.REV_DENSITY, v)} />
          <RotaryKnob label="LEVEL" value={katana.getByte(ADDR.REV_LEVEL, 35)} min={0} max={100} accent={accent} onChange={(v) => katana.setByte(ADDR.REV_LEVEL, v)} />
          <RotaryKnob label="DIRECT MIX" value={katana.getByte(ADDR.REV_DIRECT, 100)} min={0} max={100} accent={accent} onChange={(v) => katana.setByte(ADDR.REV_DIRECT, v)} />
          {revType === 5 && (
            <RotaryKnob label="SPRING CLR" value={katana.getByte(ADDR.REV_SPRING_COLOR, 50)} min={0} max={100} accent={accent} onChange={(v) => katana.setByte(ADDR.REV_SPRING_COLOR, v)} />
          )}
        </div>
      </section>
    );
  }

  if (block === 'delay') {
    const colorIdx = katana.getByte(ADDR.SEL_DELAY, 0);
    const accent = COLOR_SLOTS[colorIdx]?.hex ?? '#22c55e';
    return (
      <section className="inspector-deck">
        {renderHeader('DELAY', ADDR.DLY_SW, ADDR.SEL_DELAY, {
          value: katana.getByte(ADDR.DLY_TYPE, 0),
          options: DELAY_TYPES,
          onChange: (v) => katana.setByte(ADDR.DLY_TYPE, v),
        })}
        <div className="inspector-body">
          <RotaryKnob label="TIME" value={katana.get2x7(ADDR.DLY_TIME, 400)} min={1} max={2000} unit="ms" accent={accent} onChange={(v) => katana.set2x7(ADDR.DLY_TIME, v)} />
          <RotaryKnob label="FEEDBACK" value={katana.getByte(ADDR.DLY_FEEDBACK, 22)} min={0} max={100} accent={accent} onChange={(v) => katana.setByte(ADDR.DLY_FEEDBACK, v)} />
          <RotaryKnob label="HIGH CUT" value={katana.getByte(ADDR.DLY_HIGH_CUT, 10)} min={0} max={14} accent={accent} onChange={(v) => katana.setByte(ADDR.DLY_HIGH_CUT, v)} />
          <RotaryKnob label="LEVEL" value={katana.getByte(ADDR.DLY_LEVEL, 50)} min={0} max={120} accent={accent} onChange={(v) => katana.setByte(ADDR.DLY_LEVEL, v)} />
          <RotaryKnob label="DIRECT MIX" value={katana.getByte(ADDR.DLY_DIRECT, 100)} min={0} max={100} accent={accent} onChange={(v) => katana.setByte(ADDR.DLY_DIRECT, v)} />
          <RotaryKnob label="MOD RATE" value={katana.getByte(ADDR.DLY_MOD_RATE, 40)} min={0} max={100} accent={accent} onChange={(v) => katana.setByte(ADDR.DLY_MOD_RATE, v)} />
          <RotaryKnob label="MOD DEPTH" value={katana.getByte(ADDR.DLY_MOD_DEPTH, 55)} min={0} max={100} accent={accent} onChange={(v) => katana.setByte(ADDR.DLY_MOD_DEPTH, v)} />
          <div className="inspector-subpanel">
            <button
              type="button"
              className="rack-btn primary"
              onClick={() => katana.setByte(ADDR.TAP_DELAY1, 1)}
              title="Tap tempo for Delay 1"
            >
              TAP DLY 1
            </button>
            <button
              type="button"
              className="rack-btn"
              onClick={() => katana.setByte(ADDR.TAP_DELAY2, 1)}
              title="Tap tempo for Delay 2"
            >
              TAP DLY 2
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (block === 'mod' || block === 'fx') {
    const isMod = block === 'mod';
    const swAddr = isMod ? ADDR.MOD_SW : ADDR.FX_SW;
    const typeAddr = isMod ? ADDR.MOD_TYPE : ADDR.FX_TYPE;
    const colorAddr = isMod ? ADDR.SEL_MOD : ADDR.SEL_FX;
    const fxType = katana.getByte(typeAddr, isMod ? 29 : 21);
    const colorIdx = katana.getByte(colorAddr, 0);
    const accent = COLOR_SLOTS[colorIdx]?.hex ?? '#e59922';
    const offsetDelta = isMod ? 0 : 0x200;
    const deepKnobs = DEEP_FX_PARAMS[fxType];

    return (
      <section className="inspector-deck">
        {renderHeader(isMod ? 'MODULATION (FX1)' : 'FX (FX2)', swAddr, colorAddr, {
          value: fxType,
          options: MOD_FX_TYPES,
          onChange: (v) => katana.setByte(typeAddr, v),
        })}
        <div className="inspector-body">
          {deepKnobs ? (
            deepKnobs.map((k) => {
              const addr = (k.fx1Addr + offsetDelta) >>> 0;
              const ofs = k.offset ?? 0;
              const rawVal = k.is2x7 ? katana.get2x7(addr, k.min) : katana.getByte(addr, ofs);
              const val = rawVal - ofs;
              return (
                <RotaryKnob
                  key={k.label}
                  label={k.label}
                  value={val}
                  min={k.min}
                  max={k.max}
                  bipolar={k.bipolar}
                  unit={k.unit}
                  accent={accent}
                  onChange={(v) => {
                    if (k.is2x7) katana.set2x7(addr, v + ofs);
                    else katana.setByte(addr, v + ofs);
                  }}
                />
              );
            })
          ) : (
            <p className="hardware-note">
              {MOD_FX_TYPES[fxType]} active — toggle bypass, switch Green/Red/Yellow color slots, or select Compressor, Phaser, Flanger, Tremolo, Rotary, Uni-V, Slicer, Vibrato, 2x2 Chorus, Octave, Pitch Shifter, Phase 90E, Flanger 117E, DC-30, or Heavy Octave for deep knobs.
            </p>
          )}
        </div>
      </section>
    );
  }

  if (block === 'pedal_fx') {
    const pType = katana.getByte(ADDR.PEDAL_FX_TYPE, 0);
    return (
      <section className="inspector-deck">
        {renderHeader('PEDAL FX', ADDR.PEDAL_FX_SW, undefined, {
          value: pType,
          options: PEDAL_FX_TYPES,
          onChange: (v) => katana.setByte(ADDR.PEDAL_FX_TYPE, v),
        })}
        <div className="inspector-body">
          {pType === 0 && (
            <>
              <select
                className="hw-select"
                value={katana.getByte(ADDR.PEDAL_WAH_TYPE, 0)}
                onChange={(e) => katana.setByte(ADDR.PEDAL_WAH_TYPE, Number(e.target.value))}
              >
                {WAH_MODELS.map((w, idx) => (
                  <option key={w} value={idx}>{w}</option>
                ))}
              </select>
              <RotaryKnob label="PEDAL POS" value={katana.getByte(ADDR.PEDAL_WAH_POS, 100)} min={0} max={100} onChange={(v) => katana.setByte(ADDR.PEDAL_WAH_POS, v)} />
              <RotaryKnob label="LEVEL" value={katana.getByte(ADDR.PEDAL_WAH_LEVEL, 100)} min={0} max={100} onChange={(v) => katana.setByte(ADDR.PEDAL_WAH_LEVEL, v)} />
              <RotaryKnob label="DIRECT MIX" value={katana.getByte(ADDR.PEDAL_WAH_DIRECT, 0)} min={0} max={100} onChange={(v) => katana.setByte(ADDR.PEDAL_WAH_DIRECT, v)} />
            </>
          )}
          {pType === 1 && (
            <>
              <RotaryKnob label="PITCH" value={katana.getByte(ADDR.PEDAL_BEND_PITCH, 36) - 24} min={-24} max={24} bipolar onChange={(v) => katana.setByte(ADDR.PEDAL_BEND_PITCH, v + 24)} />
              <RotaryKnob label="PEDAL POS" value={katana.getByte(ADDR.PEDAL_BEND_POS, 50)} min={0} max={100} onChange={(v) => katana.setByte(ADDR.PEDAL_BEND_POS, v)} />
              <RotaryKnob label="LEVEL" value={katana.getByte(ADDR.PEDAL_BEND_LEVEL, 100)} min={0} max={100} onChange={(v) => katana.setByte(ADDR.PEDAL_BEND_LEVEL, v)} />
            </>
          )}
          {pType === 2 && (
            <RotaryKnob label="WAH 95E POS" value={katana.getByte(0x6000055c, 100)} min={0} max={100} onChange={(v) => katana.setByte(0x6000055c, v)} />
          )}
        </div>
      </section>
    );
  }

  if (block === 'sr') {
    const srMode = katana.getByte(ADDR.SR_MODE, 0);
    return (
      <section className="inspector-deck">
        {renderHeader('SEND / RETURN LOOP', ADDR.SR_SW)}
        <div className="inspector-body">
          <div className="segmented">
            <button type="button" className={srMode === 0 ? 'active' : ''} onClick={() => katana.setByte(ADDR.SR_MODE, 0)}>SERIES</button>
            <button type="button" className={srMode === 1 ? 'active' : ''} onClick={() => katana.setByte(ADDR.SR_MODE, 1)}>PARALLEL</button>
          </div>
          <RotaryKnob label="SEND LVL" value={katana.getByte(ADDR.SR_SEND_LEVEL, 50)} min={0} max={100} onChange={(v) => katana.setByte(ADDR.SR_SEND_LEVEL, v)} />
          <RotaryKnob label="RETURN LVL" value={katana.getByte(ADDR.SR_RETURN_LEVEL, 50)} min={0} max={100} onChange={(v) => katana.setByte(ADDR.SR_RETURN_LEVEL, v)} />
        </div>
      </section>
    );
  }

  if (block === 'eq') {
    const eqType = katana.getByte(ADDR.EQ_TYPE, 0);
    const eqPos = katana.getByte(ADDR.EQ_POSITION, 1);
    return (
      <section className="inspector-deck">
        <div className="inspector-header">
          <div className="inspector-title-group">
            <button
              type="button"
              className={`bypass-btn ${katana.getByte(ADDR.EQ_SW, 0) === 1 ? 'on' : ''}`}
              onClick={() => katana.setByte(ADDR.EQ_SW, katana.getByte(ADDR.EQ_SW, 0) === 1 ? 0 : 1)}
            >
              <span className={`led-dot ${katana.getByte(ADDR.EQ_SW, 0) === 1 ? 'led-amber' : ''}`} />
              {katana.getByte(ADDR.EQ_SW, 0) === 1 ? 'ACTIVE' : 'BYPASSED'}
            </button>
            <h2 className="inspector-title">EQUALIZER</h2>
          </div>
          <div className="inspector-controls">
            <div className="segmented">
              <button type="button" className={eqType === 0 ? 'active' : ''} onClick={() => katana.setByte(ADDR.EQ_TYPE, 0)}>
                PARAMETRIC
              </button>
              <button type="button" className={eqType === 1 ? 'active' : ''} onClick={() => katana.setByte(ADDR.EQ_TYPE, 1)}>
                10-BAND GEQ
              </button>
            </div>
            <div className="segmented">
              <button type="button" className={eqPos === 0 ? 'active' : ''} onClick={() => katana.setByte(ADDR.EQ_POSITION, 0)}>
                AMP IN
              </button>
              <button type="button" className={eqPos === 1 ? 'active' : ''} onClick={() => katana.setByte(ADDR.EQ_POSITION, 1)}>
                AMP OUT
              </button>
            </div>
          </div>
        </div>

        {eqType === 0 ? (
          <>
            <EqCurveSvg
              maxDb={20}
              bands={[
                { label: 'LOW', db: katana.getByte(ADDR.EQ_PEQ_LOW_GAIN, 20) - 20 },
                { label: 'LO-MID', db: katana.getByte(ADDR.EQ_PEQ_LM_GAIN, 20) - 20 },
                { label: 'HI-MID', db: katana.getByte(ADDR.EQ_PEQ_HM_GAIN, 20) - 20 },
                { label: 'HIGH', db: katana.getByte(ADDR.EQ_PEQ_HIGH_GAIN, 20) - 20 },
              ]}
            />
            <div className="inspector-body">
              <RotaryKnob label="LOW CUT" value={katana.getByte(ADDR.EQ_PEQ_LOW_CUT, 0)} min={0} max={17} onChange={(v) => katana.setByte(ADDR.EQ_PEQ_LOW_CUT, v)} />
              <RotaryKnob label="LOW GAIN" value={katana.getByte(ADDR.EQ_PEQ_LOW_GAIN, 20) - 20} min={-20} max={20} unit="dB" bipolar onChange={(v) => katana.setByte(ADDR.EQ_PEQ_LOW_GAIN, v + 20)} />
              <RotaryKnob label="LO-MID G" value={katana.getByte(ADDR.EQ_PEQ_LM_GAIN, 20) - 20} min={-20} max={20} unit="dB" bipolar onChange={(v) => katana.setByte(ADDR.EQ_PEQ_LM_GAIN, v + 20)} />
              <RotaryKnob label="HI-MID G" value={katana.getByte(ADDR.EQ_PEQ_HM_GAIN, 20) - 20} min={-20} max={20} unit="dB" bipolar onChange={(v) => katana.setByte(ADDR.EQ_PEQ_HM_GAIN, v + 20)} />
              <RotaryKnob label="HIGH GAIN" value={katana.getByte(ADDR.EQ_PEQ_HIGH_GAIN, 20) - 20} min={-20} max={20} unit="dB" bipolar onChange={(v) => katana.setByte(ADDR.EQ_PEQ_HIGH_GAIN, v + 20)} />
              <RotaryKnob label="HIGH CUT" value={katana.getByte(ADDR.EQ_PEQ_HIGH_CUT, 14)} min={0} max={14} onChange={(v) => katana.setByte(ADDR.EQ_PEQ_HIGH_CUT, v)} />
              <RotaryKnob label="LEVEL" value={katana.getByte(ADDR.EQ_PEQ_LEVEL, 20) - 20} min={-20} max={20} unit="dB" bipolar onChange={(v) => katana.setByte(ADDR.EQ_PEQ_LEVEL, v + 20)} />
            </div>
          </>
        ) : (
          <>
            <EqCurveSvg
              maxDb={24}
              accent="#38bdf8"
              bands={GEQ_BANDS.map((band, idx) => ({
                label: band,
                db: katana.getByte(ADDR.EQ_GEQ_BASE + idx, 24) - 24,
              }))}
            />
            <div className="geq-rack">
            {GEQ_BANDS.map((band, idx) => {
              const addr = ADDR.EQ_GEQ_BASE + idx;
              const val = katana.getByte(addr, 24) - 24;
              return (
                <div key={band} className="geq-fader-col">
                  <span className="geq-val">{val > 0 ? `+${val}` : val}</span>
                  <input
                    type="range"
                    className="geq-slider"
                    min={-24}
                    max={24}
                    value={val}
                    onChange={(e) => katana.setByte(addr, Number(e.target.value) + 24)}
                    onDoubleClick={() => katana.setByte(addr, 24)}
                  />
                  <span className="geq-freq">{band}</span>
                </div>
              );
            })}
            <div className="geq-divider" />
            <div className="geq-fader-col">
              {(() => {
                const lvlAddr = ADDR.EQ_GEQ_BASE + 10;
                const val = katana.getByte(lvlAddr, 24) - 24;
                return (
                  <>
                    <span className="geq-val">{val > 0 ? `+${val}` : val}</span>
                    <input
                      type="range"
                      className="geq-slider"
                      min={-24}
                      max={24}
                      value={val}
                      onChange={(e) => katana.setByte(lvlAddr, Number(e.target.value) + 24)}
                      onDoubleClick={() => katana.setByte(lvlAddr, 24)}
                    />
                    <span className="geq-freq">LVL</span>
                  </>
                );
              })()}
            </div>
          </div>
          </>
        )}
      </section>
    );
  }

  // Noise Suppressor
  return (
    <section className="inspector-deck">
      {renderHeader('NOISE SUPPRESSOR', ADDR.NS_SW)}
      <div className="inspector-body">
        <RotaryKnob label="THRESHOLD" value={katana.getByte(ADDR.NS_THRESHOLD, 5)} min={0} max={100} onChange={(v) => katana.setByte(ADDR.NS_THRESHOLD, v)} />
        <RotaryKnob label="RELEASE" value={katana.getByte(ADDR.NS_RELEASE, 50)} min={0} max={100} onChange={(v) => katana.setByte(ADDR.NS_RELEASE, v)} />
      </div>
    </section>
  );
};
