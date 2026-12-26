import "@fontsource/gabriela"; import "@fontsource/andika"; import "./ui/style.css";
import * as Phaser from "phaser";
import { PreloadScene } from "./scenes/PreloadScene.ts";
import { WorldScene } from "./scenes/WorldScene.ts";

const d = Math.min(2, window.devicePixelRatio || 1);
const game = new Phaser.Game({
  type: Phaser.WEBGL, parent: "game", width: innerWidth * d, height: innerHeight * d, backgroundColor: "#f4ead6",
  scale: { mode: Phaser.Scale.NONE }, input: { keyboard: false, mouse: false, touch: false }, audio: { noAudio: true }, banner: false, scene: [PreloadScene, WorldScene],
});
if (import.meta.env.DEV) (window as any).__game = game;
