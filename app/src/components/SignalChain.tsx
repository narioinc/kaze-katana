import React, { useState } from 'react';
import {
  ADDR,
  BOOSTER_TYPES,
  COLOR_SLOTS,
  DELAY_TYPES,
  MOD_FX_TYPES,
  PEDAL_FX_TYPES,
  REVERB_TYPES,
} from '../katana/params';
import { KatanaHook } from '../katana/useKatana';
import { buildFullSignalOrder, ChainEditorModal, CORE_CHAINS } from './ChainEditorModal';

export type EffectBlockId = 'pedal_fx' | 'boost' | 'mod' | 'fx' | 'sr' | 'delay' | 'reverb' | 'eq' | 'ns';

interface SignalChainProps {
  katana: KatanaHook;
  selected: EffectBlockId;
  onSelect: (id: EffectBlockId) => void;
}

interface BlockConfig {
  id: EffectBlockId;
  label: string;
  swAddr: number;
  colorAddr?: number;
  refreshBlock?: [number, number];
  subtitle: (k: KatanaHook) => string;
}

const BLOCK_MAP: Record<EffectBlockId, BlockConfig> = {
  pedal_fx: {
    id: 'pedal_fx',
    label: 'PEDAL FX',
    swAddr: ADDR.PEDAL_FX_SW,
    subtitle: (k) => PEDAL_FX_TYPES[k.getByte(ADDR.PEDAL_FX_TYPE, 0)] ?? 'Wah',
  },
  boost: {
    id: 'boost',
    label: 'BOOSTER',
    swAddr: ADDR.BOOST_SW,
    colorAddr: ADDR.SEL_BOOST,
    refreshBlock: [0x60000010, 0x0a],
    subtitle: (k) => BOOSTER_TYPES[k.getByte(ADDR.BOOST_TYPE, 10)] ?? 'Boost',
  },
  mod: {
    id: 'mod',
    label: 'MOD',
    swAddr: ADDR.MOD_SW,
    colorAddr: ADDR.SEL_MOD,
    refreshBlock: [0x60000100, 0x02],
    subtitle: (k) => MOD_FX_TYPES[k.getByte(ADDR.MOD_TYPE, 29)] ?? 'Mod',
  },
  fx: {
    id: 'fx',
    label: 'FX',
    swAddr: ADDR.FX_SW,
    colorAddr: ADDR.SEL_FX,
    refreshBlock: [0x60000300, 0x02],
    subtitle: (k) => MOD_FX_TYPES[k.getByte(ADDR.FX_TYPE, 21)] ?? 'FX',
  },
  delay: {
    id: 'delay',
    label: 'DELAY',
    swAddr: ADDR.DLY_SW,
    colorAddr: ADDR.SEL_DELAY,
    refreshBlock: [0x60000520, 0x1a],
    subtitle: (k) => DELAY_TYPES[k.getByte(ADDR.DLY_TYPE, 0)] ?? 'Delay',
  },
  reverb: {
    id: 'reverb',
    label: 'REVERB',
    swAddr: ADDR.REV_SW,
    colorAddr: ADDR.SEL_REVERB,
    refreshBlock: [0x60000540, 0x0c],
    subtitle: (k) => REVERB_TYPES[k.getByte(ADDR.REV_TYPE, 4)] ?? 'Reverb',
  },
  eq: {
    id: 'eq',
    label: 'EQ',
    swAddr: ADDR.EQ_SW,
    subtitle: (k) => (k.getByte(ADDR.EQ_TYPE, 0) === 0 ? 'Parametric' : '10-Band GEQ'),
  },
  sr: {
    id: 'sr',
    label: 'S/R',
    swAddr: ADDR.SR_SW,
    subtitle: (k) => (k.getByte(ADDR.SR_MODE, 0) === 0 ? 'Series' : 'Parallel'),
  },
  ns: {
    id: 'ns',
    label: 'NS',
    swAddr: ADDR.NS_SW,
    subtitle: (k) => `Thr ${k.getByte(ADDR.NS_THRESHOLD, 5)}`,
  },
};

