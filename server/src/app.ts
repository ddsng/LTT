import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import express from "express";
import { ROOM_NAME } from "@ltt/shared";
import { GameRoom } from "./rooms/GameRoom.ts";

const DIST = resolve(dirname(fileURLToPath(import.meta.url)), "../../client/dist");

/** Satu port untuk WebSocket, matchmaking, dan (setelah `npm run build`) halaman game. */
export async function startServer(port: number) {
  const server = new Server({
    greet: false,
    transport: new WebSocketTransport({ pingInterval: 5000, pingMaxRetries: 3 }),
    express: (app) => {
      app.get("/health", (_req, res) => { res.json({ ok: true }); });
      // File di assets/ memakai hash di namanya, jadi aman disimpan lama; sisanya dicek ulang supaya art baru langsung tampil.
      if (existsSync(DIST)) app.use(express.static(DIST, { setHeaders: (res, path) => { res.setHeader("Cache-Control", /[\\/]assets[\\/]/.test(path) ? "public, max-age=31536000, immutable" : "no-cache"); } }));
    },
  });
  server.define(ROOM_NAME, GameRoom);
  await server.listen(port);
  return server;
}
