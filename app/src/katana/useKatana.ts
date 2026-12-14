import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BleTarget,
  decode2x7,
  decodeFrame,
  encode2x7,
  encodeBleCtrl,
  encodeBleTarget,
  encodePing,
  encodeQueryParam,
  encodeSetParam,
  KatanaStatus,
  LogEntry,
  LogSource,
} from './protocol';
import { ADDR, SYNC_BLOCKS } from './params';

export type ConnectionState = 'disconnected' | 'connecting' | 'connected';

export interface KatanaHook {
  host: string;
  setHost: (h: string) => void;
  connState: ConnectionState;
  status: KatanaStatus;
  lastError: string | null;
  connect: (targetHost?: string) => void;
  disconnect: () => void;
  syncAll: () => void;
  getByte: (addr: number, fallback?: number) => number;
  get2x7: (addr: number, fallback?: number) => number;
  getPatchName: () => string;
  setByte: (addr: number, val: number) => void;
  set2x7: (addr: number, val: number) => void;
  setPatchName: (name: string) => void;
  selectChannel: (chId: number) => void;
  queryBlock: (addr: number, size: number) => void;
  disconnectBle: () => void;
  reconnectBle: () => void;
  setBleTarget: (target: BleTarget) => void;
  logs: LogEntry[];
  clearLogs: () => void;
}

const STORAGE_HOST_KEY = 'katana_bridge_host';

function defaultBridgeHost(): string {
  const saved = localStorage.getItem(STORAGE_HOST_KEY);
  if (saved) return saved;
  if (typeof window !== 'undefined' && window.location.hostname && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    return window.location.host;
  }
  return 'kaze-katana.local';
}

