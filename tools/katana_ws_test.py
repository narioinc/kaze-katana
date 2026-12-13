#!/usr/bin/env python3
"""
Zero-dependency (stdlib-only) binary WebSocket test client for ESP32-S3 Katana Bridge.

Examples:
    # Monitor live status + knob turns from Katana MkII
    python3 tools/katana_ws_test.py --host katana.local

    # Ping the ESP32-S3 bridge
    python3 tools/katana_ws_test.py --host katana.local ping

    # Set Reverb Type to Red (0x60001214 = 0x01)
    python3 tools/katana_ws_test.py --host katana.local set 60001214 01

    # Query current patch number (0x00010000, size 0x00000002)
    python3 tools/katana_ws_test.py --host katana.local query 00010000 00000002
"""

import argparse
import base64
import os
import socket
import struct
import sys

OP_SET_PARAM   = 0x01
OP_QUERY_PARAM = 0x02
OP_PARAM_DATA  = 0x03
OP_RAW_SYSEX   = 0x04
OP_STATUS      = 0x05
OP_ERROR       = 0x06
OP_PING        = 0x07

MODELS = {0x00: "Unknown", 0x01: "Katana MkI", 0x02: "Katana MkII"}
ERRORS = {0x01: "BAD_FRAME", 0x02: "KATANA_NOT_CONNECTED", 0x03: "TX_QUEUE_FULL"}


class SimpleWS:
    def __init__(self, host: str, port: int = 80, path: str = "/ws", timeout: float = 5.0):
        self.sock = socket.create_connection((host, port), timeout=timeout)
        self.sock.settimeout(None)
        key = base64.b64encode(os.urandom(16)).decode("ascii")
        req = (
            f"GET {path} HTTP/1.1\r\n"
            f"Host: {host}:{port}\r\n"
            f"Upgrade: websocket\r\n"
            f"Connection: Upgrade\r\n"
            f"Sec-WebSocket-Key: {key}\r\n"
            f"Sec-WebSocket-Version: 13\r\n\r\n"
        )
        self.sock.sendall(req.encode("ascii"))
        resp = b""
        while b"\r\n\r\n" not in resp:
            chunk = self.sock.recv(1024)
            if not chunk:
                raise ConnectionError("Connection closed during WebSocket handshake")
            resp += chunk
        header, self._buf = resp.split(b"\r\n\r\n", 1)
        if b"101 " not in header.split(b"\r\n", 1)[0]:
            raise ConnectionError(f"WebSocket upgrade failed:\n{header.decode(errors='replace')}")

    def _recv_exact(self, n: int) -> bytes:
        while len(self._buf) < n:
            chunk = self.sock.recv(max(4096, n - len(self._buf)))
            if not chunk:
                raise ConnectionError("WebSocket closed by peer")
            self._buf += chunk
        out = self._buf[:n]
        self._buf = self._buf[n:]
        return out

    def send_binary(self, payload: bytes) -> None:
        mask = os.urandom(4)
        length = len(payload)
        header = bytearray([0x82])  # FIN + Binary frame
        if length < 126:
            header.append(0x80 | length)
        elif length < 65536:
            header.append(0x80 | 126)
            header.extend(struct.pack("!H", length))
        else:
            header.append(0x80 | 127)
            header.extend(struct.pack("!Q", length))
        masked = bytes(b ^ mask[i % 4] for i, b in enumerate(payload))
        self.sock.sendall(bytes(header) + mask + masked)

    def recv_frame(self):
        while True:
            b1, b2 = self._recv_exact(2)
            opcode = b1 & 0x0F
            masked = bool(b2 & 0x80)
            length = b2 & 0x7F
            if length == 126:
                length = struct.unpack("!H", self._recv_exact(2))[0]
            elif length == 127:
                length = struct.unpack("!Q", self._recv_exact(8))[0]
            mask = self._recv_exact(4) if masked else None
            payload = self._recv_exact(length)
            if mask:
                payload = bytes(b ^ mask[i % 4] for i, b in enumerate(payload))
            if opcode == 0x08:  # Close
                raise ConnectionError("WebSocket closed by server")
            if opcode == 0x09:  # WS Ping -> reply Pong
                self.sock.sendall(bytes([0x8A, 0x80]) + os.urandom(4))
                continue
            return opcode, payload

    def close(self) -> None:
        try:
            self.sock.close()
        except OSError:
            pass


