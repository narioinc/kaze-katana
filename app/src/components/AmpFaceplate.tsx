import React from 'react';
import { ADDR, AMP_VOICES, CAB_RESONANCES, SNEAKY_AMPS } from '../katana/params';
import { KatanaHook } from '../katana/useKatana';
import { RotaryKnob } from './RotaryKnob';

interface AmpFaceplateProps {
  katana: KatanaHook;
}

export const AmpFaceplate: React.FC<AmpFaceplateProps> = ({ katana }) => {
  const ampType = katana.getByte(ADDR.AMP_TYPE, 8);
  const gain = katana.getByte(ADDR.AMP_GAIN, 50);
  const volume = katana.getByte(ADDR.AMP_LEVEL, 50);
  const bass = katana.getByte(ADDR.AMP_BASS, 50);
  const middle = katana.getByte(ADDR.AMP_MIDDLE, 50);
  const treble = katana.getByte(ADDR.AMP_TREBLE, 50);
  const presence = katana.getByte(ADDR.AMP_PRESENCE, 50);
  const bright = katana.getByte(ADDR.AMP_BRIGHT, 0) === 1;
  const soloOn = katana.getByte(ADDR.AMP_SOLO_SW, 0) === 1;
  const soloLevel = katana.getByte(ADDR.AMP_SOLO_LEVEL, 50);
  const masterOut = katana.getByte(ADDR.FOOT_VOL, 100);
  const cabRes = katana.getByte(ADDR.CAB_RESONANCE, 1);

  const matchedVoice = AMP_VOICES.find((v) => v.stdId === ampType || v.varId === ampType);
  const isVariation = matchedVoice ? matchedVoice.varId === ampType : false;

  const selectVoice = (voiceIdx: number) => {
    const v = AMP_VOICES[voiceIdx];
    katana.setByte(ADDR.AMP_TYPE, isVariation ? v.varId : v.stdId);
  };

  const toggleVariation = () => {
    if (!matchedVoice) {
      katana.setByte(ADDR.AMP_TYPE, AMP_VOICES[1].varId);
      return;
    }
    katana.setByte(ADDR.AMP_TYPE, isVariation ? matchedVoice.stdId : matchedVoice.varId);
  };

  return (
    <section className="amp-faceplate">
      <div className="faceplate-section voice-section">
        <div className="section-caption">AMP TYPE</div>
        <div className="voice-grid">
          {AMP_VOICES.map((voice, idx) => {
            const active = matchedVoice?.name === voice.name;
            return (
              <button
                key={voice.name}
                type="button"
                className={`voice-btn ${active ? 'active' : ''}`}
                onClick={() => selectVoice(idx)}
              >
                <span className={`led-dot ${active ? (isVariation ? 'led-red' : 'led-amber') : ''}`} />
                <span>{voice.name}</span>
              </button>
            );
          })}
        </div>
        <div className="voice-toggles">
          <button
            type="button"
            className={`hw-toggle ${isVariation ? 'active-red' : ''}`}
            onClick={toggleVariation}
          >
            <span className={`led-dot ${isVariation ? 'led-red' : ''}`} />
            VARIATION
          </button>
          <button
            type="button"
            className={`hw-toggle ${bright ? 'active-amber' : ''}`}
            onClick={() => katana.setByte(ADDR.AMP_BRIGHT, bright ? 0 : 1)}
          >
            <span className={`led-dot ${bright ? 'led-amber' : ''}`} />
            BRIGHT
          </button>
          <button
            type="button"
            className={`hw-toggle ${soloOn ? 'active-red' : ''}`}
            onClick={() => katana.setByte(ADDR.AMP_SOLO_SW, soloOn ? 0 : 1)}
            title="Preamp Solo Boost (0x6000002B)"
          >
            <span className={`led-dot ${soloOn ? 'led-red' : ''}`} />
            SOLO
          </button>
        </div>
        <select
          className="hw-select compact sneaky-select"
          value={SNEAKY_AMPS.some((s) => s.id === ampType) ? ampType : ''}
          onChange={(e) => {
            if (e.target.value !== '') {
              katana.setByte(ADDR.AMP_TYPE, Number(e.target.value));
            }
          }}
          title="Hidden GT-100 Sneaky Amp models"
        >
          <option value="">Sneaky Amps…</option>
          {SNEAKY_AMPS.map((amp) => (
            <option key={amp.id} value={amp.id}>
              ★ {amp.name}
            </option>
          ))}
        </select>
      </div>

      <div className="faceplate-divider" />

      <div className="faceplate-section">
        <div className="section-caption">AMPLIFIER</div>
        <div className="knob-row">
          <RotaryKnob
            label="GAIN"
            value={gain}
            min={0}
            max={120}
            defaultValue={50}
            size="lg"
            onChange={(v) => katana.setByte(ADDR.AMP_GAIN, v)}
          />
          <RotaryKnob
            label="VOLUME"
            value={volume}
            min={0}
            max={100}
            defaultValue={50}
            size="lg"
            onChange={(v) => katana.setByte(ADDR.AMP_LEVEL, v)}
          />
          <RotaryKnob
            label="MASTER"
            value={masterOut}
            min={0}
            max={100}
            defaultValue={100}
            size="lg"
            onChange={(v) => katana.setByte(ADDR.FOOT_VOL, v)}
          />
          <RotaryKnob
            label="SOLO LVL"
            value={soloLevel}
            min={0}
            max={100}
            defaultValue={50}
            size="md"
            accent={soloOn ? '#ef4444' : '#6b7280'}
            onChange={(v) => katana.setByte(ADDR.AMP_SOLO_LEVEL, v)}
          />
        </div>
      </div>

      <div className="faceplate-divider" />

      <div className="faceplate-section">
        <div className="section-caption">EQUALIZER</div>
        <div className="knob-row">
          <RotaryKnob
            label="BASS"
            value={bass}
            min={0}
            max={100}
            defaultValue={50}
            onChange={(v) => katana.setByte(ADDR.AMP_BASS, v)}
          />
          <RotaryKnob
            label="MIDDLE"
            value={middle}
            min={0}
            max={100}
            defaultValue={50}
            onChange={(v) => katana.setByte(ADDR.AMP_MIDDLE, v)}
          />
          <RotaryKnob
            label="TREBLE"
            value={treble}
            min={0}
            max={100}
            defaultValue={50}
            onChange={(v) => katana.setByte(ADDR.AMP_TREBLE, v)}
          />
          <RotaryKnob
            label="PRESENCE"
            value={presence}
            min={0}
            max={100}
            defaultValue={50}
            onChange={(v) => katana.setByte(ADDR.AMP_PRESENCE, v)}
          />
        </div>
      </div>

      <div className="faceplate-divider" />

      <div className="faceplate-section cab-section">
        <div className="section-caption">CAB RESONANCE</div>
        <div className="cab-stack">
          {CAB_RESONANCES.map((name, idx) => (
            <button
              key={name}
              type="button"
              className={`cab-btn ${cabRes === idx ? 'active' : ''}`}
              onClick={() => katana.setByte(ADDR.CAB_RESONANCE, idx)}
            >
              <span className={`led-dot ${cabRes === idx ? 'led-amber' : ''}`} />
              {name}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
