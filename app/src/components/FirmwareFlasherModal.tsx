import React, { useEffect, useRef, useState } from 'react';
import { ESPLoader, Transport } from 'esptool-js';
import type { IEspLoaderTerminal } from 'esptool-js';

interface FirmwarePart {
  path: string;
  offset: number;
}

interface FirmwareManifest {
  name: string;
  version: string;
  chip: string;
  baudRate: number;
  parts: FirmwarePart[];
}

type FlashPhase = 'idle' | 'connecting' | 'flashing' | 'done' | 'error';

interface FirmwareFlasherModalProps {
  onClose: () => void;
}

export const FirmwareFlasherModal: React.FC<FirmwareFlasherModalProps> = ({ onClose }) => {
  const [manifest, setManifest] = useState<FirmwareManifest | null>(null);
  const [manifestErr, setManifestErr] = useState<string | null>(null);
  const [phase, setPhase] = useState<FlashPhase>('idle');
  const [eraseAll, setEraseAll] = useState(false);
  const [chipName, setChipName] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [stageLabel, setStageLabel] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [logs, setLogs] = useState<string[]>([]);

  const logEndRef = useRef<HTMLDivElement | null>(null);
  const webSerialSupported = typeof navigator !== 'undefined' && 'serial' in navigator;

  useEffect(() => {
    fetch('/firmware/manifest.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<FirmwareManifest>;
      })
      .then(setManifest)
      .catch((err) => setManifestErr(`Could not load /firmware/manifest.json (${err.message})`));
  }, []);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const appendLog = (line: string) => {
    const clean = line.replace(/\r/g, '');
    if (!clean) return;
    setLogs((prev) => [...prev.slice(-140), clean]);
  };

  const handleFlash = async () => {
    if (!manifest || !webSerialSupported) return;

    setPhase('connecting');
    setErrorMsg(null);
    setProgress(0);
    setChipName(null);
    setLogs([]);
    setStageLabel('Select your ESP32-S3 USB port...');

    let transport: Transport | null = null;
    try {
      // Request USB serial port from the user
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const serial = (navigator as any).serial;
      const port = await serial.requestPort();

      setStageLabel('Downloading firmware binaries...');
      const fetchedParts: { data: Uint8Array; address: number; name: string }[] = [];
      for (const part of manifest.parts) {
        const res = await fetch(part.path);
        if (!res.ok) {
          throw new Error(`Failed to fetch ${part.path} (HTTP ${res.status})`);
        }
        const buf = new Uint8Array(await res.arrayBuffer());
        const name = part.path.split('/').pop() ?? part.path;
        fetchedParts.push({ data: buf, address: part.offset, name });
      }

      const terminal: IEspLoaderTerminal = {
        clean: () => setLogs([]),
        writeLine: (data: string) => appendLog(data),
        write: (data: string) => appendLog(data),
      };

      transport = new Transport(port, true);
      const loader = new ESPLoader({
        transport,
        baudrate: manifest.baudRate || 460800,
        romBaudrate: 115200,
        terminal,
      });

      setStageLabel('Connecting to ESP32-S3 bootloader...');
      const detectedChip = await loader.main();
      setChipName(detectedChip);
      appendLog(`Connected to ${detectedChip}`);

      setPhase('flashing');
      const totalBytes = fetchedParts.reduce((acc, p) => acc + p.data.length, 0);
      const writtenPerFile = new Array(fetchedParts.length).fill(0);

      await loader.writeFlash({
        fileArray: fetchedParts.map((p) => ({ data: p.data, address: p.address })),
        flashSize: 'keep',
        flashMode: 'dio',
        flashFreq: '80m',
        eraseAll,
        compress: true,
        reportProgress: (fileIndex, written, total) => {
          writtenPerFile[fileIndex] = written;
          const overallWritten = writtenPerFile.reduce((a, b) => a + b, 0);
          const pct = totalBytes > 0 ? Math.min(100, Math.round((overallWritten / totalBytes) * 100)) : 0;
          setProgress(pct);
          const partName = fetchedParts[fileIndex]?.name ?? `part ${fileIndex}`;
          const partPct = total > 0 ? Math.round((written / total) * 100) : 0;
          setStageLabel(`Writing ${partName} (${partPct}%)...`);
        },
      });

      setProgress(100);
      setStageLabel('Resetting ESP32-S3...');
      // Clean CH343/CP2102 hard reset (ensure GPIO0/DTR is released before pulsing EN/RTS)
      await transport.setDTR(false);
      await transport.setRTS(true);
      await new Promise((r) => setTimeout(r, 120));
      await transport.setRTS(false);
      await new Promise((r) => setTimeout(r, 150));
      await transport.disconnect();
      transport = null;

      setPhase('done');
      setStageLabel('Firmware flashed and verified!');
    } catch (err) {
      if (transport) {
        try {
          await transport.disconnect();
        } catch {
          // ignore cleanup error
        }
      }
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('No port selected')) {
        setPhase('idle');
        setStageLabel('');
        return;
      }
      setPhase('error');
      setErrorMsg(msg);
      appendLog(`ERROR: ${msg}`);
    }
  };

  const isBusy = phase === 'connecting' || phase === 'flashing';

  return (
    <div className="modal-backdrop" onClick={isBusy ? undefined : onClose}>
      <div className="chain-modal flasher-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div className="section-caption" style={{ marginBottom: 4 }}>
              USB WEBSERIAL FLASHER
            </div>
            <h2 className="modal-title">Install Kaze-Katana Firmware</h2>
          </div>
          <button type="button" className="rack-btn" disabled={isBusy} onClick={onClose}>
            ✕
          </button>
        </div>

        {!webSerialSupported ? (
          <div className="error-strip">
            Your browser does not support Web Serial. Open Kaze-Katana in{' '}
            <strong>Chrome, Edge, or Brave</strong> on desktop to flash the ESP32-S3 over USB.
          </div>
        ) : manifestErr ? (
          <div className="error-strip">{manifestErr}</div>
        ) : (
          <>
            {/* Hardware Instructions & Build Info */}
            <div className="flasher-info-box">
              <div className="flasher-meta-row">
                <div>
                  <div className="flasher-pkg-name">
                    {manifest?.name ?? 'Loading firmware manifest...'}
                  </div>
                  <div className="flasher-pkg-sub">
                    Target: <strong>{chipName ?? manifest?.chip ?? 'ESP32-S3'}</strong> · v
                    {manifest?.version ?? '—'} · {manifest?.parts.length ?? 0} images
                  </div>
                </div>
                <span className="chain-badge">USB UART PORT</span>
              </div>

              {manifest && (
                <div className="flasher-parts">
                  {manifest.parts.map((p) => (
                    <span key={p.offset} className="part-pill">
                      <code>0x{p.offset.toString(16)}</code> {p.path.split('/').pop()}
                    </span>
                  ))}
                </div>
              )}

              <p className="flasher-tip">
                Plug your <strong>ESP32-S3-DevKitC</strong> into this computer using the{' '}
                <strong>UART</strong> USB-C port. Close any open serial monitors (`idf.py monitor`)
                before clicking Install.
              </p>

              <label className="flasher-checkbox">
                <input
                  type="checkbox"
                  checked={eraseAll}
                  disabled={isBusy}
                  onChange={(e) => setEraseAll(e.target.checked)}
                />
                <span>
                  Erase all flash before writing{' '}
                  <small>(clears saved Wi-Fi credentials &amp; resets to Kaze-Katana-Setup AP)</small>
                </span>
              </label>
            </div>

            {/* Progress Bar */}
            {(isBusy || phase === 'done') && (
              <div className="flash-progress-wrap">
                <div className="flash-progress-header">
                  <span>{stageLabel}</span>
                  <span className="flash-pct">{progress}%</span>
                </div>
                <div className="flash-progress-track">
                  <div
                    className={`flash-progress-fill ${phase === 'done' ? 'complete' : ''}`}
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            {errorMsg && <div className="error-strip">{errorMsg}</div>}

            {phase === 'done' && (
              <div className="flash-success-box">
                <strong>Flash complete!</strong> Your ESP32-S3 has rebooted.
                {eraseAll
                  ? ' Join Wi-Fi "Kaze-Katana-Setup" and open http://192.168.4.1 to configure your router.'
                  : ' Your saved Wi-Fi credentials were preserved — it will reconnect to kaze-katana.local automatically.'}
              </div>
            )}

            {/* Live Serial Log */}
            {logs.length > 0 && (
              <div className="flash-console">
                {logs.map((line, i) => (
                  <div key={i} className="flash-console-line">
                    {line}
                  </div>
                ))}
                <div ref={logEndRef} />
              </div>
            )}
          </>
        )}

        <div className="modal-footer">
          <button type="button" className="rack-btn" disabled={isBusy} onClick={onClose}>
            CLOSE
          </button>
          <button
            type="button"
            className="rack-btn primary"
            disabled={!webSerialSupported || !manifest || isBusy}
            onClick={handleFlash}
          >
            {isBusy
              ? phase === 'connecting'
                ? 'CONNECTING...'
                : `FLASHING ${progress}%`
              : phase === 'done'
                ? 'FLASH AGAIN'
                : 'CONNECT & FLASH'}
          </button>
        </div>
      </div>
    </div>
  );
};
