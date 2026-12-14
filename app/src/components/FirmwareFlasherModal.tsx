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

interface GitHubRelease {
  tag_name: string;
  name: string;
  published_at: string;
  body: string;
  html_url: string;
}

type FlashPhase = 'idle' | 'connecting' | 'flashing' | 'done' | 'error';
type FlashMode = 'ota' | 'usb';

const GH_REPO = 'narioinc/kaze-katana';

interface FirmwareFlasherModalProps {
  host: string;
  onClose: () => void;
}

export const FirmwareFlasherModal: React.FC<FirmwareFlasherModalProps> = ({ host, onClose }) => {
  const isEmbedded = typeof __EMBEDDED_UI__ !== 'undefined' && __EMBEDDED_UI__;
  const installedVersion = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.3.0';
  const [mode, setMode] = useState<FlashMode>(isEmbedded ? 'ota' : 'usb');

  // USB WebSerial state (Desktop app)
  const [manifest, setManifest] = useState<FirmwareManifest | null>(null);
  const [manifestErr, setManifestErr] = useState<string | null>(null);
  const [eraseAll, setEraseAll] = useState(false);
  const [chipName, setChipName] = useState<string | null>(null);

  // GitHub Release OTA state (Embedded UI + optional on Desktop)
  const [ghRelease, setGhRelease] = useState<GitHubRelease | null>(null);
  const [ghLoading, setGhLoading] = useState(false);
  const [ghErr, setGhErr] = useState<string | null>(null);
  const [otaFile, setOtaFile] = useState<File | null>(null);

  // Shared progress/status state
  const [phase, setPhase] = useState<FlashPhase>('idle');
  const [progress, setProgress] = useState(0);
  const [stageLabel, setStageLabel] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [logs, setLogs] = useState<string[]>([]);

  const logEndRef = useRef<HTMLDivElement | null>(null);
  const webSerialSupported = typeof navigator !== 'undefined' && 'serial' in navigator;

  // Load local USB manifest only in Desktop mode
  useEffect(() => {
    if (isEmbedded) return;
    fetch('/firmware/manifest.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<FirmwareManifest>;
      })
      .then(setManifest)
      .catch((err) => setManifestErr(`Could not load /firmware/manifest.json (${err.message})`));
  }, [isEmbedded]);

  const checkGitHubLatest = () => {
    setGhLoading(true);
    setGhErr(null);
    fetch(`https://api.github.com/repos/${GH_REPO}/releases/latest`)
      .then((res) => {
        if (!res.ok) throw new Error(`GitHub API HTTP ${res.status}`);
        return res.json() as Promise<GitHubRelease>;
      })
      .then((rel) => {
        setGhRelease(rel);
        setGhLoading(false);
      })
      .catch((err) => {
        setGhErr(`Could not check GitHub releases (${err.message})`);
        setGhLoading(false);
      });
  };

  // Auto-check GitHub releases when OTA tab is active
  useEffect(() => {
    if (mode === 'ota' && !ghRelease && !ghLoading) {
      checkGitHubLatest();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const appendLog = (line: string) => {
    const clean = line.replace(/\r/g, '');
    if (!clean) return;
    setLogs((prev) => [...prev.slice(-140), clean]);
  };

  const uploadOtaBlob = (blob: Blob | ArrayBuffer, label: string) => {
    setPhase('flashing');
    setErrorMsg(null);
    setProgress(0);
    setStageLabel(`Flashing ${label} to http://${host}/ota...`);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `http://${host}/ota`, true);
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) {
        const pct = Math.min(100, Math.round((ev.loaded / ev.total) * 100));
        setProgress(pct);
        setStageLabel(`Flashing ${label} (${pct}%)...`);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        setProgress(100);
        setPhase('done');
        setStageLabel('OTA complete — ESP32-S3 is resetting...');
      } else {
        setPhase('error');
        setErrorMsg(`OTA failed (HTTP ${xhr.status}): ${xhr.responseText || 'Check binary'}`);
      }
    };

    xhr.onerror = () => {
      setPhase('error');
      setErrorMsg(`Could not reach http://${host}/ota`);
    };

    xhr.send(blob);
  };

  const handleGitHubOta = async () => {
    if (!ghRelease) return;
    const tag = ghRelease.tag_name;
    setPhase('connecting');
    setErrorMsg(null);
    setProgress(0);
    setStageLabel(`Downloading ${tag} firmware from GitHub...`);

    try {
      // raw.githubusercontent.com supports CORS natively for browser-to-ESP32 OTA
      const rawUrl = `https://raw.githubusercontent.com/${GH_REPO}/${encodeURIComponent(tag)}/app/public/firmware/kaze_katana.bin`;
      const res = await fetch(rawUrl);
      if (!res.ok) {
        throw new Error(`Could not download ${tag} binary (HTTP ${res.status})`);
      }
      const buf = await res.arrayBuffer();
      uploadOtaBlob(buf, `kaze_katana.bin (${tag})`);
    } catch (err) {
      setPhase('error');
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleUsbFlash = async () => {
    if (!manifest || !webSerialSupported) return;

    setPhase('connecting');
    setErrorMsg(null);
    setProgress(0);
    setChipName(null);
    setLogs([]);
    setStageLabel('Select your ESP32-S3 USB port...');

    let transport: {
      disconnect: () => Promise<void>;
      setDTR: (s: boolean) => Promise<void>;
      setRTS: (s: boolean) => Promise<void>;
    } | null = null;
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
  const normVer = (v: string) => v.trim().replace(/^v/i, '');
  const isUpToDate = Boolean(ghRelease && normVer(ghRelease.tag_name) === normVer(installedVersion));

  return (
    <div className="modal-backdrop" onClick={isBusy ? undefined : onClose}>
      <div className="chain-modal flasher-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <div className="section-caption" style={{ marginBottom: 4 }}>
              {isEmbedded ? 'WI-FI OTA UPDATER' : 'ESP32-S3 FIRMWARE MANAGER'}
            </div>
            <h2 className="modal-title">
              {isEmbedded ? 'Update Kaze-Katana over Wi-Fi' : 'Install / Update Kaze-Katana'}
            </h2>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {!isEmbedded && (
              <div className="segmented">
                <button
                  type="button"
                  className={mode === 'usb' ? 'active' : ''}
                  disabled={isBusy}
                  onClick={() => setMode('usb')}
                >
                  USB WEBSERIAL
                </button>
                <button
                  type="button"
                  className={mode === 'ota' ? 'active' : ''}
                  disabled={isBusy}
                  onClick={() => setMode('ota')}
                >
                  WI-FI OTA
                </button>
              </div>
            )}
            <button type="button" className="rack-btn" disabled={isBusy} onClick={onClose}>
              ✕
            </button>
          </div>
        </div>

        {mode === 'ota' ? (
          <div className="flasher-info-box">
            <div className="flasher-meta-row">
              <div>
                <div className="flasher-pkg-name">
                  {ghLoading
                    ? 'Checking GitHub for latest release...'
                    : ghRelease
                      ? `Latest GitHub Release: ${ghRelease.tag_name}`
                      : 'GitHub Release Check'}
                </div>
                {ghRelease && (
                  <div className="flasher-pkg-sub">
                    Installed: <strong>v{normVer(installedVersion)}</strong> · Latest:{' '}
                    <strong>{ghRelease.tag_name}</strong> ({new Date(ghRelease.published_at).toLocaleDateString()})
                  </div>
                )}
              </div>
              <button
                type="button"
                className="rack-btn"
                disabled={ghLoading || isBusy}
                onClick={checkGitHubLatest}
              >
                REFRESH
              </button>
            </div>

            {isUpToDate && phase === 'idle' && (
              <div className="flash-success-box">
                <strong>Already up to date</strong> — your Kaze-Katana firmware (<code>v{normVer(installedVersion)}</code>) matches the latest GitHub release.
              </div>
            )}

            {ghErr && <div className="error-strip">{ghErr}</div>}

            {ghRelease?.body && (
              <pre className="release-notes-box">{ghRelease.body.slice(0, 600)}</pre>
            )}

            <div className="ota-manual-row">
              <span className="flasher-pkg-sub">Or upload a local <code>kaze_katana.bin</code>:</span>
              <input
                type="file"
                accept=".bin"
                disabled={isBusy}
                onChange={(e) => setOtaFile(e.target.files?.[0] ?? null)}
              />
            </div>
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
            <>
              {otaFile && (
                <button
                  type="button"
                  className="rack-btn"
                  disabled={isBusy}
                  onClick={() => uploadOtaBlob(otaFile, otaFile.name)}
                >
                  UPLOAD FILE
                </button>
              )}
              <button
                type="button"
                className={`rack-btn ${isUpToDate ? '' : 'primary'}`}
                disabled={!ghRelease || isBusy}
                onClick={handleGitHubOta}
              >
                {isBusy
                  ? phase === 'connecting'
                    ? 'DOWNLOADING...'
                    : `FLASHING ${progress}%`
                  : ghRelease
                    ? isUpToDate
                      ? `REFLASH ${ghRelease.tag_name}`
                      : `DOWNLOAD & FLASH ${ghRelease.tag_name}`
                    : 'CHECK GITHUB'}
              </button>
            </>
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
