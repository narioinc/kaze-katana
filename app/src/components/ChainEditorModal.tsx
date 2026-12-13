import React, { useState } from 'react';
import { ADDR } from '../katana/params';
import { KatanaHook } from '../katana/useKatana';

export type ChainNodeId =
  | 'pedal_fx'
  | 'boost'
  | 'mod'
  | 'fx'
  | 'amp'
  | 'eq'
  | 'sr'
  | 'delay'
  | 'reverb'
  | 'ns';

export interface ChainTemplate {
  id: number;
  name: string;
  desc: string;
  core: Array<'boost' | 'mod' | 'fx' | 'amp' | 'delay' | 'reverb'>;
}

export const CORE_CHAINS: ChainTemplate[] = [
  {
    id: 0,
    name: 'CHAIN 1',
    desc: 'Classic Loop — Booster in front, Mod/FX/Delay/Reverb after Amp',
    core: ['boost', 'amp', 'mod', 'fx', 'delay', 'reverb'],
  },
  {
    id: 1,
    name: 'CHAIN 2',
    desc: 'Pre-Amp Mod — Booster + Mod in front, FX/Delay/Reverb after Amp',
    core: ['boost', 'mod', 'amp', 'fx', 'delay', 'reverb'],
  },
  {
    id: 2,
    name: 'CHAIN 3',
    desc: 'Pedalboard Front — Booster/Mod/FX in front, Delay/Reverb after Amp',
    core: ['boost', 'mod', 'fx', 'amp', 'delay', 'reverb'],
  },
  {
    id: 3,
    name: 'CHAIN 4',
    desc: 'Mod Before Drive — Mod → Booster → Amp → FX → Delay → Reverb',
    core: ['mod', 'boost', 'amp', 'fx', 'delay', 'reverb'],
  },
];

export function buildFullSignalOrder(
  chainPtn: number,
  eqPos: number,
  pedalFxPos: number,
  srPos: number
): ChainNodeId[] {
  const tpl = CORE_CHAINS[chainPtn] ?? CORE_CHAINS[1];
  const list: ChainNodeId[] = [...tpl.core];

  // Insert EQ relative to AMP (0 = Amp In / before AMP, 1 = Amp Out / after AMP)
  const ampIdx = list.indexOf('amp');
  if (ampIdx !== -1) {
    list.splice(eqPos === 0 ? ampIdx : ampIdx + 1, 0, 'eq');
  }

  // Insert Pedal FX (0 = Input / front, 1 = Post Amp)
  if (pedalFxPos === 0) {
    list.unshift('pedal_fx');
  } else {
    const aIdx = list.indexOf('amp');
    list.splice(aIdx + 1, 0, 'pedal_fx');
  }

  // Insert Send/Return (0 = Post Amp, 1 = Post Reverb)
  if (srPos === 0) {
    const aIdx = list.indexOf('amp');
    list.splice(aIdx + 1, 0, 'sr');
  } else {
    const rIdx = list.indexOf('reverb');
    list.splice(rIdx + 1, 0, 'sr');
  }

  list.push('ns');
  return list;
}

const NODE_META: Record<ChainNodeId, { label: string; movable?: boolean; isAmp?: boolean }> = {
  pedal_fx: { label: 'PEDAL FX', movable: true },
  boost: { label: 'BOOSTER', movable: true },
  mod: { label: 'MOD', movable: true },
  fx: { label: 'FX', movable: true },
  amp: { label: 'AMP', isAmp: true },
  eq: { label: 'EQ', movable: true },
  sr: { label: 'S/R', movable: true },
  delay: { label: 'DELAY' },
  reverb: { label: 'REVERB' },
  ns: { label: 'NS' },
};

interface ChainEditorModalProps {
  katana: KatanaHook;
  onClose: () => void;
}

