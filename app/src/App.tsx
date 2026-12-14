import React, { useEffect, useRef, useState } from 'react';
import { ADDR, CHANNELS } from './katana/params';
import { BleTarget } from './katana/protocol';
import { exportCurrentPatchTSL, importPatchTSL } from './katana/tsl';
import { useKatana } from './katana/useKatana';
import { AmpFaceplate } from './components/AmpFaceplate';
import { EffectBlockId, SignalChain } from './components/SignalChain';
import { EffectInspector } from './components/EffectInspector';
import { FirmwareFlasherModal } from './components/FirmwareFlasherModal';
import { GlobalSettingsModal, SavePatchModal } from './components/GlobalSettingsModal';
import { MidiLogsDeck } from './components/MidiLogsDeck';
import { MidiMapModal } from './components/MidiMapModal';
import { GigModeModal } from './components/GigModeModal';
import { PatchLibraryModal } from './components/PatchLibraryModal';

export const App: React.FC = () => {
  const katana = useKatana();
  const [selectedBlock, setSelectedBlock] = useState<EffectBlockId>('reverb');
  const [showFlasher, setShowFlasher] = useState(false);
  const [showSave, setShowSave] = useState(false);
  const [showGlobal, setShowGlobal] = useState(false);
  const [showBleConfirm, setShowBleConfirm] = useState(false);
  const [showLogs, setShowLogs] = useState(false);
  const [showMidiMap, setShowMidiMap] = useState(false);
  const [showGigMode, setShowGigMode] = useState(false);
  const [showLibrary, setShowLibrary] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [hostInput, setHostInput] = useState(katana.host);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3000);
  };

  const handleExportTSL = () => {
    const json = exportCurrentPatchTSL(katana);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${katana.getPatchName().trim().replace(/\s+/g, '_') || 'katana_patch'}.tsl`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported patch as .tsl');
  };

  const handleImportTSL = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const res = importPatchTSL(String(reader.result || ''), katana);
        showToast(`Loaded "${res.name}" (${res.appliedCount} params)`);
      } catch (err) {
        showToast(`Import failed: ${err instanceof Error ? err.message : 'invalid file'}`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const activeChannel = katana.get2x7(ADDR.PATCH_SEL, 0);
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
          {katana.connState === 'connected' && (
            <div className="ble-controls">
              <select
                className="ble-target-select"
                aria-label="BLE MIDI pedal target"
                value={katana.status.bleTarget}
                onChange={(e) => {
                  const target = Number(e.target.value) as BleTarget;
                  katana.setBleTarget(target);
                  const names = ['Any BLE-MIDI Pedal', 'Sonicake Pocket Control', 'M-VAVE Chocolate / Plus'];
                  showToast(`BLE scan target: ${names[target]}`);
                }}
                title="Choose which Bluetooth MIDI foot controller to scan for"
              >
                <option value={0}>Any BLE-MIDI</option>
                <option value={1}>Sonicake Pocket Control</option>
                <option value={2}>M-VAVE Chocolate / Plus</option>
              </select>
              <button
                type="button"
                className={`ble-pill ${
                  katana.status.bleState === 2
                    ? 'paused'
                    : katana.status.bleState === 0
                      ? 'scanning'
                      : ''
                }`}
                onClick={() => {
                  if (katana.status.bleState === 1) {
                    setShowBleConfirm(true);
                  } else if (katana.status.bleState === 2) {
                    katana.reconnectBle();
                    showToast(`Scanning for ${katana.status.bleName || 'BLE-MIDI pedal'}…`);
                  } else {
                    katana.reconnectBle();
                    showToast('Triggered immediate BLE-MIDI scan…');
                  }
                }}
                title={
                  katana.status.bleState === 1
                    ? `Connected to ${katana.status.bleName || 'BLE-MIDI'} — click to disconnect`
                    : katana.status.bleState === 2
                      ? `BLE-MIDI paused — click to scan & reconnect`
                      : `Scanning for BLE-MIDI pedals — click to scan immediately`
                }
              >
                <span
                  className={`led-dot ${
                    katana.status.bleState === 1
                      ? 'led-blue'
                      : katana.status.bleState === 0
                        ? 'led-amber'
                        : ''
                  }`}
                />
                {katana.status.bleState === 1
                  ? `BLE: ${katana.status.bleName || 'PEDAL'}`
                  : katana.status.bleState === 2
                    ? `BLE: ${katana.status.bleName ? `${katana.status.bleName} ` : ''}(OFF)`
                    : 'BLE: SCANNING…'}
              </button>
            </div>
          )}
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
      {toast && <div className="flash-success-box">{toast}</div>}

      {/* Utility Action Strip */}
      <div className="utility-bar">
        <div className="utility-group">
          <button type="button" className="rack-btn primary" onClick={() => setShowSave(true)}>
            SAVE TO CH
          </button>
          <button type="button" className="rack-btn" onClick={() => setShowLibrary(true)}>
            LIBRARY
          </button>
          <button type="button" className="rack-btn" onClick={() => fileInputRef.current?.click()}>
            IMPORT .TSL
          </button>
          <button type="button" className="rack-btn" onClick={handleExportTSL}>
            EXPORT .TSL
          </button>
          <button
            type="button"
            className={`rack-btn ${katana.hasAbCompare ? 'primary' : ''}`}
            onClick={() => {
              katana.toggleAbCompare();
              showToast(
                katana.hasAbCompare
                  ? `A/B Compare -> Slot ${katana.abSlot === 'A' ? 'B (Original)' : 'A (Edited)'}`
                  : 'Captured A/B baseline snapshot — tweak knobs, then click A/B to compare'
              );
            }}
            title="Capture baseline & toggle A/B tone comparison"
          >
            {katana.hasAbCompare ? `A/B (${katana.abSlot})` : 'A/B SNAP'}
          </button>
          <button
            type="button"
            className="rack-btn"
            disabled={!katana.canUndo}
            onClick={katana.undo}
            title="Undo last parameter edit"
          >
            UNDO
          </button>
          <button
            type="button"
            className="rack-btn"
            disabled={!katana.canRedo}
            onClick={katana.redo}
            title="Redo parameter edit"
          >
            REDO
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".tsl,.json"
            style={{ display: 'none' }}
            onChange={handleImportTSL}
          />
        </div>
        <div className="utility-group">
          <button type="button" className="rack-btn primary" onClick={() => setShowGigMode(true)}>
            GIG MODE
          </button>
          <button
            type="button"
            className="rack-btn"
            onClick={() => setShowMidiMap(true)}
            title="Customize BLE-MIDI pedal mappings & MIDI Learn"
          >
            MIDI MAP
          </button>
          <button
            type="button"
            className={`rack-btn ${showLogs ? 'primary' : ''}`}
            onClick={() => setShowLogs((v) => !v)}
            title="Show live Katana USB MIDI & BLE-MIDI pedal traffic"
          >
            MIDI LOGS {katana.logs.length > 0 ? `(${katana.logs.length})` : ''}
          </button>
          <button type="button" className="rack-btn" onClick={() => setShowGlobal(true)}>
            GLOBAL EQ &amp; AIR FEEL
          </button>
        </div>
      </div>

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
        {showLogs && (
          <MidiLogsDeck
            logs={katana.logs}
            onClear={katana.clearLogs}
            onClose={() => setShowLogs(false)}
          />
        )}
      </main>

      {showFlasher && <FirmwareFlasherModal host={katana.host} onClose={() => setShowFlasher(false)} />}
      {showSave && <SavePatchModal katana={katana} onClose={() => setShowSave(false)} />}
      {showGlobal && <GlobalSettingsModal katana={katana} onClose={() => setShowGlobal(false)} />}
      {showMidiMap && (
        <MidiMapModal katana={katana} onClose={() => setShowMidiMap(false)} onToast={showToast} />
      )}
      {showGigMode && (
        <GigModeModal katana={katana} onClose={() => setShowGigMode(false)} onToast={showToast} />
      )}
      {showLibrary && (
        <PatchLibraryModal katana={katana} onClose={() => setShowLibrary(false)} onToast={showToast} />
      )}
      {showBleConfirm && (
        <div className="modal-backdrop" onClick={() => setShowBleConfirm(false)}>
          <div className="chain-modal confirm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">DISCONNECT BLE-MIDI PEDAL</h3>
              <button
                type="button"
                className="rack-btn"
                onClick={() => setShowBleConfirm(false)}
              >
                ✕
              </button>
            </div>
            <p className="confirm-body">
              Disconnect from <strong>{katana.status.bleName || 'BLE-MIDI controller'}</strong>?
              Auto-connect will stay paused until you click the BLE button again.
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="rack-btn"
                onClick={() => setShowBleConfirm(false)}
              >
                CANCEL
              </button>
              <button
                type="button"
                className="rack-btn danger"
                onClick={() => {
                  katana.disconnectBle();
                  setShowBleConfirm(false);
                  showToast(`Disconnected ${katana.status.bleName || 'BLE-MIDI pedal'}`);
                }}
              >
                DISCONNECT
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
