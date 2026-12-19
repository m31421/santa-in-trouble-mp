#!/usr/bin/env python3
"""
Zero-dependency HTTP + WebSocket multiplayer server for Santa Claus in Trouble (Prototype).
Serves static files and handles /ws WebSocket connections on the same port.
"""

import asyncio
import base64
import hashlib
import json
import mimetypes
import os
import random
import secrets
import struct
import time
from pathlib import Path
from typing import Dict, Set, Tuple

HOST = os.environ.get("HOST", "0.0.0.0")
PORT = int(os.environ.get("PORT", "8080"))
PUBLIC_DIR = Path(__file__).parent / "public"
WS_GUID = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"

SANTA_COLORS = [
    "#e63946",  # Classic Red
    "#2a9d8f",  # Teal Elf
    "#3a86ff",  # Frost Blue
    "#f4a261",  # Gingerbread Gold
    "#9b5de5",  # Sugar Plum
    "#06d6a0",  # Mint
    "#ff006e",  # Berry Pink
    "#fb5607",  # Tangerine
]

START_TIME = time.monotonic()


def server_time() -> float:
    return round(time.monotonic() - START_TIME, 4)


CHAOS_EVENTS = [
    {"id": "wind", "label": "GALE FORCE BLIZZARD! (Sideways Wind)"},
    {"id": "eggnog", "label": "FLOOR IS EGGNOG! (Everything Bounces)"},
    {"id": "tiny", "label": "TINY MODE! (45% Size + Squeaky Jumps)"},
    {"id": "turbo", "label": "SUGAR RUSH! (1.6x Turbo Speed)"},
]


class Room:
    def __init__(self, code: str):
        self.code = code
        self.players: Dict[str, dict] = {}
        self.clients: Dict[str, "WSClient"] = {}
        self.race_start_time: float = server_time()
        self.level: int = 1
        self.color_index = 0
        self.last_chaos_time: float = server_time()

    def next_color(self) -> str:
        color = SANTA_COLORS[self.color_index % len(SANTA_COLORS)]
        self.color_index += 1
        return color


ROOMS: Dict[str, Room] = {}


def get_room(code: str) -> Room:
    clean = "".join(c for c in code.upper() if c.isalnum())[:8] or "XMAS"
    if clean not in ROOMS:
        ROOMS[clean] = Room(clean)
    return ROOMS[clean]


class WSClient:
    def __init__(self, reader: asyncio.StreamReader, writer: asyncio.StreamWriter):
        self.reader = reader
        self.writer = writer
        self.player_id = secrets.token_hex(4)
        self.room: Room = None  # type: ignore
        self.closed = False

    async def send_ws_text(self, text: str) -> None:
        if self.closed:
            return
        data = text.encode("utf-8")
        header = bytearray()
        header.append(0x81)  # FIN + text frame
        length = len(data)
        if length < 126:
            header.append(length)
        elif length < 65536:
            header.append(126)
            header.extend(struct.pack("!H", length))
        else:
            header.append(127)
            header.extend(struct.pack("!Q", length))
        try:
            self.writer.write(bytes(header) + data)
            await self.writer.drain()
        except Exception:
            self.closed = True

    async def send_json(self, payload: dict) -> None:
        await self.send_ws_text(json.dumps(payload, separators=(",", ":")))

    async def read_ws_frame(self) -> Tuple[int, bytes]:
        hdr = await self.reader.readexactly(2)
        b1, b2 = hdr[0], hdr[1]
        opcode = b1 & 0x0F
        masked = (b2 & 0x80) != 0
        length = b2 & 0x7F
        if length == 126:
            length = struct.unpack("!H", await self.reader.readexactly(2))[0]
        elif length == 127:
            length = struct.unpack("!Q", await self.reader.readexactly(8))[0]
        if length > 1024 * 1024:
            raise ValueError("Frame too large")
        mask_key = await self.reader.readexactly(4) if masked else b""
        payload = await self.reader.readexactly(length)
        if masked:
            payload = bytes(b ^ mask_key[i % 4] for i, b in enumerate(payload))
        return opcode, payload

    async def send_pong(self, payload: bytes) -> None:
        if self.closed:
            return
        header = bytearray([0x8A, len(payload)])
        try:
            self.writer.write(bytes(header) + payload)
            await self.writer.drain()
        except Exception:
            self.closed = True

    def close(self) -> None:
        if not self.closed:
            self.closed = True
            try:
                self.writer.close()
            except Exception:
                pass