export const ChainEditorModal: React.FC<ChainEditorModalProps> = ({ katana, onClose }) => {
  const [chainPtn, setChainPtn] = useState<number>(() => katana.getByte(ADDR.CHAIN_PTN, 1));
  const [eqPos, setEqPos] = useState<number>(() => katana.getByte(ADDR.EQ_POSITION, 1));
  const [pedalFxPos, setPedalFxPos] = useState<number>(() => katana.getByte(ADDR.PEDAL_FX_POS, 0));
  const [srPos, setSrPos] = useState<number>(() => katana.getByte(ADDR.SEND_RETURN_POS, 0));
  const [dragNode, setDragNode] = useState<ChainNodeId | null>(null);

  const ordered = buildFullSignalOrder(chainPtn, eqPos, pedalFxPos, srPos);

  // Snap drag-and-drop onto the nearest valid Katana MkII hardware routing
  const handleDropOnNode = (target: ChainNodeId) => {
    if (!dragNode || dragNode === target) return;
    const ampIdx = ordered.indexOf('amp');
    const targetIdx = ordered.indexOf(target);
    const beforeAmp = targetIdx <= ampIdx;

    if (dragNode === 'eq') {
      setEqPos(beforeAmp ? 0 : 1);
    } else if (dragNode === 'pedal_fx') {
      setPedalFxPos(beforeAmp ? 0 : 1);
    } else if (dragNode === 'sr') {
      const revIdx = ordered.indexOf('reverb');
      setSrPos(targetIdx >= revIdx ? 1 : 0);
    } else if (dragNode === 'mod') {
      if (!beforeAmp) {
        setChainPtn(0); // MOD after AMP
      } else if (target === 'boost' || targetIdx === 0) {
        setChainPtn(3); // MOD before BST
      } else {
        setChainPtn(1); // BST -> MOD -> AMP
      }
    } else if (dragNode === 'fx') {
      setChainPtn(beforeAmp ? 2 : 1);
    } else if (dragNode === 'boost') {
      const modIdx = ordered.indexOf('mod');
      if (targetIdx > modIdx && beforeAmp) {
        setChainPtn(3); // MOD -> BST -> AMP
      } else {
        setChainPtn(1); // BST -> MOD -> AMP
      }
    }
    setDragNode(null);
  };

  const handleSave = () => {
    katana.setByte(ADDR.CHAIN_PTN, chainPtn);
    katana.setByte(ADDR.EQ_POSITION, eqPos);
    katana.setByte(ADDR.PEDAL_FX_POS, pedalFxPos);
    katana.setByte(ADDR.SEND_RETURN_POS, srPos);
    onClose();
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="chain-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div className="section-caption" style={{ marginBottom: 4 }}>
              SIGNAL CHAIN ROUTING
            </div>
            <h2 className="modal-title">Edit Katana MkII Signal Path</h2>
          </div>
          <button type="button" className="rack-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        {/* Live Interactive Drag-and-Snap Signal Flow */}
        <div className="chain-preview-box">
          <div className="chain-preview-hint">
            Drag <strong>MOD</strong>, <strong>FX</strong>, <strong>BST</strong>, <strong>EQ</strong>, <strong>PEDAL FX</strong>, or <strong>S/R</strong> across <strong>AMP</strong> — snaps to valid Katana MkII DSP routes.
          </div>
          <div className="chain-flow-strip">
            <span className="flow-jack">IN</span>
            {ordered.map((node) => {
              const meta = NODE_META[node];
              return (
                <React.Fragment key={node}>
                  <span className="flow-wire" />
                  <div
                    draggable={Boolean(meta.movable)}
                    onDragStart={() => setDragNode(node)}
                    onDragEnd={() => setDragNode(null)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDropOnNode(node)}
                    className={`flow-node ${meta.isAmp ? 'is-amp' : ''} ${
                      meta.movable ? 'is-movable' : ''
                    } ${dragNode === node ? 'dragging' : ''}`}
                  >
                    {meta.label}
                  </div>
                </React.Fragment>
              );
            })}
            <span className="flow-wire" />
            <span className="flow-jack">OUT</span>
          </div>
        </div>

        {/* 4 Hardware Core Chain Templates */}
        <div className="modal-section">
          <div className="section-caption">CORE DSP CHAIN (4 HARDWARE TEMPLATES)</div>
          <div className="chain-template-grid">
            {CORE_CHAINS.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                className={`chain-tpl-card ${chainPtn === tpl.id ? 'active' : ''}`}
                onClick={() => setChainPtn(tpl.id)}
              >
                <div className="tpl-top">
                  <span className={`led-dot ${chainPtn === tpl.id ? 'led-amber' : ''}`} />
                  <span className="tpl-name">{tpl.name}</span>
                </div>
                <div className="tpl-route">
                  {tpl.core.map((c) => NODE_META[c].label).join(' → ')}
                </div>
                <div className="tpl-desc">{tpl.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* 3 Independent Insert Positions */}
        <div className="modal-section">
          <div className="section-caption">MOVABLE INSERT POSITIONS</div>
          <div className="insert-pos-grid">
            <div className="insert-row">
              <span className="insert-label">EQ POSITION</span>
              <div className="segmented">
                <button type="button" className={eqPos === 0 ? 'active' : ''} onClick={() => setEqPos(0)}>
                  AMP IN (PRE)
                </button>
                <button type="button" className={eqPos === 1 ? 'active' : ''} onClick={() => setEqPos(1)}>
                  AMP OUT (POST)
                </button>
              </div>
            </div>

            <div className="insert-row">
              <span className="insert-label">PEDAL FX</span>
              <div className="segmented">
                <button type="button" className={pedalFxPos === 0 ? 'active' : ''} onClick={() => setPedalFxPos(0)}>
                  INPUT (FRONT)
                </button>
                <button type="button" className={pedalFxPos === 1 ? 'active' : ''} onClick={() => setPedalFxPos(1)}>
                  POST AMP
                </button>
              </div>
            </div>

            <div className="insert-row">
              <span className="insert-label">SEND / RETURN</span>
              <div className="segmented">
                <button type="button" className={srPos === 0 ? 'active' : ''} onClick={() => setSrPos(0)}>
                  POST AMP
                </button>
                <button type="button" className={srPos === 1 ? 'active' : ''} onClick={() => setSrPos(1)}>
                  POST REVERB
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="rack-btn" onClick={onClose}>
            CANCEL
          </button>
          <button type="button" className="rack-btn primary" onClick={handleSave}>
            SAVE ROUTING
          </button>
        </div>
      </div>
    </div>
  );
};
