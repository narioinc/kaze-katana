import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LogEntry, LogSource } from '../katana/protocol';

interface MidiLogsDeckProps {
  logs: LogEntry[];
  onClear: () => void;
  onClose: () => void;
}

type Filter = 'ALL' | LogSource;

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'ALL', label: 'ALL' },
  { id: 'BLE_RX', label: 'BLE MIDI' },
  { id: 'USB_TX', label: 'USB TX' },
  { id: 'USB_RX', label: 'USB RX' },
  { id: 'FS', label: 'FOOTSWITCH' },
  { id: 'SYS', label: 'SYSTEM' },
];

const BADGE_LABEL: Record<LogSource, string> = {
  BLE_RX: 'BLE RX',
  USB_TX: 'USB TX',
  USB_RX: 'USB RX',
  FS: 'FS',
  SYS: 'SYS',
};

export const MidiLogsDeck: React.FC<MidiLogsDeckProps> = ({ logs, onClear, onClose }) => {
  const [filter, setFilter] = useState<Filter>('ALL');
  const [paused, setPaused] = useState(false);
  const [copied, setCopied] = useState(false);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  const visible = useMemo(
    () => (filter === 'ALL' ? logs : logs.filter((l) => l.source === filter)),
    [logs, filter]
  );

  const handleCopy = () => {
    const text = visible.map((e) => `${e.time} [${BADGE_LABEL[e.source]}] ${e.message}`).join('\n');
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    });
  };

  useEffect(() => {
    if (!paused && bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [visible.length, paused]);

  return (
    <section className="logs-deck" aria-label="Live MIDI and BLE Logs">
      <div className="logs-header">
        <div className="logs-title-group">
          <span className="section-label">LIVE MIDI &amp; BLE-MIDI MONITOR</span>
          <span className="logs-count">{visible.length} entries</span>
        </div>

        <div className="logs-filters" role="tablist" aria-label="Log source filter">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`log-filter-btn ${filter === f.id ? 'active' : ''}`}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="logs-actions">
          <button
            type="button"
            className={`rack-btn ${paused ? 'primary' : ''}`}
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? 'RESUME' : 'PAUSE'}
          </button>
          <button type="button" className="rack-btn" onClick={handleCopy} disabled={visible.length === 0}>
            {copied ? 'COPIED' : 'COPY'}
          </button>
          <button type="button" className="rack-btn" onClick={onClear}>
            CLEAR
          </button>
          <button type="button" className="rack-btn" onClick={onClose} title="Hide logs panel">
            ✕
          </button>
        </div>
      </div>

      <div className="logs-body" ref={bodyRef}>
        {visible.length === 0 ? (
          <div className="logs-empty">
            No {filter === 'ALL' ? '' : `${filter.replace('_', ' ')} `}messages yet. Turn a knob,
            sync the amp, or press a button on your M-VAVE Chocolate / Sonicake Pocket Control to
            watch live traffic.
          </div>
        ) : (
          visible.map((entry) => (
            <div key={entry.id} className="log-row">
              <span className="log-time">{entry.time}</span>
              <span className={`log-badge log-${entry.source.toLowerCase()}`}>
                {BADGE_LABEL[entry.source]}
              </span>
              <span className="log-msg">{entry.message}</span>
            </div>
          ))
        )}
      </div>
    </section>
  );
};
