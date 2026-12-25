import { test, expect } from "@playwright/test";
import {
  placeName,
  sightline,
  seatStatus,
  previewMap,
  roomFor,
  venues,
} from "../src/seating/layout.js";

test("every stadium ticket has a unique label and 3D position", () => {
  const labels = new Set();
  const positions = new Set();
  const map = previewMap("stadium", 24000);
  expect(map.sections).toBe(48);
  for (let section = 1; section <= map.sections; section++) {
    const room = roomFor(
      {},
      { ...map, section, first: 500 * (section - 1) + 1, last: 500 * section },
    );
    expect(room.chairs).toHaveLength(500);
    for (const { x, y, z, number } of room.chairs) {
      labels.add(placeName(number, map.width, "stadium"));
      positions.add([x, y, z].map((axis) => axis.toFixed(2)).join(","));
    }
  }
  expect(labels.size).toBe(24000);
  expect(positions.size).toBe(24000);
  expect(labels.has("Upper 01 · A1")).toBe(true);
  expect(labels.has("Lower 24 · T25")).toBe(true);
});

test("partial rows and table groups keep valid positions in every template", () => {
  for (const type of Object.keys(venues)) {
    for (const count of [0, 1, 6, 12, 18, 20, 32, 48, 56, 66, 101, 9999]) {
      const map = previewMap(type, count);
      const room = roomFor({}, map);
      expect(room.chairs).toHaveLength(room.gallery ? 0 : map.last);
      expect(
        room.chairs.every(({ x, y, z, turn }) =>
          [x, y, z, turn].every(Number.isFinite),
        ),
      ).toBe(true);
    }
  }
});

test("inspection uses the seated eye, local target and current inventory", () => {
  const room = {
    landmark: "Centre stage",
    stage: [0, 4.5, 0],
    chairs: [{ number: 11, x: 0, y: 0, z: 4.1, turn: 0 }],
  };
  const view = sightline(room, 11);
  expect(view.distance).toBeCloseTo(5);
  expect(view.angle).toBeCloseTo(36.87);
  expect(sightline(room, 12)).toBeNull();
  room.chairs[0].aim = [0, -1.5, 0];
  expect(sightline(room, 11).angle).toBeCloseTo(-36.87);
  const map = { booked: [1], held: [2], seats: [3] };
  expect([1, 2, 3, 4].map((n) => seatStatus(map, n))).toEqual([
    "Booked",
    "Held",
    "Selected",
    "Available",
  ]);
});