async def broadcast_room(room: Room, payload: dict, exclude_id: str = "") -> None:
    if not room.clients:
        return
    msg = json.dumps(payload, separators=(",", ":"))
    tasks = [
        client.send_ws_text(msg)
        for pid, client in list(room.clients.items())
        if pid != exclude_id and not client.closed
    ]
    if tasks:
        await asyncio.gather(*tasks, return_exceptions=True)


async def handle_ws(reader: asyncio.StreamReader, writer: asyncio.StreamWriter, headers: Dict[str, str]) -> None:
    key = headers.get("sec-websocket-key", "")
    if not key:
        writer.close()
        return

    accept = base64.b64encode(hashlib.sha1((key + WS_GUID).encode("utf-8")).digest()).decode("ascii")
    response = (
        "HTTP/1.1 101 Switching Protocols\r\n"
        "Upgrade: websocket\r\n"
        "Connection: Upgrade\r\n"
        f"Sec-WebSocket-Accept: {accept}\r\n"
        "\r\n"
    )
    writer.write(response.encode("ascii"))
    await writer.drain()

    client = WSClient(reader, writer)
    try:
        while not client.closed:
            opcode, payload = await client.read_ws_frame()
            if opcode == 0x8:  # Close
                break
            elif opcode == 0x9:  # Ping
                await client.send_pong(payload)
                continue
            elif opcode != 0x1:  # Not text
                continue

            try:
                msg = json.loads(payload.decode("utf-8"))
            except Exception:
                continue

            mtype = msg.get("type")

            if mtype == "join":
                name = str(msg.get("name", "Santa"))[:16].strip() or "Santa"
                room_code = str(msg.get("room", "XMAS"))
                character = str(msg.get("character", "santa")).lower()
                if character not in ("santa", "elf", "snowman", "reindeer", "rob_santa"):
                    character = "santa"
                room = get_room(room_code)
                if "level" in msg and not room.players:
                    try:
                        room.level = max(1, min(3, int(msg["level"])))
                    except Exception:
                        pass

                # Leave previous room if any
                if client.room and client.player_id in client.room.clients:
                    old_room = client.room
                    old_room.clients.pop(client.player_id, None)
                    old_room.players.pop(client.player_id, None)
                    await broadcast_room(old_room, {"type": "leave", "id": client.player_id})

                client.room = room
                color = room.next_color()
                player_state = {
                    "id": client.player_id,
                    "name": name,
                    "color": color,
                    "character": character,
                    "x": 0.0,
                    "y": 2.0,
                    "z": 0.0,
                    "ry": 0.0,
                    "anim": "idle",
                    "presents": 0,
                    "checkpoint": 0,
                    "finishTime": None,
                }
                room.clients[client.player_id] = client
                room.players[client.player_id] = player_state

                await client.send_json({
                    "type": "welcome",
                    "id": client.player_id,
                    "room": room.code,
                    "color": color,
                    "character": character,
                    "level": room.level,
                    "serverTime": server_time(),
                    "raceStartTime": room.race_start_time,
                    "players": list(room.players.values()),
                })
                await broadcast_room(
                    room,
                    {"type": "player_join", "player": player_state},
                    exclude_id=client.player_id,
                )

            elif mtype == "state" and client.room:
                p = client.room.players.get(client.player_id)
                if p:
                    p["x"] = round(float(msg.get("x", p["x"])), 3)
                    p["y"] = round(float(msg.get("y", p["y"])), 3)
                    p["z"] = round(float(msg.get("z", p["z"])), 3)
                    p["ry"] = round(float(msg.get("ry", p["ry"])), 3)
                    p["anim"] = str(msg.get("anim", "idle"))[:12]
                    p["presents"] = int(msg.get("presents", p["presents"]))
                    p["checkpoint"] = int(msg.get("checkpoint", p["checkpoint"]))

            elif mtype == "snowball" and client.room:
                await broadcast_room(
                    client.room,
                    {
                        "type": "snowball",
                        "ownerId": client.player_id,
                        "x": float(msg.get("x", 0)),
                        "y": float(msg.get("y", 0)),
                        "z": float(msg.get("z", 0)),
                        "vx": float(msg.get("vx", 0)),
                        "vy": float(msg.get("vy", 0)),
                        "vz": float(msg.get("vz", 0)),
                    },
                    exclude_id=client.player_id,
                )

            elif mtype == "bonk_toast" and client.room:
                p = client.room.players.get(client.player_id)
                if p:
                    text = str(msg.get("text", "forgot how gravity works"))[:64]
                    await broadcast_room(
                        client.room,
                        {"type": "room_toast", "text": f"{p['name']} {text}"},
                        exclude_id=client.player_id,
                    )

            elif mtype == "finish" and client.room:
                p = client.room.players.get(client.player_id)
                if p and p["finishTime"] is None:
                    p["finishTime"] = round(server_time() - client.room.race_start_time, 2)
                    p["presents"] = int(msg.get("presents", p["presents"]))
                    await broadcast_room(
                        client.room,
                        {
                            "type": "player_finished",
                            "id": client.player_id,
                            "name": p["name"],
                            "finishTime": p["finishTime"],
                            "presents": p["presents"],
                        },
                    )

            elif mtype == "restart" and client.room:
                room = client.room
                if "level" in msg:
                    try:
                        room.level = max(1, min(3, int(msg["level"])))
                    except Exception:
                        pass
                room.race_start_time = server_time()
                for p in room.players.values():
                    p["finishTime"] = None
                    p["presents"] = 0
                    p["checkpoint"] = 0
                await broadcast_room(
                    room,
                    {
                        "type": "race_restart",
                        "level": room.level,
                        "raceStartTime": room.race_start_time,
                        "serverTime": server_time(),
                    },
                )

    except (asyncio.IncompleteReadError, ConnectionResetError, BrokenPipeError):
        pass
    finally:
        client.close()
        if client.room:
            room = client.room
            room.clients.pop(client.player_id, None)
            room.players.pop(client.player_id, None)
            await broadcast_room(room, {"type": "leave", "id": client.player_id})
            if not room.clients and room.code in ROOMS:
                ROOMS.pop(room.code, None)


