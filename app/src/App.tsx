import React, { useEffect, useState } from 'react';
import { ADDR, CHANNELS } from './katana/params';
import { useKatana } from './katana/useKatana';
import { AmpFaceplate } from './components/AmpFaceplate';
import { EffectBlockId, SignalChain } from './components/SignalChain';
import { EffectInspector } from './components/EffectInspector';
import { FirmwareFlasherModal } from './components/FirmwareFlasherModal';

export const App: React.FC = () => {
  const katana = useKatana();
  const [selectedBlock, setSelectedBlock] = useState<EffectBlockId>('reverb');
  const [showFlasher, setShowFlasher] = useState(false);
  const [hostInput, setHostInput] = useState(katana.host);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');

  const activeChannel = katana.get2x7(ADDR.PATCH_SEL, 4);
  const patchName = katana.getPatchName();

  useEffect(() => {
    if (!editingName) setNameDraft(patchName);
  }, [patchName, editingName]);

  const handleHostSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    katana.setHost(hostInput);
    katana.connect(hostInput);
  };

  const commitName = () => {
    setEditingName(false);
    if (nameDraft.trim() !== patchName.trim()) {
      katana.setPatchName(nameDraft);
    }
  };

  return (
    <div className="chassis">
      {/* Top Rack Bar */}
      <header className="top-bar">
        <div className="brand-block">
          <div className="brand-title">KAZE-KATANA</div>
          <div className="brand-sub">風 · WIRELESS KATANA STUDIO</div>
        </div>

        {/* Patch LCD Display */}
        <div className="patch-lcd">
          <span className="lcd-slot">
            {CHANNELS.find((c) => c.id === activeChannel)?.label ?? `CH ${activeChannel}`}
          </span>
          {editingName ? (
            <input
              className="lcd-name-input"
              maxLength={16}
              value={nameDraft}
              autoFocus
              onChange={(e) => setNameDraft(e.target.value)}
              onBlur={commitName}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitName();
                if (e.key === 'Escape') setEditingName(false);
              }}
            />
          ) : (
            <button
              type="button"
              className="lcd-name-btn"
              title="Click to rename active patch"
              onClick={() => {
                setNameDraft(patchName);
                setEditingName(true);
              }}
            >
              {patchName}
            </button>
          )}
        </div>

        {/* Connection Bar */}
        <form className="conn-bar" onSubmit={handleHostSubmit}>
          <span
            className={`conn-led ${
              katana.connState === 'connected'
                ? katana.status.usbConnected
                  ? 'led-green'
                  : 'led-amber'
                : 'led-off'
            }`}
            title={
              katana.connState === 'connected'
                ? katana.status.usbConnected
                  ? 'Bridge + Katana USB Online'
                  : 'Bridge Connected (Waiting for Katana USB)'
                : 'Disconnected'
            }
          />
          <input
            className="host-input"
            value={hostInput}
            onChange={(e) => setHostInput(e.target.value)}
            placeholder="kaze-katana.local"
            aria-label="Bridge host"
          />
          <button
            type="submit"
            className="rack-btn"
          >
            {katana.connState === 'connected' ? 'RECONNECT' : 'CONNECT'}
          </button>
          <button
            type="button"
            className="rack-btn"
            disabled={katana.connState !== 'connected'}
            onClick={() => katana.syncAll()}
            title="Pull all parameters from Katana MkII"
          >
            SYNC
          </button>
          <button
            type="button"
            className="rack-btn"
            onClick={() => setShowFlasher(true)}
            title="Flash ESP32-S3 firmware over USB (WebSerial)"
          >
            FLASH ESP32
          </button>
        </form>
      </header>

      {katana.lastError && <div className="error-strip">{katana.lastError}</div>}

      {/* Channel Bank Strip */}
      <nav className="channel-bar" aria-label="Amp Channels">
        {CHANNELS.map((ch) => (
          <button
            key={ch.id}
            type="button"
            className={`ch-btn ${activeChannel === ch.id ? 'active' : ''}`}
            onClick={() => katana.selectChannel(ch.id)}
          >
            <span className={`led-dot ${activeChannel === ch.id ? 'led-red' : ''}`} />
            {ch.label}
          </button>
        ))}
      </nav>

      {/* Main Hardware Workspace */}
      <main className="workspace">
        <AmpFaceplate katana={katana} />
        <SignalChain katana={katana} selected={selectedBlock} onSelect={setSelectedBlock} />
        <EffectInspector katana={katana} block={selectedBlock} />
      </main>

      {showFlasher && <FirmwareFlasherModal onClose={() => setShowFlasher(false)} />}
    </div>
  );
};