export const SignalChain: React.FC<SignalChainProps> = ({ katana, selected, onSelect }) => {
  const [editingChain, setEditingChain] = useState(false);

  const chainPtn = katana.getByte(ADDR.CHAIN_PTN, 1);
  const eqPos = katana.getByte(ADDR.EQ_POSITION, 1);
  const pedalFxPos = katana.getByte(ADDR.PEDAL_FX_POS, 0);
  const srPos = katana.getByte(ADDR.SEND_RETURN_POS, 0);

  // Dynamically order stompbox tiles + AMP anchor to reflect real Katana MkII audio path
  const visibleNodes = buildFullSignalOrder(chainPtn, eqPos, pedalFxPos, srPos).filter(
    (n): n is EffectBlockId | 'amp' => n === 'amp' || n in BLOCK_MAP
  );

  const activeTemplate = CORE_CHAINS[chainPtn] ?? CORE_CHAINS[1];

  return (
    <section className="signal-chain-wrap">
      <div className="chain-header">
        <span className="section-caption">EFFECTS SIGNAL CHAIN</span>
        <div className="chain-selector">
          <span className="chain-badge">
            {activeTemplate.name} · EQ {eqPos === 0 ? 'PRE' : 'POST'}
          </span>
          <button
            type="button"
            className="rack-btn"
            onClick={() => setEditingChain(true)}
          >
            EDIT CHAIN
          </button>
        </div>
      </div>

      <div className="pedal-strip">
        {visibleNodes.map((node, i) => {
          if (node === 'amp') {
            return (
              <React.Fragment key="amp">
                {i > 0 && <div className="cable-link" />}
                <div className="amp-anchor-tile" title="Preamp / Amp Stage">
                  <span className="amp-anchor-label">AMP</span>
                  <span className="amp-anchor-sub">STAGE</span>
                </div>
              </React.Fragment>
            );
          }

          const blk = BLOCK_MAP[node];
          const isOn = katana.getByte(blk.swAddr, 0) === 1;
          const colorIdx = blk.colorAddr !== undefined ? katana.getByte(blk.colorAddr, 0) : null;
          const colorObj = colorIdx !== null ? COLOR_SLOTS[colorIdx] ?? COLOR_SLOTS[0] : null;
          const isSelected = selected === blk.id;

          return (
            <React.Fragment key={blk.id}>
              {i > 0 && <div className="cable-link" />}
              <div
                className={`stomp-tile ${isSelected ? 'selected' : ''} ${isOn ? 'engaged' : ''}`}
                onClick={() => onSelect(blk.id)}
              >
                <div className="stomp-top">
                  <button
                    type="button"
                    className="stomp-power"
                    title={`Toggle ${blk.label} ${isOn ? 'OFF' : 'ON'}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      katana.setByte(blk.swAddr, isOn ? 0 : 1);
                    }}
                  >
                    <span
                      className="stomp-led"
                      style={
                        isOn
                          ? {
                              backgroundColor: colorObj ? colorObj.hex : '#e59922',
                              boxShadow: `0 0 8px ${colorObj ? colorObj.hex : '#e59922'}`,
                            }
                          : undefined
                      }
                    />
                  </button>
                  <span className="stomp-title">{blk.label}</span>
                </div>

                <div className="stomp-sub">{blk.subtitle(katana)}</div>

                {blk.colorAddr !== undefined && (
                  <div className="color-slot-bar" onClick={(e) => e.stopPropagation()}>
                    {COLOR_SLOTS.map((slot) => (
                      <button
                        key={slot.id}
                        type="button"
                        className={`color-pip ${colorIdx === slot.id ? 'active' : ''}`}
                        title={`${blk.label} ${slot.name} slot`}
                        style={{
                          backgroundColor: colorIdx === slot.id ? slot.hex : '#2a2e35',
                          borderColor: slot.hex,
                        }}
                        onClick={() => {
                          katana.setByte(blk.colorAddr!, slot.id);
                          if (blk.refreshBlock) {
                            const [addr, sz] = blk.refreshBlock;
                            window.setTimeout(() => katana.queryBlock(addr, sz), 120);
                          }
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {editingChain && (
        <ChainEditorModal katana={katana} onClose={() => setEditingChain(false)} />
      )}
    </section>
  );
};
