// Compact Binary WebSocket Protocol for ESP32-S3 Katana Bridge
// Zero DOM dependencies — directly reusable in React Native.

export const WS_OP = {
  SET_PARAM: 0x01,
  QUERY_PARAM: 0x02,
  PARAM_DATA: 0x03,
  RAW_SYSEX: 0x04,
  STATUS: 0x05,
  ERROR: 0x06,
  PING: 0x07,
  BLE_CTRL: 0x08,
  LOG: 0x09,
  BLE_MAP: 0x0a,
  BLE_EVENT: 0x0b,
} as const;

export interface BleMidiRule {
  msgType: 1 | 2; // 1=PC, 2=CC
  number: number; // 0..127
  action: number; // 1..22
}

export interface BleMidiEvent {
  status: number;
  msgType: 1 | 2;
  channel: number;
  d1: number;
  d2: number;
  seq: number;
}

export const BLE_ACTIONS: { id: number; label: string }[] = [
  { id: 1, label: 'Channel: PANEL' },
  { id: 2, label: 'Channel: A1' },
  { id: 3, label: 'Channel: A2' },
  { id: 4, label: 'Channel: A3' },
  { id: 5, label: 'Channel: A4' },
  { id: 6, label: 'Channel: B1' },
  { id: 7, label: 'Channel: B2' },
  { id: 8, label: 'Channel: B3' },
  { id: 9, label: 'Channel: B4' },
  { id: 10, label: 'Channel: NEXT (+1)' },
  { id: 11, label: 'Channel: PREV (-1)' },
  { id: 12, label: 'Amp: SOLO BOOST Toggle' },
  { id: 13, label: 'FX: BOOSTER ON/OFF' },
  { id: 14, label: 'FX: MOD ON/OFF' },
  { id: 15, label: 'FX: FX ON/OFF' },
  { id: 16, label: 'FX: DELAY 1 ON/OFF' },
  { id: 17, label: 'FX: REVERB ON/OFF' },
  { id: 18, label: 'FX: EQ ON/OFF' },
  { id: 19, label: 'Delay 1: TAP TEMPO' },
  { id: 20, label: 'Expr: MASTER Volume' },
  { id: 21, label: 'Expr: WAH / Pedal FX' },
  { id: 22, label: 'Expr: Amp GAIN' },
];

export type LogSource = 'SYS' | 'USB_TX' | 'USB_RX' | 'BLE_RX' | 'FS';

const LOG_SOURCES: LogSource[] = ['SYS', 'USB_TX', 'USB_RX', 'BLE_RX', 'FS'];

export interface LogEntry {
  id: number;
  time: string;
  source: LogSource;
  message: string;
}

export const KATANA_MODEL = {
  UNKNOWN: 0x00,
  MKI: 0x01,
  MKII: 0x02,
} as const;

export type BleTarget = 0 | 1 | 2; // 0=Any, 1=Sonicake Pocket Control, 2=M-VAVE Chocolate / Plus

export interface KatanaStatus {
  usbConnected: boolean;
  model: number;
  editorMode: boolean;
  bleState: 0 | 1 | 2;
  bleTarget: BleTarget;
  bleConnected: boolean;
  bleName: string;
}

export type DecodedFrame =
  | { kind: 'status'; status: KatanaStatus }
  | { kind: 'param'; addr: number; data: Uint8Array }
  | { kind: 'raw'; sysex: Uint8Array }
  | { kind: 'error'; code: number }
  | { kind: 'pong'; payload: Uint8Array }
  | { kind: 'log'; source: LogSource; message: string }
  | { kind: 'ble_map'; rules: BleMidiRule[] }
  | { kind: 'ble_event'; status: number; d1: number; d2: number };

export function encodeSetParam(addr: number, data: Uint8Array | number[]): Uint8Array {
  const bytes = data instanceof Uint8Array ? data : Uint8Array.from(data);
  const frame = new Uint8Array(5 + bytes.length);
  frame[0] = WS_OP.SET_PARAM;
  frame[1] = (addr >>> 24) & 0xff;
  frame[2] = (addr >>> 16) & 0xff;
  frame[3] = (addr >>> 8) & 0xff;
  frame[4] = addr & 0xff;
  frame.set(bytes, 5);
  return frame;
}

export function encodeQueryParam(addr: number, size: number): Uint8Array {
  const frame = new Uint8Array(9);
  frame[0] = WS_OP.QUERY_PARAM;
  frame[1] = (addr >>> 24) & 0xff;
  frame[2] = (addr >>> 16) & 0xff;
  frame[3] = (addr >>> 8) & 0xff;
  frame[4] = addr & 0xff;
  frame[5] = (size >>> 24) & 0xff;
  frame[6] = (size >>> 16) & 0xff;
  frame[7] = (size >>> 8) & 0xff;
  frame[8] = size & 0xff;
  return frame;
}

