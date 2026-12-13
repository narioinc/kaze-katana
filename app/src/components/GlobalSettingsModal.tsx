import React, { useState } from 'react';
import { ADDR, CHANNELS, GEQ_BANDS, LINE_OUT_MODES } from '../katana/params';
import { KatanaHook } from '../katana/useKatana';
import { encode2x7 } from '../katana/protocol';

interface SavePatchModalProps {
  katana: KatanaHook;
  onClose: () => void;
}

export const SavePatchModal: React.FC<SavePatchModalProps> = ({ katana, onClose }) => {
  const currentCh = katana.get2x7(ADDR.PATCH_SEL, 0);
  const [targetSlot, setTargetSlot] = useState<number>(currentCh === 4 ? 0 : currentCh);
  const [name, setName] = useState<string>(katana.getPatchName());
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleWrite = () => {
    katana.setPatchName(name);
    window.setTimeout(() => {
      const [b0, b1] = encode2x7(targetSlot);
      // 0x7F000104 Patch Write expects target slot index
      katana.set2x7(ADDR.PATCH_WRITE, (b0 << 7) | b1);
      const label = CHANNELS.find((c) => c.id === targetSlot)?.label ?? `CH ${targetSlot}`;
      setSavedMsg(`Written "${name.trim() || 'PATCH'}" to ${label}!`);
      window.setTimeout(() => onClose(), 900);
    }, 80);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="chain-modal flasher-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div className="section-caption" style={{ marginBottom: 4 }}>
              WRITE TO AMP MEMORY
            </div>
            <h2 className="modal-title">Save Patch to Channel</h2>
          </div>
          <button type="button" className="rack-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="flasher-info-box">
          <label className="insert-label">PATCH NAME (MAX 16 CHARS)</label>
          <input
            className="host-input"
            style={{ width: '100%', fontSize: 14, padding: '8px 10px' }}
            maxLength={16}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />

          <div className="section-caption" style={{ marginTop: 6, marginBottom: 4 }}>
            TARGET CHANNEL SLOT
          </div>
          <div className="save-slot-grid">
            {CHANNELS.filter((c) => c.writable).map((ch) => (
              <button
                key={ch.id}
                type="button"
                className={`ch-btn ${targetSlot === ch.id ? 'active' : ''}`}
                onClick={() => setTargetSlot(ch.id)}
              >
                <span className={`led-dot ${targetSlot === ch.id ? 'led-red' : ''}`} />
                {ch.label}
              </button>
            ))}
          </div>
        </div>

        {savedMsg && <div className="flash-success-box">{savedMsg}</div>}

        <div className="modal-footer">
          <button type="button" className="rack-btn" onClick={onClose}>
            CANCEL
          </button>
          <button type="button" className="rack-btn primary" onClick={handleWrite}>
            WRITE TO AMP
          </button>
        </div>
      </div>
    </div>
  );
};

interface GlobalSettingsModalProps {
  katana: KatanaHook;
  onClose: () => void;
}

export const GlobalSettingsModal: React.FC<GlobalSettingsModalProps> = ({ katana, onClose }) => {
  const eqSw = katana.getByte(ADDR.SYS_EQ_SW, 0) === 1;
  const eqPos = katana.getByte(ADDR.SYS_EQ_POS, 1);
  const lineOut = katana.getByte(ADDR.SYS_LINE_OUT_MODE, 0);
  const expand = katana.getByte(ADDR.SYS_EXPAND_MODE, 0) === 1;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="chain-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div className="section-caption" style={{ marginBottom: 4 }}>
              SYSTEM / GLOBAL SETTINGS
            </div>
            <h2 className="modal-title">Global EQ &amp; Output Air Feel</h2>
          </div>
          <button type="button" className="rack-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="insert-pos-grid">
          <div className="insert-row">
            <span className="insert-label">LINE OUT AIR FEEL</span>
            <div className="segmented">
              {LINE_OUT_MODES.map((m, idx) => (
                <button
                  key={m}
                  type="button"
                  className={lineOut === idx ? 'active' : ''}
                  onClick={() => katana.setByte(ADDR.SYS_LINE_OUT_MODE, idx)}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="insert-row">
            <span className="insert-label">STEREO EXPAND MODE</span>
            <button
              type="button"
              className={`hw-toggle ${expand ? 'active-amber' : ''}`}
              style={{ flex: 'none', padding: '6px 14px' }}
              onClick={() => katana.setByte(ADDR.SYS_EXPAND_MODE, expand ? 0 : 1)}
            >
              <span className={`led-dot ${expand ? 'led-amber' : ''}`} />
              {expand ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        <div className="modal-section">
          <div className="inspector-header" style={{ marginBottom: 10, paddingBottom: 10 }}>
            <div className="inspector-title-group">
              <button
                type="button"
                className={`bypass-btn ${eqSw ? 'on' : ''}`}
                onClick={() => katana.setByte(ADDR.SYS_EQ_SW, eqSw ? 0 : 1)}
              >
                <span className={`led-dot ${eqSw ? 'led-amber' : ''}`} />
                GLOBAL EQ {eqSw ? 'ON' : 'OFF'}
              </button>
            </div>
            <div className="segmented">
              <button
                type="button"
                className={eqPos === 0 ? 'active' : ''}
                onClick={() => katana.setByte(ADDR.SYS_EQ_POS, 0)}
              >
                INPUT
              </button>
              <button
                type="button"
                className={eqPos === 1 ? 'active' : ''}
                onClick={() => katana.setByte(ADDR.SYS_EQ_POS, 1)}
              >
                OUTPUT
              </button>
            </div>
          </div>

          <div className="geq-rack">
            {GEQ_BANDS.map((band, idx) => {
              const addr = ADDR.SYS_EQ_GEQ_BASE + idx;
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
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="rack-btn primary" onClick={onClose}>
            DONE
          </button>
        </div>
      </div>
    </div>
  );
};
