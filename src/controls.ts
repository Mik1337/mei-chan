import { Vector3 } from "three";

export const keyMap = [
  { name: "forward", keys: ["KeyW", "ArrowUp"] },
  { name: "back", keys: ["KeyS", "ArrowDown"] },
  { name: "left", keys: ["KeyA", "ArrowLeft"] },
  { name: "right", keys: ["KeyD", "ArrowRight"] },
  { name: "jump", keys: ["Space"] },
  { name: "sprint", keys: ["ShiftLeft", "ShiftRight"] },
  { name: "crouch", keys: ["KeyC"] },
];

export type Controls = "forward" | "back" | "left" | "right" | "jump" | "sprint" | "crouch";

export const playerPosition = new Vector3();

export const MAP_HALF_SIZE = 90;