export function encodePing(seq = 0): Uint8Array {
  return new Uint8Array([WS_OP.PING, (seq >>> 8) & 0xff, seq & 0xff]);
}

export function encodeBleCtrl(connect: boolean): Uint8Array {
  return new Uint8Array([WS_OP.BLE_CTRL, connect ? 1 : 0]);
}

export function encodeBleTarget(target: BleTarget): Uint8Array {
  return new Uint8Array([WS_OP.BLE_CTRL, 2, target]);
}

export function encodeBleMapGet(): Uint8Array {
  return new Uint8Array([WS_OP.BLE_MAP, 0]);
}

export function encodeBleMapReset(): Uint8Array {
  return new Uint8Array([WS_OP.BLE_MAP, 2]);
}

export function encodeBleMapSet(rules: BleMidiRule[]): Uint8Array {
  const capped = rules.slice(0, 24);
  const frame = new Uint8Array(3 + capped.length * 3);
  frame[0] = WS_OP.BLE_MAP;
  frame[1] = 1;
  frame[2] = capped.length;
  capped.forEach((r, i) => {
    frame[3 + i * 3] = r.msgType;
    frame[4 + i * 3] = r.number & 0x7f;
    frame[5 + i * 3] = r.action & 0xff;
  });
  return frame;
}

export function decodeFrame(buf: ArrayBuffer): DecodedFrame | null {
  const bytes = new Uint8Array(buf);
  if (bytes.length < 1) return null;

  switch (bytes[0]) {
    case WS_OP.STATUS: {
      if (bytes.length < 4) return null;
      const rawByte4 = bytes.length >= 5 ? bytes[4] : 0;
      const rawState = rawByte4 & 0x0f;
      const rawTarget = (rawByte4 >> 4) & 0x0f;
      const bleState: 0 | 1 | 2 = rawState === 1 ? 1 : rawState === 2 ? 2 : 0;
      const bleTarget: BleTarget = rawTarget === 1 ? 1 : rawTarget === 2 ? 2 : 0;
      return {
        kind: 'status',
        status: {
          usbConnected: bytes[1] !== 0,
          model: bytes[2],
          editorMode: bytes[3] !== 0,
          bleState,
          bleTarget,
          bleConnected: bleState === 1,
          bleName:
            bytes.length > 5
              ? new TextDecoder().decode(bytes.slice(5)).replace(/\0+$/, '')
              : '',
        },
      };
    }
    case WS_OP.PARAM_DATA: {
      if (bytes.length < 5) return null;
      const addr =
        ((bytes[1] << 24) | (bytes[2] << 16) | (bytes[3] << 8) | bytes[4]) >>> 0;
      return { kind: 'param', addr, data: bytes.slice(5) };
    }
    case WS_OP.RAW_SYSEX:
      return { kind: 'raw', sysex: bytes.slice(1) };
    case WS_OP.ERROR:
      return { kind: 'error', code: bytes[1] ?? 0 };
    case WS_OP.PING:
      return { kind: 'pong', payload: bytes.slice(1) };
    case WS_OP.LOG: {
      if (bytes.length < 3) return null;
      const source = LOG_SOURCES[bytes[1]] ?? 'SYS';
      const message = new TextDecoder().decode(bytes.slice(2)).replace(/\0+$/, '');
      return { kind: 'log', source, message };
    }
    case WS_OP.BLE_MAP: {
      if (bytes.length < 2) return null;
      const count = bytes[1];
      const rules: BleMidiRule[] = [];
      for (let i = 0; i < count && 2 + i * 3 + 2 < bytes.length; i++) {
        const t = bytes[2 + i * 3];
        if (t === 1 || t === 2) {
          rules.push({
            msgType: t,
            number: bytes[3 + i * 3],
            action: bytes[4 + i * 3],
          });
        }
      }
      return { kind: 'ble_map', rules };
    }
    case WS_OP.BLE_EVENT:
      if (bytes.length < 4) return null;
      return { kind: 'ble_event', status: bytes[1], d1: bytes[2], d2: bytes[3] };
    default:
      return null;
  }
}

export function encode2x7(val: number): [number, number] {
  const clamped = Math.max(0, Math.min(0x3fff, Math.round(val)));
  return [(clamped >> 7) & 0x7f, clamped & 0x7f];
}

export function decode2x7(b0: number, b1: number): number {
  return ((b0 & 0x7f) << 7) | (b1 & 0x7f);
}