export function useKatana(): KatanaHook {
  const [host, setHostState] = useState<string>(defaultBridgeHost);
  const [connState, setConnState] = useState<ConnectionState>('disconnected');
  const [status, setStatus] = useState<KatanaStatus>({
    usbConnected: false,
    model: 0,
    editorMode: false,
    bleState: 0,
    bleTarget: 0,
    bleConnected: false,
    bleName: '',
  });
  const [lastError, setLastError] = useState<string | null>(null);
  const [mem, setMem] = useState<Record<number, number>>({});
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const nextLogId = useRef(1);

  const appendLog = useCallback((source: LogSource, message: string) => {
    const now = new Date();
    const pad = (n: number, w = 2) => String(n).padStart(w, '0');
    const time = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}.${pad(now.getMilliseconds(), 3)}`;
    const entry: LogEntry = { id: nextLogId.current++, time, source, message };
    setLogs((prev) => (prev.length >= 250 ? [...prev.slice(-249), entry] : [...prev, entry]));
  }, []);

  const clearLogs = useCallback(() => setLogs([]), []);

  const wsRef = useRef<WebSocket | null>(null);
  const syncTimersRef = useRef<number[]>([]);
  const throttleTimers = useRef<Map<number, number>>(new Map());
  const pendingValues = useRef<Map<number, Uint8Array>>(new Map());

  const setHost = useCallback((h: string) => {
    setHostState(h);
    localStorage.setItem(STORAGE_HOST_KEY, h);
  }, []);

  const clearSyncTimers = useCallback(() => {
    syncTimersRef.current.forEach((id) => window.clearTimeout(id));
    syncTimersRef.current = [];
  }, []);

  const sendRaw = useCallback((frame: Uint8Array, socket?: WebSocket | null) => {
    const ws = socket ?? wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(frame);
    }
  }, []);

  const queryBlock = useCallback(
    (addr: number, size: number) => {
      sendRaw(encodeQueryParam(addr, size));
    },
    [sendRaw]
  );

  const disconnectBle = useCallback(() => {
    sendRaw(encodeBleCtrl(false));
  }, [sendRaw]);

  const reconnectBle = useCallback(() => {
    sendRaw(encodeBleCtrl(true));
  }, [sendRaw]);

  const setBleTarget = useCallback(
    (target: BleTarget) => {
      setStatus((prev) => ({ ...prev, bleTarget: target }));
      sendRaw(encodeBleTarget(target));
    },
    [sendRaw]
  );

  const syncAll = useCallback(
    (socket?: WebSocket | null) => {
      clearSyncTimers();
      SYNC_BLOCKS.forEach(([addr, size], idx) => {
        const id = window.setTimeout(() => {
          sendRaw(encodeQueryParam(addr, size), socket);
        }, idx * 35);
        syncTimersRef.current.push(id);
      });
    },
    [clearSyncTimers, sendRaw]
  );

  const disconnect = useCallback(() => {
    clearSyncTimers();
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setConnState('disconnected');
  }, [clearSyncTimers]);

  const connect = useCallback(
    (targetHost?: string) => {
      const h = (targetHost ?? host).trim();
      if (!h) return;
      clearSyncTimers();
      if (wsRef.current) {
        wsRef.current.close();
      }
      setLastError(null);
      setConnState('connecting');

      const ws = new WebSocket(`ws://${h}/ws`);
      ws.binaryType = 'arraybuffer';
      wsRef.current = ws;

      ws.onopen = () => {
        if (wsRef.current !== ws) return;
        setConnState('connected');
        appendLog('SYS', `Connected to ws://${h}/ws`);
        // Request current STATUS (USB + BLE pedal name) and auto-sync full live patch
        sendRaw(encodePing(1), ws);
        syncAll(ws);
      };

      ws.onmessage = (ev) => {
        if (wsRef.current !== ws) return;
        if (!(ev.data instanceof ArrayBuffer)) return;
        const decoded = decodeFrame(ev.data);
        if (!decoded) return;

        if (decoded.kind === 'status') {
          setStatus((prev) => {
            if (!prev.usbConnected && decoded.status.usbConnected) {
              window.setTimeout(() => syncAll(ws), 200);
            }
            return decoded.status;
          });
        } else if (decoded.kind === 'param') {
          setStatus((prev) => (prev.usbConnected ? prev : { ...prev, usbConnected: true }));
          setMem((prev) => {
            const next = { ...prev };
            for (let i = 0; i < decoded.data.length; i++) {
              next[(decoded.addr + i) >>> 0] = decoded.data[i];
            }
            return next;
          });
        } else if (decoded.kind === 'log') {
          appendLog(decoded.source, decoded.message);
        } else if (decoded.kind === 'error') {
          const msgs: Record<number, string> = {
            1: 'Invalid command frame',
            2: 'Katana USB not connected',
            3: 'Bridge TX queue full',
          };
          setLastError(msgs[decoded.code] || `Bridge error 0x${decoded.code.toString(16)}`);
        }
      };

      ws.onerror = () => {
        if (wsRef.current !== ws) return;
        setLastError(`Could not reach ws://${h}/ws`);
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          clearSyncTimers();
          wsRef.current = null;
          setConnState('disconnected');
        }
      };
    },
    [clearSyncTimers, host, syncAll]
  );

  // Auto-connect on mount
  useEffect(() => {
    connect();
    return () => {
      clearSyncTimers();
      wsRef.current?.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sendParamThrottled = useCallback(
    (addr: number, bytes: Uint8Array) => {
      // Optimistically update local memory map for instant tactile knob feedback
      setMem((prev) => {
        const next = { ...prev };
        for (let i = 0; i < bytes.length; i++) {
          next[(addr + i) >>> 0] = bytes[i];
        }
        return next;
      });

      pendingValues.current.set(addr, bytes);
      if (throttleTimers.current.has(addr)) {
        return;
      }
      sendRaw(encodeSetParam(addr, bytes));
      pendingValues.current.delete(addr);

      const timerId = window.setTimeout(() => {
        throttleTimers.current.delete(addr);
        const latest = pendingValues.current.get(addr);
        if (latest) {
          pendingValues.current.delete(addr);
          sendRaw(encodeSetParam(addr, latest));
        }
      }, 30);
      throttleTimers.current.set(addr, timerId);
    },
    [sendRaw]
  );

  const setByte = useCallback(
    (addr: number, val: number) => {
      sendParamThrottled(addr, new Uint8Array([val & 0x7f]));
    },
    [sendParamThrottled]
  );

  const set2x7 = useCallback(
    (addr: number, val: number) => {
      const [b0, b1] = encode2x7(val);
      sendParamThrottled(addr, new Uint8Array([b0, b1]));
    },
    [sendParamThrottled]
  );

  const setPatchName = useCallback(
    (name: string) => {
      const padded = name.slice(0, 16).padEnd(16, ' ');
      const bytes = new Uint8Array(16);
      for (let i = 0; i < 16; i++) {
        const code = padded.charCodeAt(i);
        bytes[i] = code >= 32 && code <= 126 ? code : 32;
      }
      sendParamThrottled(ADDR.PATCH_NAME, bytes);
    },
    [sendParamThrottled]
  );

  const selectChannel = useCallback(
    (chId: number) => {
      const [b0, b1] = encode2x7(chId);
      sendParamThrottled(ADDR.PATCH_SEL, new Uint8Array([b0, b1]));
      window.setTimeout(() => syncAll(), 220);
    },
    [sendParamThrottled, syncAll]
  );

  const getByte = useCallback(
    (addr: number, fallback = 0): number => {
      return mem[addr] ?? fallback;
    },
    [mem]
  );

  const get2x7 = useCallback(
    (addr: number, fallback = 0): number => {
      const b0 = mem[addr];
      const b1 = mem[(addr + 1) >>> 0];
      if (b0 === undefined || b1 === undefined) return fallback;
      return decode2x7(b0, b1);
    },
    [mem]
  );

  const getPatchName = useCallback((): string => {
    let s = '';
    for (let i = 0; i < 16; i++) {
      const c = mem[(ADDR.PATCH_NAME + i) >>> 0];
      if (c === undefined) return 'KATANA MkII';
      s += c >= 32 && c <= 126 ? String.fromCharCode(c) : ' ';
    }
    return s.trimEnd() || 'UNNAMED PATCH';
  }, [mem]);

  return {
    host,
    setHost,
    connState,
    status,
    lastError,
    connect,
    disconnect,
    syncAll,
    getByte,
    get2x7,
    getPatchName,
    setByte,
    set2x7,
    setPatchName,
    selectChannel,
    queryBlock,
    disconnectBle,
    reconnectBle,
    setBleTarget,
    logs,
    clearLogs,
  };
}
