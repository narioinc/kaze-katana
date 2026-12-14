import React, { useMemo, useRef, useState } from 'react';
import { ADDR } from '../katana/params';
import { KatanaHook } from '../katana/useKatana';

export interface SavedPatch {
  id: string;
  name: string;
  notes: string;
  updatedAt: string;
  bytes: Record<number, number>;
}

const LIB_KEY = 'kaze_katana_patch_library_v1';

function loadLibrary(): SavedPatch[] {
  try {
    const raw = localStorage.getItem(LIB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

function saveLibrary(list: SavedPatch[]) {
  try {
    localStorage.setItem(LIB_KEY, JSON.stringify(list));
  } catch {}
}

interface PatchLibraryModalProps {
  katana: KatanaHook;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const PatchLibraryModal: React.FC<PatchLibraryModalProps> = ({ katana, onClose, onToast }) => {
  const [patches, setPatches] = useState<SavedPatch[]>(loadLibrary);
  const [query, setQuery] = useState('');
  const [saveName, setSaveName] = useState(() => katana.getPatchName().trim() || 'My Tone');
  const [saveNotes, setSaveNotes] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return patches;
    return patches.filter(
      (p) => p.name.toLowerCase().includes(q) || p.notes.toLowerCase().includes(q)
    );
  }, [patches, query]);

  const persist = (next: SavedPatch[]) => {
    setPatches(next);
    saveLibrary(next);
  };

  const handleSaveCurrent = () => {
    const snap: Record<number, number> = {};
    for (const [k, v] of Object.entries(katana.mem)) {
      const a = Number(k);
      if (a >= 0x60000000 && a < 0x60001000) snap[a] = v;
    }
    const cleanName = saveName.trim() || 'Untitled Tone';
    const item: SavedPatch = {
      id: `p-${Date.now()}`,
      name: cleanName,
      notes: saveNotes.trim(),
      updatedAt: new Date().toLocaleDateString(),
      bytes: snap,
    };
    persist([item, ...patches]);
    setSaveNotes('');
    onToast(`Saved "${cleanName}" to Local Library (${Object.keys(snap).length} bytes)`);
  };

  const handleLoad = (p: SavedPatch) => {
    katana.applyPatchBytes(p.bytes);
    katana.setPatchName(p.name);
    onToast(`Loaded "${p.name}" onto Katana MkII`);
  };

  const handleDelete = (id: string) => {
    persist(patches.filter((p) => p.id !== id));
  };

  const handleExportLiveset = () => {
    const liveset = {
      format: 'kaze-katana-liveset-v1',
      name: 'Kaze-Katana LiveSet',
      exportedAt: new Date().toISOString(),
      patchList: patches.map((p) => ({
        name: p.name,
        notes: p.notes,
        bytes: p.bytes,
      })),
    };
    const blob = new Blob([JSON.stringify(liveset, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kaze_katana_liveset.tsl';
    a.click();
    URL.revokeObjectURL(url);
    onToast(`Exported ${patches.length} patches as multi-patch .tsl LiveSet`);
  };

  const handleImportLiveset = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const list = Array.isArray(parsed.patchList) ? parsed.patchList : [];
        if (list.length === 0) throw new Error('No patchList found');
        const imported: SavedPatch[] = [];
        list.forEach((entry: Record<string, unknown>, idx: number) => {
          // Support both Kaze-Katana LiveSet format and Boss Tone Studio .tsl patchList
          if (entry.bytes && typeof entry.bytes === 'object') {
            imported.push({
              id: `imp-${Date.now()}-${idx}`,
              name: String(entry.name || `Imported ${idx + 1}`),
              notes: String(entry.notes || 'Imported LiveSet'),
              updatedAt: new Date().toLocaleDateString(),
              bytes: entry.bytes as Record<number, number>,
            });
          } else if (entry.params && typeof entry.params === 'object') {
            const p = entry.params as Record<string, unknown>;
            const name = String(p.patch_name || (entry.note as string) || `TSL Patch ${idx + 1}`).trim();
            const bytes: Record<number, number> = {};
            const setNum = (addr: number, val: unknown) => {
              const n = Number(val);
              if (Number.isFinite(n)) bytes[addr] = Math.max(0, Math.min(127, Math.round(n)));
            };
            setNum(ADDR.AMP_TYPE, p.preamp_a_type);
            setNum(ADDR.AMP_GAIN, p.preamp_a_gain);
            setNum(ADDR.AMP_LEVEL, p.preamp_a_level);
            setNum(ADDR.AMP_BASS, p.preamp_a_bass);
            setNum(ADDR.AMP_MIDDLE, p.preamp_a_middle);
            setNum(ADDR.AMP_TREBLE, p.preamp_a_treble);
            setNum(ADDR.AMP_PRESENCE, p.preamp_a_presence);
            setNum(ADDR.BOOST_SW, p.od_ds_on_off);
            setNum(ADDR.BOOST_TYPE, p.od_ds_type);
            setNum(ADDR.BOOST_DRIVE, p.od_ds_drive);
            setNum(ADDR.DLY_SW, p.delay_on_off);
            setNum(ADDR.REV_SW, p.reverb_on_off);
            imported.push({
              id: `tsl-${Date.now()}-${idx}`,
              name,
              notes: `Imported from ${file.name}`,
              updatedAt: new Date().toLocaleDateString(),
              bytes,
            });
          }
        });
        if (imported.length === 0) throw new Error('No compatible patches in file');
        persist([...imported, ...patches]);
        onToast(`Imported ${imported.length} patches into Local Library`);
      } catch (err) {
        onToast(`LiveSet import failed: ${err instanceof Error ? err.message : 'invalid file'}`);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="chain-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3 className="modal-title">LOCAL PATCH LIBRARY &amp; .TSL LIVESETS</h3>
            <div className="chain-preview-hint">
              Store unlimited Katana MkII tones in your browser/PWA and audition or export them anytime.
            </div>
          </div>
          <button type="button" className="rack-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        {/* Save current live amp patch */}
        <div className="lib-save-row">
          <input
            className="host-input"
            style={{ flex: 1 }}
            value={saveName}
            maxLength={24}
            onChange={(e) => setSaveName(e.target.value)}
            placeholder="Patch name"
          />
          <input
            className="host-input"
            style={{ flex: 1.5 }}
            value={saveNotes}
            onChange={(e) => setSaveNotes(e.target.value)}
            placeholder="Tags / notes (e.g. Strat neck, gig solo)"
          />
          <button type="button" className="rack-btn primary" onClick={handleSaveCurrent}>
            + SAVE CURRENT
          </button>
        </div>

        {/* Search & LiveSet import/export */}
        <div className="lib-toolbar">
          <input
            className="host-input"
            style={{ flex: 1 }}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${patches.length} saved patches…`}
          />
          <button type="button" className="rack-btn" onClick={() => fileRef.current?.click()}>
            IMPORT LIVESET .TSL
          </button>
          <button
            type="button"
            className="rack-btn"
            disabled={patches.length === 0}
            onClick={handleExportLiveset}
          >
            EXPORT LIVESET .TSL
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".tsl,.json"
            style={{ display: 'none' }}
            onChange={handleImportLiveset}
          />
        </div>

        {/* Saved patches list */}
        <div className="midi-map-list">
          {filtered.length === 0 ? (
            <div className="logs-empty">
              No patches saved yet. Dial in a tone and click <strong>+ SAVE CURRENT</strong> or import a multi-patch <code>.tsl</code> LiveSet.
            </div>
          ) : (
            filtered.map((p) => (
              <div key={p.id} className="lib-patch-row">
                <div className="lib-patch-meta">
                  <div className="lib-patch-name">{p.name}</div>
                  <div className="lib-patch-sub">
                    {p.notes || 'Saved patch'} · {p.updatedAt}
                  </div>
                </div>
                <div className="utility-group">
                  <button type="button" className="rack-btn primary" onClick={() => handleLoad(p)}>
                    LOAD
                  </button>
                  <button type="button" className="rack-btn danger" onClick={() => handleDelete(p.id)}>
                    ✕
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
