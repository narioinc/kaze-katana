import React, { useEffect, useRef, useState } from 'react';
import { ADDR, CHANNELS } from '../katana/params';
import { KatanaHook } from '../katana/useKatana';

interface SetlistSong {
  id: string;
  title: string;
  bpm: number;
  notes: string;
  labels: Record<number, string>;
}

const SETLIST_KEY = 'kaze_katana_setlist_v1';

const DEFAULT_SETLIST: SetlistSong[] = [
  {
    id: 'song-1',
    title: 'Main Gig Bank',
    bpm: 120,
    notes: 'A1 Clean · A2 Crunch · A3 Lead · A4 Ambient',
    labels: { 1: 'CLEAN', 2: 'CRUNCH', 3: 'LEAD', 4: 'AMBIENT' },
  },
];

function loadSetlist(): SetlistSong[] {
  try {
    const raw = localStorage.getItem(SETLIST_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {}
  return DEFAULT_SETLIST;
}

interface GigModeModalProps {
  katana: KatanaHook;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const GigModeModal: React.FC<GigModeModalProps> = ({ katana, onClose, onToast }) => {
  const [songs, setSongs] = useState<SetlistSong[]>(loadSetlist);
  const [songIdx, setSongIdx] = useState(0);
  const [editingSong, setEditingSong] = useState(false);
  const [bpm, setBpm] = useState<number>(() => loadSetlist()[0]?.bpm || 120);
  const [metroOn, setMetroOn] = useState(false);
  const [beat, setBeat] = useState(0);

  const tapTimesRef = useRef<number[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const metroTimerRef = useRef<number | null>(null);

  const song = songs[Math.min(songIdx, songs.length - 1)] ?? DEFAULT_SETLIST[0];
  const activeChannel = katana.get2x7(ADDR.PATCH_SEL, 0);
  const soloOn = katana.getByte(ADDR.AMP_SOLO_SW, 0) !== 0;
  const boostOn = katana.getByte(ADDR.BOOST_SW, 0) !== 0;
  const delayOn = katana.getByte(ADDR.DLY_SW, 0) !== 0;
  const reverbOn = katana.getByte(ADDR.REV_SW, 0) !== 0;
  const master = katana.getByte(ADDR.FOOT_VOL, 100);

  useEffect(() => {
    localStorage.setItem(SETLIST_KEY, JSON.stringify(songs));
  }, [songs]);

  useEffect(() => {
    setBpm(song.bpm || 120);
  }, [song.id, song.bpm]);

  // Web Audio Metronome click generator
  useEffect(() => {
    if (!metroOn) {
      if (metroTimerRef.current) window.clearInterval(metroTimerRef.current);
      metroTimerRef.current = null;
      return;
    }
    const playClick = (accent: boolean) => {
      try {
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioContext();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') ctx.resume();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = accent ? 1200 : 840;
        gain.gain.setValueAtTime(accent ? 0.25 : 0.14, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.045);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.05);
      } catch {}
    };

    let b = 0;
    playClick(true);
    setBeat(1);
    const intervalMs = Math.max(250, Math.round(60000 / Math.max(40, Math.min(240, bpm))));
    metroTimerRef.current = window.setInterval(() => {
      b = (b + 1) % 4;
      setBeat(b + 1);
      playClick(b === 0);
    }, intervalMs);

    return () => {
      if (metroTimerRef.current) window.clearInterval(metroTimerRef.current);
    };
  }, [metroOn, bpm]);

  const handleTapTempo = () => {
    katana.setByte(ADDR.TAP_DELAY1, 1);
    const now = performance.now();
    const taps = tapTimesRef.current.filter((t) => now - t < 2500);
    taps.push(now);
    tapTimesRef.current = taps.slice(-5);
    if (taps.length >= 2) {
      let sum = 0;
      for (let i = 1; i < taps.length; i++) sum += taps[i] - taps[i - 1];
      const avgMs = sum / (taps.length - 1);
      const calcBpm = Math.max(40, Math.min(240, Math.round(60000 / avgMs)));
      setBpm(calcBpm);
    }
  };

  const syncDelayToBpm = () => {
    const ms = Math.max(1, Math.min(2000, Math.round(60000 / Math.max(40, Math.min(240, bpm)))));
    katana.set2x7(ADDR.DLY_TIME, ms);
    onToast(`Delay 1 synced to ${bpm} BPM (${ms} ms)`);
  };

  const updateCurrentSong = (patch: Partial<SetlistSong>) => {
    setSongs((prev) => prev.map((s, i) => (i === songIdx ? { ...s, ...patch } : s)));
  };

  const addSong = () => {
    const next: SetlistSong = {
      id: `song-${Date.now()}`,
      title: `Song ${songs.length + 1}`,
      bpm: 120,
      notes: '',
      labels: {},
    };
    setSongs((prev) => [...prev, next]);
    setSongIdx(songs.length);
    setEditingSong(true);
  };

  const deleteSong = () => {
    if (songs.length <= 1) return;
    setSongs((prev) => prev.filter((_, i) => i !== songIdx));
    setSongIdx((i) => Math.max(0, i - 1));
  };

  return (
    <div className="gig-overlay">
      <div className="gig-top">
        <div className="gig-setlist-nav">
          <button
            type="button"
            className="rack-btn"
            disabled={songIdx === 0}
            onClick={() => setSongIdx((i) => Math.max(0, i - 1))}
          >
            ◀ PREV
          </button>
          <div className="gig-song-info">
            <div className="gig-song-title">
              {songIdx + 1}/{songs.length} · {song.title}
            </div>
            {song.notes && <div className="gig-song-notes">{song.notes}</div>}
          </div>
          <button
            type="button"
            className="rack-btn"
            disabled={songIdx >= songs.length - 1}
            onClick={() => setSongIdx((i) => Math.min(songs.length - 1, i + 1))}
          >
            NEXT ▶
          </button>
        </div>

        <div className="utility-group">
          <button type="button" className="rack-btn" onClick={() => setEditingSong((v) => !v)}>
            {editingSong ? 'DONE EDIT' : 'EDIT SONG'}
          </button>
          <button type="button" className="rack-btn" onClick={addSong}>
            + SONG
          </button>
          <button type="button" className="rack-btn danger" onClick={onClose}>
            EXIT GIG MODE
          </button>
        </div>
      </div>

      {editingSong && (
        <div className="gig-edit-bar">
          <input
            className="host-input"
            style={{ flex: 1 }}
            value={song.title}
            placeholder="Song title"
            onChange={(e) => updateCurrentSong({ title: e.target.value })}
          />
          <input
            className="host-input"
            style={{ width: 90 }}
            type="number"
            min={40}
            max={240}
            value={song.bpm}
            onChange={(e) => updateCurrentSong({ bpm: Math.max(40, Math.min(240, Number(e.target.value) || 120)) })}
          />
          <input
            className="host-input"
            style={{ flex: 2 }}
            value={song.notes}
            placeholder="Stage notes (key, tuning, cues...)"
            onChange={(e) => updateCurrentSong({ notes: e.target.value })}
          />
          {songs.length > 1 && (
            <button type="button" className="rack-btn danger" onClick={deleteSong}>
              DELETE
            </button>
          )}
        </div>
      )}

      {/* Giant Stage Channel Pads */}
      <div className="gig-ch-grid">
        {CHANNELS.map((ch) => (
          <button
            key={ch.id}
            type="button"
            className={`gig-pad ${activeChannel === ch.id ? 'active' : ''}`}
            onClick={() => katana.selectChannel(ch.id)}
          >
            <span className="gig-pad-slot">{ch.label}</span>
            <span className="gig-pad-sub">{song.labels[ch.id] || (ch.id === 0 ? 'LIVE PANEL' : `CH ${ch.label}`)}</span>
          </button>
        ))}
      </div>

      {/* Stage Stomp Toggles + Tap Tempo + Metronome */}
      <div className="gig-bottom-grid">
        <div className="gig-stomps">
          <button
            type="button"
            className={`gig-stomp ${soloOn ? 'on-red' : ''}`}
            onClick={() => katana.setByte(ADDR.AMP_SOLO_SW, soloOn ? 0 : 1)}
          >
            SOLO BOOST
            <span>{soloOn ? 'ON' : 'OFF'}</span>
          </button>
          <button
            type="button"
            className={`gig-stomp ${boostOn ? 'on-amber' : ''}`}
            onClick={() => katana.setByte(ADDR.BOOST_SW, boostOn ? 0 : 1)}
          >
            BOOSTER
            <span>{boostOn ? 'ON' : 'OFF'}</span>
          </button>
          <button
            type="button"
            className={`gig-stomp ${delayOn ? 'on-blue' : ''}`}
            onClick={() => katana.setByte(ADDR.DLY_SW, delayOn ? 0 : 1)}
          >
            DELAY 1
            <span>{delayOn ? 'ON' : 'OFF'}</span>
          </button>
          <button
            type="button"
            className={`gig-stomp ${reverbOn ? 'on-green' : ''}`}
            onClick={() => katana.setByte(ADDR.REV_SW, reverbOn ? 0 : 1)}
          >
            REVERB
            <span>{reverbOn ? 'ON' : 'OFF'}</span>
          </button>
        </div>

        <div className="gig-tempo-box">
          <button type="button" className="gig-tap-pad" onClick={handleTapTempo}>
            TAP TEMPO
            <span className="gig-bpm-readout">{bpm} BPM</span>
          </button>
          <div className="gig-metro-controls">
            <button
              type="button"
              className={`rack-btn ${metroOn ? 'primary' : ''}`}
              onClick={() => setMetroOn((v) => !v)}
            >
              {metroOn ? `STOP CLICK (${beat}/4)` : 'START METRONOME'}
            </button>
            <button type="button" className="rack-btn" onClick={syncDelayToBpm}>
              SYNC DELAY 1
            </button>
            <label className="gig-master-slider">
              <span>MASTER {master}</span>
              <input
                type="range"
                min={0}
                max={100}
                value={master}
                onChange={(e) => katana.setByte(ADDR.FOOT_VOL, Number(e.target.value))}
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
