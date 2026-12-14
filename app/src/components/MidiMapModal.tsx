import React, { useEffect, useState } from 'react';
import { BLE_ACTIONS, BleMidiRule } from '../katana/protocol';
import { KatanaHook } from '../katana/useKatana';

interface MidiMapModalProps {
  katana: KatanaHook;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const MidiMapModal: React.FC<MidiMapModalProps> = ({ katana, onClose, onToast }) => {
  const [rules, setRules] = useState<BleMidiRule[]>(katana.bleRules);
  const [learningIdx, setLearningIdx] = useState<number | null>(null);
  const [lastSeenSeq, setLastSeenSeq] = useState<number>(katana.lastBleEvent?.seq ?? 0);

  useEffect(() => {
    katana.requestBleMap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setRules(katana.bleRules);
  }, [katana.bleRules]);

  // MIDI Learn: capture the next incoming BLE-MIDI PC/CC event
  useEffect(() => {
    const ev = katana.lastBleEvent;
    if (learningIdx === null || !ev || ev.seq <= lastSeenSeq) return;
    setLastSeenSeq(ev.seq);
    setRules((prev) =>
      prev.map((r, idx) =>
        idx === learningIdx ? { ...r, msgType: ev.msgType, number: ev.d1 } : r
      )
    );
    onToast(`Learned ${ev.msgType === 1 ? 'PC' : 'CC'} #${ev.d1} from BLE pedal`);
    setLearningIdx(null);
  }, [katana.lastBleEvent, learningIdx, lastSeenSeq, onToast]);

  const addRule = () => {
    if (rules.length >= 24) return;
    setRules((prev) => [...prev, { msgType: 2, number: 24, action: 13 }]);
  };

  const removeRule = (idx: number) => {
    if (learningIdx === idx) setLearningIdx(null);
    setRules((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateRule = (idx: number, patch: Partial<BleMidiRule>) => {
    setRules((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const handleSave = () => {
    katana.saveBleMap(rules);
    onToast(`Saved ${rules.length} BLE-MIDI rules to ESP32 NVS`);
    onClose();
  };

  const handleReset = () => {
    katana.resetBleMap();
    onToast('Reset BLE-MIDI mapping to factory defaults');
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="chain-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title">BLE-MIDI MAPPING &amp; MIDI LEARN</h3>
            <div className="chain-preview-hint">
              Remap any PC/CC from Sonicake Pocket Control or M-VAVE Chocolate (up to 24 rules, saved in ESP32 NVS).
            </div>
          </div>
          <button type="button" className="rack-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="midi-map-list">
          {rules.map((rule, idx) => (
            <div key={idx} className={`midi-map-row ${learningIdx === idx ? 'learning' : ''}`}>
              <select
                className="hw-select compact"
                value={rule.msgType}
                onChange={(e) => updateRule(idx, { msgType: Number(e.target.value) as 1 | 2 })}
              >
                <option value={1}>PC</option>
                <option value={2}>CC</option>
              </select>
              <input
                type="number"
                className="host-input midi-num-input"
                min={0}
                max={127}
                value={rule.number}
                onChange={(e) =>
                  updateRule(idx, { number: Math.max(0, Math.min(127, Number(e.target.value) || 0)) })
                }
              />
              <select
                className="hw-select midi-act-select"
                value={rule.action}
                onChange={(e) => updateRule(idx, { action: Number(e.target.value) })}
              >
                {BLE_ACTIONS.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className={`rack-btn ${learningIdx === idx ? 'primary' : ''}`}
                onClick={() => {
                  setLastSeenSeq(katana.lastBleEvent?.seq ?? 0);
                  setLearningIdx(learningIdx === idx ? null : idx);
                }}
                title="Click then press a switch or move expression pedal on your BLE controller"
              >
                {learningIdx === idx ? 'PRESS PEDAL…' : 'LEARN'}
              </button>
              <button
                type="button"
                className="rack-btn danger"
                onClick={() => removeRule(idx)}
                title="Remove rule"
              >
                ✕
              </button>
            </div>
          ))}
        </div>

        <div className="modal-actions space-between">
          <div className="utility-group">
            <button type="button" className="rack-btn" onClick={addRule} disabled={rules.length >= 24}>
              + ADD RULE ({rules.length}/24)
            </button>
            <button type="button" className="rack-btn" onClick={handleReset}>
              RESET DEFAULTS
            </button>
          </div>
          <div className="utility-group">
            <button type="button" className="rack-btn" onClick={onClose}>
              CANCEL
            </button>
            <button type="button" className="rack-btn primary" onClick={handleSave}>
              SAVE TO ESP32
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