def decode_frame(data: bytes) -> str:
    if not data:
        return "<empty>"
    op = data[0]
    if op == OP_STATUS and len(data) >= 4:
        return (
            f"STATUS usb_connected={bool(data[1])} "
            f"model={MODELS.get(data[2], hex(data[2]))} "
            f"editor_mode={bool(data[3])}"
        )
    if op == OP_PARAM_DATA and len(data) >= 5:
        addr = data[1:5].hex().upper()
        val = data[5:].hex(" ").upper()
        return f"PARAM addr=0x{addr} data=[{val}]"
    if op == OP_RAW_SYSEX:
        return f"RAW_SYSEX [{data[1:].hex(' ').upper()}]"
    if op == OP_ERROR and len(data) >= 2:
        return f"ERROR {ERRORS.get(data[1], hex(data[1]))}"
    if op == OP_PING:
        return f"PONG [{data[1:].hex(' ').upper()}]"
    return f"UNKNOWN(0x{op:02X}) [{data.hex(' ').upper()}]"


def main() -> None:
    p = argparse.ArgumentParser(description="ESP32-S3 Katana Bridge WebSocket test client (stdlib only)")
    p.add_argument("--host", default="kaze-katana.local", help="Bridge hostname or IP (default: kaze-katana.local)")
    p.add_argument("--port", type=int, default=80, help="Port (default: 80)")
    sub = p.add_subparsers(dest="cmd")

    sub.add_parser("ping", help="Send binary PING and wait for PONG")

    p_set = sub.add_parser("set", help="Set Katana parameter (DT1)")
    p_set.add_argument("addr", help="4-byte address in hex, e.g. 60001214")
    p_set.add_argument("data", help="Data bytes in hex, e.g. 01")

    p_qry = sub.add_parser("query", help="Query Katana parameter/block (RQ1)")
    p_qry.add_argument("addr", help="4-byte address in hex, e.g. 00010000")
    p_qry.add_argument("size", help="4-byte size in hex, e.g. 00000002")

    p_raw = sub.add_parser("raw", help="Send raw SysEx F0..F7")
    p_raw.add_argument("hex", help="Full SysEx in hex, e.g. F07E7F0601F7")

    args = p.parse_args()

    print(f"Connecting to ws://{args.host}:{args.port}/ws ...")
    ws = SimpleWS(args.host, args.port)
    try:
        if args.cmd == "ping":
            ws.send_binary(bytes([OP_PING, 0xDE, 0xAD, 0xBE, 0xEF]))
        elif args.cmd == "set":
            addr = bytes.fromhex(args.addr)
            val = bytes.fromhex(args.data)
            if len(addr) != 4:
                raise ValueError("addr must be 4 bytes (8 hex chars)")
            frame = bytes([OP_SET_PARAM]) + addr + val
            print(f"-> TX {frame.hex(' ').upper()}")
            ws.send_binary(frame)
        elif args.cmd == "query":
            addr = bytes.fromhex(args.addr)
            size = bytes.fromhex(args.size)
            if len(addr) != 4 or len(size) != 4:
                raise ValueError("addr and size must each be 4 bytes (8 hex chars)")
            frame = bytes([OP_QUERY_PARAM]) + addr + size
            print(f"-> TX {frame.hex(' ').upper()}")
            ws.send_binary(frame)
        elif args.cmd == "raw":
            raw = bytes.fromhex(args.hex)
            frame = bytes([OP_RAW_SYSEX]) + raw
            print(f"-> TX {frame.hex(' ').upper()}")
            ws.send_binary(frame)

        print("Listening for binary frames (Ctrl+C to exit)...")
        while True:
            opcode, payload = ws.recv_frame()
            if opcode == 0x02:
                print(f"<- {decode_frame(payload)}")
            else:
                print(f"<- WS_OP({opcode}): {payload!r}")
    except KeyboardInterrupt:
        pass
    finally:
        ws.close()


if __name__ == "__main__":
    main()
