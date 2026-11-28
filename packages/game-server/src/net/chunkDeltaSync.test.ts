/** Unit checks verifying AOI-scoped incremental chunk delta sync and client cache application [SCALE-04]. */
import { EventEmitter } from "node:events";
import { ServerMessageSchema, type ServerMessage } from "@dc2d/engine";
import { describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import { WorldSim } from "../sim/worldSim.js";
import { attachClient, broadcastTickSnapshots, type ClientSession } from "./wsServer.js";

class CaptureSocket extends EventEmitter {
  readyState: number = WebSocket.OPEN;
  bufferedAmount = 0;
  readonly sent: ServerMessage[] = [];
  send(raw: string): void { this.sent.push(ServerMessageSchema.parse(JSON.parse(raw))); }
  ping(): void {}
  close(): void { this.readyState = WebSocket.CLOSED; this.emit("close"); }
  terminate(): void { this.close(); }
}

const sendMsg = (ws: CaptureSocket, payload: unknown): void => { ws.emit("message", Buffer.from(JSON.stringify(payload))); };

describe("chunkDeltaSync [SCALE-04]", () => {
  it("streams only dirty chunks inside player AOI and omits distant unrelated chunk mutations", () => {
    const sim = new WorldSim(1337);
    const clients = new Map<WebSocket, ClientSession>();
    const sock = new CaptureSocket();
    attachClient({ ws: sock as unknown as WebSocket, sim, clients, authConfig: { allowOpenDevAdmin: false, adminToken: "" } });
    sendMsg(sock, { t: "hello", version: 1, name: "Scout" });
    const player = sim.snapshots()[0]!;
    sock.sent.length = 0;

    // Mutate a distant chunk well outside +-4 chunk AOI (~200 chunks away).
    sim.cache.setDepletedProp({ propId: "tree:6400,6400", replacementKind: null, regrowAtSec: 120, cx: 200, cy: 200 });
    broadcastTickSnapshots({ clients, sim });
    const farSnap = sock.sent.find((m): m is Extract<ServerMessage, { t: "snapshot" }> => m.t === "snapshot")!;
    expect(farSnap.worldDeltaPatch).toBeUndefined();
    expect(farSnap.worldDeltas).toBeUndefined();
    sock.sent.length = 0;

    // Mutate a chunk right under the player -> streamed incrementally for ONLY that 1 chunk.
    const cx = Math.floor(Math.floor(player.x) / 32);
    const cy = Math.floor(Math.floor(player.y) / 32);
    sim.cache.setDepletedProp({ propId: `tree:${Math.floor(player.x * 10)},${Math.floor(player.y * 10)}`, replacementKind: null, regrowAtSec: 120, cx, cy });
    broadcastTickSnapshots({ clients, sim });
    const nearSnap = sock.sent.find((m): m is Extract<ServerMessage, { t: "snapshot" }> => m.t === "snapshot")!;
    expect(nearSnap.worldDeltaPatch?.chunks).toHaveLength(1);
    expect(nearSnap.worldDeltaPatch?.chunks[0]?.cx).toBe(cx);
    expect(nearSnap.worldDeltaPatch?.chunks[0]?.cy).toBe(cy);
  });
});