async def handle_http(reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
    try:
        request_line = await reader.readline()
        if not request_line:
            writer.close()
            return
        parts = request_line.decode("ascii", errors="ignore").strip().split(" ")
        if len(parts) < 2:
            writer.close()
            return
        method, raw_path = parts[0], parts[1].split("?")[0]

        headers: Dict[str, str] = {}
        while True:
            line = await reader.readline()
            if not line or line in (b"\r\n", b"\n"):
                break
            decoded = line.decode("ascii", errors="ignore").strip()
            if ":" in decoded:
                k, v = decoded.split(":", 1)
                headers[k.strip().lower()] = v.strip()

        if raw_path == "/ws" and headers.get("upgrade", "").lower() == "websocket":
            await handle_ws(reader, writer, headers)
            return

        if method not in ("GET", "HEAD"):
            writer.write(b"HTTP/1.1 405 Method Not Allowed\r\nContent-Length: 0\r\n\r\n")
            await writer.drain()
            writer.close()
            return

        rel = "index.html" if raw_path == "/" else raw_path.lstrip("/")
        target = (PUBLIC_DIR / rel).resolve()
        if not str(target).startswith(str(PUBLIC_DIR.resolve())) or not target.is_file():
            body = b"Not Found"
            writer.write(
                f"HTTP/1.1 404 Not Found\r\nContent-Type: text/plain\r\nContent-Length: {len(body)}\r\n\r\n".encode("ascii")
                + body
            )
            await writer.drain()
            writer.close()
            return

        ctype, _ = mimetypes.guess_type(str(target))
        ctype = ctype or "application/octet-stream"
        body = target.read_bytes()
        resp_hdr = (
            "HTTP/1.1 200 OK\r\n"
            f"Content-Type: {ctype}; charset=utf-8\r\n"
            f"Content-Length: {len(body)}\r\n"
            "Cache-Control: no-store\r\n"
            "\r\n"
        ).encode("ascii")
        writer.write(resp_hdr + (body if method == "GET" else b""))
        await writer.drain()
        writer.close()
    except Exception:
        try:
            writer.close()
        except Exception:
            pass


async def snapshot_loop() -> None:
    while True:
        await asyncio.sleep(0.05)  # 20 Hz world state broadcast
        t = server_time()
        for room in list(ROOMS.values()):
            if room.clients:
                await broadcast_room(
                    room,
                    {
                        "type": "snapshot",
                        "t": t,
                        "players": list(room.players.values()),
                    },
                )
                if t - room.last_chaos_time >= 20.0:
                    room.last_chaos_time = t
                    ev = random.choice(CHAOS_EVENTS)
                    await broadcast_room(
                        room,
                        {
                            "type": "chaos_event",
                            "event": ev["id"],
                            "label": ev["label"],
                            "duration": 8.0,
                        },
                    )


async def main() -> None:
    server = await asyncio.start_server(handle_http, HOST, PORT)
    print(f"Santa Claus in Trouble Multiplayer server running on http://localhost:{PORT}")
    asyncio.create_task(snapshot_loop())
    async with server:
        await server.serve_forever()


if __name__ == "__main__":
    asyncio.run(main())
