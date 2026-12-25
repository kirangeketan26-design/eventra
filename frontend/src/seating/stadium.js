import * as T from "three";
import { perimeter, stadiumSeat, tierHeight } from "./layout";
import { pi, tau, texture } from "./scenery";

// At aerial height the city is a single textured surface. The stands, lights and stage are geometry.
function city(outer = false) {
  return texture(2048, 2048, (c, w, h) => {
    let state = 27;
    const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
    c.fillStyle = "#080916";
    c.fillRect(0, 0, w, h);
    c.translate(w / 2, h / 2);
    for (let i = 0; i < 1900; i++) {
      const x = Math.floor(random() * 45 - 22) * 48,
        y = Math.floor(random() * 60 - 30) * 36;
      if (
        !outer &&
        Math.max(0, Math.abs(x) - 158) ** 2 +
          Math.max(0, Math.abs(y) - 102) ** 2 <
          350 ** 2
      )
        continue;
      c.fillStyle = i % 2 ? "#121322" : "#11111e";
      c.fillRect(x, y, 42, 30);
      for (let j = 0; j < 15; j++) {
        c.fillStyle = ["#c7dbff", "#fff4d5", "#9684b0", "#454768", "#4a527a"][
          Math.floor(random() * 5)
        ];
        c.fillRect(
          x + random() * 36,
          y + random() * 26,
          1 + random() * 3,
          1 + random() * 2,
        );
      }
    }
    if (outer) return;
    for (const [r, col] of [
      [173, "#6d4744"],
      [172, "#171320"],
      [167, "#3f303e"],
      [166, "#171320"],
      [158, "#49333d"],
      [155, "#614955"],
    ]) {
      c.beginPath();
      c.roundRect(
        -r * 2.56 - 159,
        -r * 2.56 - 102,
        318 + 5.12 * r,
        204 + 5.12 * r,
        2.56 * r,
      );
      c.fillStyle = col;
      c.fill();
    }
    for (let i = 0; i < 1600; i++) {
      const { x, z } = perimeter(random(), 64 + random() * 49);
      c.fillStyle = i % 3 ? "#170e15a8" : "#fff2bd66";
      c.fillRect(x * 2.56, z * 2.56, 1.2, 2.8);
    }
    for (let j = 0; j < 74; j++) {
      const { x, z } = perimeter(j / 74, 87 + 13 * Math.cos(j * 1.65));
      const X = x * 2.56,
        Z = z * 2.56;
      const glow = c.createRadialGradient(X, Z, 0, X, Z, 48);
      glow.addColorStop(0, "#ffcd9e");
      glow.addColorStop(0.16, "#f7a17477");
      glow.addColorStop(1, "#ffa68100");
      c.fillStyle = glow;
      c.fillRect(X - 58, Z - 58, 116, 116);
    }
  });
}
function turf() {
  return texture(1024, 1024, (c, w, h) => {
    for (let j = 0; j < 18; j++) {
      c.fillStyle = j % 2 ? "#77a536" : "#9ebf39";
      c.fillRect((j * w) / 18, 0, w / 18 + 1, h);
    }
    for (let i = 0; i < 76000; i++) {
      c.fillStyle = i % 2 ? "#d6dc722a" : "#123b2335";
      c.fillRect((i * 765.33) % w, (i * 88.5) % h, 2, 2);
    }
    const g = c.createRadialGradient(w / 2, h / 2, 48, w / 2, h / 2, 615);
    g.addColorStop(0, "#fff28a55");
    g.addColorStop(0.58, "#ffef7218");
    g.addColorStop(0.84, "#1126197a");
    g.addColorStop(1, "#0e1c25ef");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let j = 0; j < 8; j++) {
      const X = (j % 4) * 240 + 137,
        Y = j < 4 ? 231 : 788;
      const pool = c.createRadialGradient(X, Y, 0, X, Y, 300);
      pool.addColorStop(0, "#fff2a869");
      pool.addColorStop(1, "#fff2a800");
      c.fillStyle = pool;
      c.fillRect(X - 310, Y - 310, 620, 620);
    }
    c.strokeStyle = "#fbf1bc";
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(512, 512, 446, 446, 0, 0, tau);
    c.stroke();
  });
}
function createBowl(s) {
  // Join the terrace edges without gaps even where straight stands turn a corner.
  const pos = [],
    colors = [],
    indices = [];
  const n = 192;
  function band(o1, y1, o2, y2, color) {
    const rgb = new T.Color(color);
    for (let j = 0; j < n; j++) {
      const k = pos.length / 3;
      for (const f of [j / n, (j + 1) / n])
        for (const [o, y] of [
          [o1, y1],
          [o2, y2],
        ]) {
          const { x, z } = perimeter(f, o);
          pos.push(x, y, z);
          colors.push(rgb.r, rgb.g, rgb.b);
        }
      indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
  }
  for (const upper of [false, true]) {
    for (let row = 0; row < 20; row++) {
      const o = (upper ? 31 : 0) + row * 1.43 - 0.715,
        y = tierHeight(upper, row);
      band(o, y, o + 1.43, y, row % 2 ? 0x243b42 : 0x2a4149);
      band(o, y - (upper ? 0.93 : 0.625), o, y, 0x12262e);
    }
  }
  band(-0.715, -2, -0.715, 1.9, 0x17242f);
  band(27.17, 13.7, 28, 14.4, 0x263036);
  band(28, 14.4, 28, 20, 0x755343);
  band(28, 20, 30.285, 20.08, 0x171521);
  band(59, 37, 61, 46, 0x534949);
  band(61, -3, 61, 46, 0x231e29);
  for (const y of [3, 16, 29, 42]) band(61.05, y, 61.05, y + 1, 0xe0a97d);
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  s.scene.add(
    new T.Mesh(
      geo,
      new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    ),
  );
}
// White seats form lettering across the far stand just like a seat mosaic.
const letters = [
  "11111 10000 11111 10001 11111 11110 01110",
  "10000 10000 10000 11001 00100 10001 10001",
  "10000 10000 10000 11001 00100 10001 10001",
  "11110 10001 11110 10101 00100 11110 11111",
  "10000 10001 10000 10011 00100 10100 10001",
  "10000 01010 10000 10011 00100 10010 10001",
  "11111 00100 11111 10001 00100 10001 10001",
];
function mosaic(block, row, col) {
  const x = Math.floor(((((block + 12) % 24) - 12) * 25 + col - 12 + 61) / 3);
  return block < 24 && letters[Math.floor((16 - row) / 2)]?.[x] === "1";
}
function seating(s) {
  const sections = [],
    targets = [],
    shape = new T.BoxGeometry();
  const shells = new T.MeshLambertMaterial();
  const hidden = new T.MeshBasicMaterial({
    side: T.DoubleSide,
    visible: false,
  });
  const hover = new T.MeshBasicMaterial({
    side: T.DoubleSide,
    color: 0x56fff7,
    opacity: 0.36,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  const glow = new T.Mesh(new T.BufferGeometry(), hover);
  glow.visible = false;
  s.scene.add(glow);
  const pivot = new T.Object3D();
  const paints = [
    0x2e747d, 0x36777c, 0x347075, 0x2a626d, 0x43858a, 0xffecd6,
  ].map((c) => new T.Color(c));
  for (let b = 0; b < 48; b++) {
    const seats = new T.InstancedMesh(shape, shells, 1000);
    for (let i = 0; i < 500; i++) {
      const row = Math.floor(i / 25),
        col = i % 25;
      const { x, y, z, turn, scale } = stadiumSeat(b, row, col);
      const color =
        paints[mosaic(b, row, col) ? 5 : (i * 7 + row * 13 + b) % 5].clone();
      color.multiplyScalar(
        (0.48 + 0.32 * Math.pow(Math.cos(b * 2.37 + col * 0.083), 2)) *
          (0.78 + row * 0.017),
      );
      pivot.rotation.set(0, turn, 0);
      pivot.position.set(x, y + 0.51, z);
      pivot.scale.set(scale * 0.83, 0.22, 0.85);
      pivot.updateMatrix();
      seats.setMatrixAt(i * 2, pivot.matrix);
      seats.setColorAt(i * 2, color);
      pivot.position.set(
        x + 0.34 * Math.sin(turn),
        y + 0.94,
        z + 0.34 * Math.cos(turn),
      );
      pivot.scale.set(scale * 0.85, 0.93, 0.17);
      pivot.updateMatrix();
      seats.setMatrixAt(i * 2 + 1, pivot.matrix);
      seats.setColorAt(i * 2 + 1, color);
    }
    s.scene.add(seats);
    sections.push(seats);
    // Only 48 small proxy meshes are tested by the pointer in the aerial view.
    const points = [],
      tris = [];
    for (let j = 0; j <= 8; j++) {
      for (const row of [-0.5, 19.5]) {
        const a = stadiumSeat(b, row, (j / 8) * 27 - 1.5);
        points.push(a.x, a.y + 1.34, a.z);
      }
      const k = j * 2;
      if (j) tris.push(k - 2, k - 1, k, k - 1, k + 1, k);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geo.setIndex(tris);
    const block = new T.Mesh(geo, hidden);
    block.userData.number = b + 1;
    s.scene.add(block);
    targets.push(block);
  }
  s.targets = targets;
  s.highlight = (index) => {
    glow.visible = index >= 0;
    if (glow.visible) glow.geometry = targets[index].geometry;
  };
  s.activate = (index) =>
    sections.forEach((mesh, b) => (mesh.visible = b !== index));
  s.activate(s.room.block);
  s.mosaic = mosaic;
}
function floodlights(s) {
  const { box, frame, brass, neon, shine } = s;
  const strip = neon(0xffd096),
    lamp = neon(0xfff8ec);
  const lights = s.group(0, 0, 0);
  const ribbon = texture(1024, 64, (c, w, h) => {
    c.fillStyle = "#1e161d";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#ffdb9a";
    c.font = "bold 30px Arial";
    c.textAlign = "center";
    c.fillText(
      "É V E N T R A     ✦     W A N K H E D E     •     M U M B A I",
      512,
      43,
    );
  });
  const board = new T.MeshBasicMaterial({ map: ribbon });
  const plane = new T.PlaneGeometry();
  for (let i = 0; i < 96; i++) {
    const at = (o) => perimeter(i / 96, o);
    const { x, z, turn } = at(61.4);
    box(0x8b6c5d, x, 21, z, 1, 46, 1.25, 0, turn);
    for (let j = 0; j < 4; j++) {
      const a = perimeter((i + j * 0.25) / 96, 28);
      box(
        j % 3 === 0 ? 0x694331 : 0xb17c56,
        a.x,
        17,
        a.z,
        2.19,
        4.3,
        0.5,
        0,
        a.turn,
      );
      box(
        frame,
        a.x - 0.36 * Math.sin(a.turn),
        17,
        a.z - 0.36 * Math.cos(a.turn),
        0.14,
        4.4,
        0.32,
        0,
        a.turn,
      );
      box(
        strip,
        a.x - 0.45 * Math.sin(a.turn),
        18.6,
        a.z - 0.45 * Math.cos(a.turn),
        1.96,
        0.15,
        0.19,
        0,
        a.turn,
      );
      box(
        frame,
        a.x - 0.4 * Math.sin(a.turn),
        15.35,
        a.z - 0.4 * Math.cos(a.turn),
        2.22,
        0.22,
        0.45,
        0,
        a.turn,
      );
    }
    const led = at(27.3);
    box(frame, led.x, 19.78, led.z, 9, 1.34, 0.68, 0, turn);
    s.place(
      plane,
      board,
      led.x - 0.38 * Math.sin(turn),
      19.78,
      led.z - 0.38 * Math.cos(turn),
      8.84,
      1.12,
      1,
      0,
      turn + pi,
    );
    for (const [o, y] of [
      [-0.96, 1.7],
      [27.15, 20.46],
      [61.65, 3],
      [61.65, 16],
      [61.65, 29],
      [61.65, 42],
    ]) {
      const a = at(o);
      box(strip, a.x, y, a.z, (705 + tau * o) / 96, 0.34, 0.58, 0, a.turn);
    }
    const mast = at(59.3);
    box(frame, mast.x, 42.1, mast.z, 0.43, 9, 0.47, 0, turn);
    s.under(lights, () => {
      const a = at(55);
      const roof = at(58.2);
      box(0x262332, roof.x, 47.27, roof.z, 11.2, 0.54, 8.7, -0.075, roof.turn);
      box(frame, roof.x, 44.1, roof.z, 11.32, 0.21, 0.24, 0, roof.turn);
      box(frame, roof.x, 46.39, roof.z, 11.32, 0.17, 0.23, 0, roof.turn);
      for (let k = -3; k <= 3; k++) {
        box(
          0x493b40,
          roof.x + k * 1.59 * Math.cos(roof.turn),
          45.22,
          roof.z - k * 1.59 * Math.sin(roof.turn),
          0.15,
          2.84,
          0.17,
          0,
          roof.turn,
          k % 2 ? 0.62 : -0.62,
        );
      }
      box(frame, a.x, 46, a.z, 11.05, 1.8, 0.9, 0, a.turn);
      box(brass, a.x, 45.5, a.z, 0.4, 0.51, 11, 0, a.turn);
      const f = at(54.3);
      for (let k = -3; k <= 3; k++)
        box(
          lamp,
          f.x + k * 1.13 * Math.cos(a.turn),
          45.8,
          f.z - k * 1.13 * Math.sin(a.turn),
          0.93,
          1.45,
          0.37,
          0.28,
          a.turn,
        );
      const g = shine(f.x, 45.4, f.z, 34, 0xffd2a2);
      g.material.opacity = 0.8;
      const bloom = shine(
        f.x - 1.4 * Math.sin(turn),
        45.4,
        f.z - 1.4 * Math.cos(turn),
        20,
        0xffebd3,
      );
      bloom.scale.set(28, 10, 1);
      bloom.material.opacity = 0.97;
      if (i % 3 === 0) {
        const haze = shine(
          f.x - 2 * Math.sin(turn),
          44,
          f.z - 2 * Math.cos(turn),
          75,
          0xffc795,
        );
        haze.material.opacity = 0.41;
      }
      for (const side of [-1, 1])
        box(
          frame,
          a.x + side * 1.32 * Math.cos(a.turn),
          44.5,
          a.z - side * 1.32 * Math.sin(a.turn),
          0.24,
          3.56,
          0.34,
          0,
          a.turn,
          side * 0.68,
        );
    });
  }
  for (let i = 0; i < 24; i++)
    for (let j = 0; j < 2; j++) {
      for (let r = 0; r < 20; r++) {
        const a = stadiumSeat(i + j * 24, r, -1.5);
        box(
          0x7b655c,
          a.x,
          a.y - 0.22,
          a.z,
          a.scale * 1.7,
          0.57,
          1.57,
          0,
          a.turn,
        );
        box(
          0xb9a89f,
          a.x,
          a.y + 0.06,
          a.z,
          a.scale * 1.69,
          0.09,
          1.57,
          0,
          a.turn,
        );
        if (r % 3 === 0) {
          box(brass, a.x, a.y + 0.66, a.z, 0.09, 1.2, 0.09);
        }
        box(
          brass,
          a.x,
          a.y + 1.21,
          a.z,
          0.082,
          0.078,
          1.86,
          j ? -0.41 : -0.58,
          a.turn,
        );
        box(strip, a.x, a.y + 0.123, a.z, 0.12, 0.045, 1.44, 0, a.turn);
      }
    }
  const lamps = lights.children.filter((o) => o.isSprite);
  for (const lamp of lamps) lamp.userData.intensity = lamp.material.opacity;
  const previous = s.visibility;
  s.visibility = (camera, inside) => {
    previous(camera, inside);
    // Tone down nearby lamps so the first-person camera keeps detail in the canopy.
    for (const sprite of lamps) {
      const d = camera.position.distanceTo(sprite.position);
      sprite.material.opacity =
        sprite.userData.intensity *
        (0.16 + 0.84 * T.MathUtils.smoothstep(d, 22, 153));
    }
  };
}
function stage(s, event) {
  const { cyl, brass, frame, neon, ring, box, shine, motions } = s;
  const gold = neon(0xffc276),
    light = neon(0xfff5bc),
    red = neon(0xfe5d3a);
  cyl(frame, 0, 1, 0, 17, 2);
  cyl(gold, 0, 2.15, 0, 17, 0.32);
  cyl(0x281629, 0, 2.38, 0, 16.9, 0.22);
  for (const r of [4, 10, 15]) ring(gold, 0, 2.51, 0, r);
  for (const sign of [-1, 1]) {
    box(frame, sign * 34, 1.12, 0, 38, 2.24, 5);
    for (const j of [-1, 1])
      box(gold, sign * 34, 2.31, j * 2.43, 38, 0.12, 0.14);
    cyl(frame, sign * 54, 1.13, 0, 5, 2.3);
    ring(red, sign * 54, 2.38, 0, 4.7);
  }
  const chart = texture(1024, 384, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#1f0a22");
    g.addColorStop(0.77, "#96312c");
    g.addColorStop(1, "#ffbb56");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let j = 0; j < 160; j++) {
      c.fillStyle = "#fbc66899";
      c.beginPath();
      c.arc((j * 391) % w, (j * j * 27) % h, j % 6, 0, tau);
      c.fill();
    }
    c.textAlign = "center";
    c.shadowBlur = 18;
    c.shadowColor = "#ffcc96";
    c.fillStyle = "#fff4d1";
    c.font = "bold 124px Georgia";
    c.fillText(
      event.title?.startsWith("Ajay")
        ? "AJAY – ATUL"
        : (event.title || "ÉVENTRA").toUpperCase(),
      512,
      195,
      944,
    );
    c.font = "42px Arial";
    c.fillText("L I V E    •    M U M B A I", 512, 288);
  });
  chart.wrapS = T.RepeatWrapping;
  chart.repeat.x = 4;
  const drum = new T.Mesh(
    new T.CylinderGeometry(11.1, 11.1, 6.6, 80, 1, true),
    new T.MeshBasicMaterial({ map: chart }),
  );
  drum.position.y = 15;
  s.scene.add(drum);
  for (const y of [11.4, 18.6, 19.45]) ring(gold, 0, y, 0, 11.2);
  for (let i = 0; i < 16; i++) {
    const a = (i * tau) / 16,
      x = Math.sin(a),
      z = Math.cos(a);
    if (i % 4 === 2)
      for (const j of [-0.29, 0.29])
        cyl(brass, x * 10 + j, 7, z * 10, 0.19, 9.3);
    box(light, x * 13, 2.9, z * 13, 0.66, 0.55, 0.73, 0, a);
    shine(x * 13, 3.3, z * 13, 8);
    box(frame, x * 17, 3.1, z * 17, 2.19, 1.74, 1.22, 0, a);
    if (i % 2) continue;
    const beam = new T.Mesh(
      new T.CylinderGeometry(3.6, 0.12, 43, 12, 1, true),
      new T.MeshBasicMaterial({
        color: i % 4 ? 0xff8b38 : 0xffebb5,
        opacity: 0.102,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    s.scene.add(beam);
    const sweep = (t) => {
      const angle = 0.62 + 0.19 * Math.sin(t * 0.68 + a);
      beam.quaternion.setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        new T.Vector3(
          x * Math.sin(angle),
          Math.cos(angle),
          z * Math.sin(angle),
        ),
      );
      beam.position
        .set(13 * x, 3, 13 * z)
        .addScaledVector(
          new T.Vector3(0, 1, 0).applyQuaternion(beam.quaternion),
          21.5,
        );
    };
    sweep(0);
    motions.push(sweep);
  }
  motions.push((t) => (drum.rotation.y = 0.13 * Math.sin(0.4 * t)));
}
export function stadium(s, event) {
  const { scene } = s;
  scene.background = new T.Color(0x111223);
  scene.fog = new T.FogExp2(0x26192d, 0.0006);
  const sky = texture(16, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    for (const [k, col] of [
      [0, "#060921"],
      [0.33, "#0e173b"],
      [0.448, "#39366b"],
      [0.489, "#d78b81"],
      [0.51, "#fdcb9c"],
      [1, "#100b17"],
    ])
      g.addColorStop(k, col);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  const dome = new T.Mesh(
    new T.SphereGeometry(1900, 48, 32),
    new T.MeshBasicMaterial({ map: sky, side: T.BackSide, fog: false }),
  );
  scene.add(dome);
  const cityMap = city(true);
  cityMap.wrapS = cityMap.wrapT = T.MirroredRepeatWrapping;
  cityMap.repeat.set(5, 5);
  cityMap.needsUpdate = true;
  s.art(cityMap, 0, -3.2, 0, 3600, 3600, -pi / 2, 0, true);
  s.art(city(), 0, -2.1, 0, 800, 800, -pi / 2, 0, true);
  s.art(turf(), 0, 0.02, 0, 216, 172, -pi / 2, 0, true);
  createBowl(s);
  seating(s);
  floodlights(s);
  stage(s, event);
  scene.add(new T.HemisphereLight(0xfff2e3, 0x91879f, 0.67));
}
