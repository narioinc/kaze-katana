import React, { useEffect, useRef, useState } from 'react';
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
type FlashMode = 'ota' | 'usb';

interface FirmwareFlasherModalProps {
  host: string;
  onClose: () => void;
}

export const FirmwareFlasherModal: React.FC<FirmwareFlasherModalProps> = ({ host, onClose }) => {
  const [mode, setMode] = useState<FlashMode>('usb');
  const [manifest, setManifest] = useState<FirmwareManifest | null>(null);
  const [manifestErr, setManifestErr] = useState<string | null>(null);
  const [phase, setPhase] = useState<FlashPhase>('idle');
  const [eraseAll, setEraseAll] = useState(false);
  const [chipName, setChipName] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [stageLabel, setStageLabel] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [otaFile, setOtaFile] = useState<File | null>(null);

  const logEndRef = useRef<HTMLDivElement | null>(null);
  const webSerialSupported = typeof navigator !== 'undefined' && 'serial' in navigator;

  useEffect(() => {
    fetch('/firmware/manifest.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<FirmwareManifest>;
      })
      .then(setManifest)
      .catch((err) => setManifestErr(`Local USB manifest not hosted here (${err.message}). Use Wi-Fi OTA tab to upload a .bin file.`));
  }, []);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const appendLog = (line: string) => {
    const clean = line.replace(/\r/g, '');
    if (!clean) return;
    setLogs((prev) => [...prev.slice(-140), clean]);
  };

  const handleOtaUpload = () => {
    if (!otaFile) return;
    setPhase('flashing');
    setErrorMsg(null);
    setProgress(0);
    setStageLabel(`Uploading ${otaFile.name} to http://${host}/ota...`);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `http://${host}/ota`, true);
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) {
        const pct = Math.min(100, Math.round((ev.loaded / ev.total) * 100));
        setProgress(pct);
        setStageLabel(`Uploading ${otaFile.name} (${pct}%)...`);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        setProgress(100);
        setPhase('done');
        setStageLabel('OTA update accepted — ESP32-S3 is rebooting!');
      } else {
        setPhase('error');
        setErrorMsg(`OTA failed (HTTP ${xhr.status}): ${xhr.responseText || 'Check binary'}`);
      }
    };

    xhr.onerror = () => {
      setPhase('error');
      setErrorMsg(`Could not reach http://${host}/ota`);
    };

    xhr.send(otaFile);
  };

  const handleUsbFlash = async () => {
    if (!manifest || !webSerialSupported) return;

    setPhase('connecting');
    setErrorMsg(null);
    setProgress(0);
    setChipName(null);
    setLogs([]);
    setStageLabel('Select your ESP32-S3 USB port...');

    let transport: { disconnect: () => Promise<void>; setDTR: (s: boolean) => Promise<void>; setRTS: (s: boolean) => Promise<void> } | null = null;
    try {
      const { ESPLoader, Transport } = await import('esptool-js');
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const serial = (navigator as any).serial;
      const port = await serial.requestPort();

      setStageLabel('Downloading firmware binaries...');
      const fetchedParts: { data: Uint8Array; address: number; name: string }[] = [];
      for (const part of manifest.parts) {
        const res = await fetch(part.path);
        if (!res.ok) throw new Error(`Failed to fetch ${part.path} (HTTP ${res.status})`);
        const buf = new Uint8Array(await res.arrayBuffer());
        const name = part.path.split('/').pop() ?? part.path;
        fetchedParts.push({ data: buf, address: part.offset, name });
      }

      const terminal: IEspLoaderTerminal = {
        clean: () => setLogs([]),
        writeLine: (data: string) => appendLog(data),
        write: (data: string) => appendLog(data),
      };

      const tr = new Transport(port, true);
      transport = tr;
      const loader = new ESPLoader({
        transport: tr,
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
      await tr.setDTR(false);
      await tr.setRTS(true);
      await new Promise((r) => setTimeout(r, 120));
      await tr.setRTS(false);
      await new Promise((r) => setTimeout(r, 150));
      await tr.disconnect();
      transport = null;

      setPhase('done');
      setStageLabel('Firmware flashed and verified!');
    } catch (err) {
      if (transport) {
        try {
          await transport.disconnect();
        } catch {
          // ignore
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
              ESP32-S3 FIRMWARE MANAGER
            </div>
            <h2 className="modal-title">Install / Update Kaze-Katana</h2>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <div className="segmented">
              <button type="button" className={mode === 'usb' ? 'active' : ''} disabled={isBusy} onClick={() => setMode('usb')}>
                USB WEBSERIAL
              </button>
              <button type="button" className={mode === 'ota' ? 'active' : ''} disabled={isBusy} onClick={() => setMode('ota')}>
                WI-FI OTA
              </button>
            </div>
            <button type="button" className="rack-btn" disabled={isBusy} onClick={onClose}>
              ✕
            </button>
          </div>
        </div>

        {mode === 'ota' ? (
          <div className="flasher-info-box">
            <div className="flasher-pkg-name">Wireless OTA Update (POST http://{host}/ota)</div>
            <p className="flasher-tip">
              Select a compiled <code>kaze_katana.bin</code> firmware file to update your ESP32-S3 wirelessly over Wi-Fi without plugging in a USB cable. Saved Wi-Fi credentials are preserved.
            </p>
            <input
              type="file"
              accept=".bin"
              disabled={isBusy}
              onChange={(e) => setOtaFile(e.target.files?.[0] ?? null)}
            />
          </div>
        ) : !webSerialSupported ? (
          <div className="error-strip">
            Your browser does not support Web Serial. Open Kaze-Katana in <strong>Chrome, Edge, or Brave</strong> on desktop (or switch to the <strong>WI-FI OTA</strong> tab).
          </div>
        ) : manifestErr ? (
          <div className="error-strip">{manifestErr}</div>
        ) : (
          <div className="flasher-info-box">
            <div className="flasher-meta-row">
              <div>
                <div className="flasher-pkg-name">{manifest?.name ?? 'Loading firmware manifest...'}</div>
                <div className="flasher-pkg-sub">
                  Target: <strong>{chipName ?? manifest?.chip ?? 'ESP32-S3'}</strong> · v{manifest?.version ?? '—'} · {manifest?.parts.length ?? 0} images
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
              Plug your <strong>ESP32-S3-DevKitC</strong> into this computer using the <strong>UART</strong> USB-C port.
            </p>

            <label className="flasher-checkbox">
              <input
                type="checkbox"
                checked={eraseAll}
                disabled={isBusy}
                onChange={(e) => setEraseAll(e.target.checked)}
              />
              <span>
                Erase all flash before writing <small>(clears saved Wi-Fi credentials)</small>
              </span>
            </label>
          </div>
        )}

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
            <strong>Update complete!</strong> Your ESP32-S3 has rebooted and will reconnect to <code>kaze-katana.local</code> automatically.
          </div>
        )}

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

        <div className="modal-footer">
          <button type="button" className="rack-btn" disabled={isBusy} onClick={onClose}>
            CLOSE
          </button>
          {mode === 'ota' ? (
            <button
              type="button"
              className="rack-btn primary"
              disabled={!otaFile || isBusy}
              onClick={handleOtaUpload}
            >
              {isBusy ? `UPLOADING ${progress}%` : 'UPLOAD OTA'}
            </button>
          ) : (
            <button
              type="button"
              className="rack-btn primary"
              disabled={!webSerialSupported || !manifest || isBusy}
              onClick={handleUsbFlash}
            >
              {isBusy ? (phase === 'connecting' ? 'CONNECTING...' : `FLASHING ${progress}%`) : 'CONNECT & FLASH'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
