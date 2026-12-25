import { studio } from "./scenery";
import { club, exhibition, courtyard, pottery } from "./rooms";
import { hall, dance, festival } from "./halls";
import { stadium } from "./stadium";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

// Batch repeated architecture and upholstery into a few GPU draws, even in a 500-seat room.
export function buildTheatre(scene, room, event, render) {
  const {
    span,
    depth,
    chairs,
    rows,
    rise,
    pitch,
    side,
    spacing,
    arena,
    lounge,
    accent,
  } = room;
  const half = span / 2;
  const height = Math.max(7.5, span * 0.41, rows * rise + 4);
  const back = depth + 4.3;
  const screenWidth = Math.min(span * 0.64, 16);
  const screenHeight = screenWidth * 0.51;
  const stage = new THREE.Vector3(0, 1.05 + screenHeight * 0.5, -3.05);

  const groups = new Map();
  const materials = new Map();
  let disposed = false;
  const solid = new THREE.BoxGeometry();
  const cushion = new RoundedBoxGeometry(
    1,
    1,
    1,
    chairs.length > 120 ? 1 : 2,
    0.16,
  );
  const basic = (color) =>
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
  // Small repeatable textures add detail without downloading material assets.
  function grain(brushed = false) {
    const bytes = new Uint8Array(128 * 128 * 4);
    for (let y = 0; y < 128; y++)
      for (let x = 0; x < 128; x++) {
        const value = brushed
          ? 155 + Math.round(30 * Math.sin(y * 2.71) + 8 * Math.sin(x * 0.3))
          : 165 + Math.round(17 * Math.sin(x * 2.7) * Math.cos(y * 2.3));
        const i = (y * 128 + x) * 4;
        bytes[i] = bytes[i + 1] = bytes[i + 2] = value;
        bytes[i + 3] = 255;
      }
    const texture = new THREE.DataTexture(bytes, 128, 128);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(3, 3);
    texture.needsUpdate = true;
    return texture;
  }
  const weave = grain(),
    brush = grain(true);
  const brass = new THREE.MeshStandardMaterial({
    color: 0xdeaa68,
    metalness: 0.65,
    roughnessMap: brush,
    bumpMap: brush,
    bumpScale: 0.008,
    roughness: 0.32,
  });
  const led = basic(arena ? 0xb3f7ff : 0xffce88);
  const carpet = new THREE.MeshStandardMaterial({
    color: arena ? 0x35404a : 0x362731,
    roughness: 0.94,
  });
  const panel = new THREE.MeshStandardMaterial({
    color: arena ? 0x16203a : lounge ? 0x4a3026 : 0x3b2830,
    roughness: 0.82,
  });
  const frame = new THREE.MeshStandardMaterial({
    color: 0x17151e,
    roughness: 0.55,
  });
  const wood = new THREE.MeshStandardMaterial({
    color: 0x69412f,
    roughness: 0.52,
  });
  function instance(
    material,
    position,
    scale,
    rotation = [0, 0, 0],
    geometry = solid,
  ) {
    const key = material.uuid + geometry.uuid;
    if (!groups.has(key)) groups.set(key, { geometry, material, matrices: [] });
    const matrix = new THREE.Matrix4().compose(
      new THREE.Vector3(...position),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation, "YXZ")),
      new THREE.Vector3(...scale),
    );
    groups.get(key).matrices.push(matrix);
  }
  function add(geometry, material, x, y, z) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    return mesh;
  }
  function flat(hex) {
    if (!materials.has(hex)) materials.set(hex, basic(hex));
    return materials.get(hex);
  }
  // Soft light pools and contact shadows are transparent radial textures.
  function falloff() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d");
    const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [stop, alpha] of [
      [0, 1],
      [0.16, 0.62],
      [0.45, 0.2],
      [0.8, 0.035],
      [1, 0],
    ])
      gradient.addColorStop(stop, "rgba(255,255,255," + alpha + ")");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(canvas);
  }
  const glow = falloff();
  const glowMat = new THREE.SpriteMaterial({
    map: glow,
    color: arena ? 0x87eaff : 0xffb55c,
    opacity: 0.75,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  function bulb(x, y, z, size) {
    const sprite = new THREE.Sprite(glowMat);
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(size);
    scene.add(sprite);
  }
  const disc = new THREE.PlaneGeometry();
  const shadow = new THREE.MeshBasicMaterial({
    color: 0x000000,
    map: glow,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const lightPool = new THREE.MeshBasicMaterial({
    color: arena ? 0x4cbdff : 0xffaa61,
    map: glow,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ambient = new THREE.HemisphereLight(0xffebe1, 0x765363, 0.98);
  const rim = new THREE.DirectionalLight(arena ? 0x9ce4ff : 0xffdcaa, 2.1);
  rim.position.set(-5, 9, -8);
  const front = new THREE.DirectionalLight(0xb1caff, 0.85);
  front.position.set(5, 5, 8);
  scene.add(ambient, rim, front);
  const wash = new THREE.PointLight(arena ? 0x80b9ff : 0xffaf6a, 65, 17, 1.8);
  wash.position.set(0, 4, -0.2);
  scene.add(wash);
  scene.background = new THREE.Color(arena ? 0x151e36 : 0x150f18);
  scene.fog = new THREE.FogExp2(arena ? 0x18233c : 0x22141c, 0.009);
  const decor = studio(scene, room, {
    brass,
    glow,
    shadow,
    lightPool,
    frame,
    wood,
    led,
  });
  let venueVisibility = () => {};
  if (arena) {
    instance(carpet, [0, -0.21, depth / 2], [span, 0.35, depth + 8.5]);
    // Finish the back row with a walkway, low rail and recessed gold trim.
    const landing = (rows - 1) * rise;
    const rearEdge = back - 0.35;
    instance(
      carpet,
      [0, landing / 2 - 0.05, rearEdge - 0.82],
      [span - 0.25, landing + 0.08, 1.65],
    );
    instance(
      panel,
      [0, landing / 2 + 0.04, rearEdge],
      [span - 0.15, landing + 0.55, 0.12],
    );
    for (const h of [0.15, 0.32]) {
      instance(brass, [0, landing + h, rearEdge], [span - 0.1, 0.04, 0.17]);
    }
    instance(
      led,
      [0, landing + 0.19, rearEdge + 0.07],
      [span - 0.35, 0.023, 0.018],
    );
    for (let i = -5; i <= 5; i++) {
      instance(
        brass,
        [(i * (span - 0.35)) / 10, landing + 0.48, rearEdge],
        [0.05, 0.34, 0.05],
      );
    }
    instance(brass, [0, landing + 0.65, rearEdge], [span - 0.3, 0.06, 0.075]);
    // Build a stepped floor with small lights along both sides of each aisle.
    const aisle = side ? (room.width / 2 - side) * spacing + 0.675 : 0;
    const aisles = side ? [-aisle, aisle] : [-half + 1.05, half - 1.05];
    for (let r = 0; r < rows; r++) {
      const y = r * rise,
        z = 3.2 + r * pitch;
      for (let c = 0; c < room.width; c++) {
        const ref = chairs[c];
        if (!ref) break;
        const x = ref.x;
        instance(
          carpet,
          [x, y / 2 - 0.04, ref.z + r * pitch],
          [spacing + 0.004, y + 0.08, pitch + 0.01],
        );
        instance(
          wood,
          [x, y - 0.065, ref.z + (r - 0.5) * pitch],
          [spacing, 0.13, 0.025],
        );
      }
      for (const x of aisles) {
        const center = z - ((x * x) / span) * (arena ? 0.38 : 0.15);
        instance(
          carpet,
          [x, y / 2 - 0.05, center],
          [1.38, y + 0.1, pitch + 0.01],
        );
        instance(
          flat(0xb37d48),
          [x, y + 0.005, center - pitch * 0.46],
          [1.31, 0.015, 0.04],
        );
        for (const edge of [-0.57, 0.57]) {
          instance(
            led,
            [x + edge, y + 0.027, center - 0.35],
            [0.045, 0.035, 0.42],
          );
        }
      }
    }
    // The upstage screen shows the actual event image. Keep its aspect ratio.
    instance(frame, [0, 0.33, -2.3], [span - 0.3, 0.78, 5.7]);
    instance(arena ? frame : wood, [0, 0.75, -2.3], [span - 0.3, 0.09, 5.75]);
    instance(led, [0, 0.68, 0.584], [span - 0.4, 0.046, 0.032]);
    instance(panel, [0, height / 2, -4.05], [span, height, 0.25]);
    instance(
      brass,
      [0, stage.y, -3.24],
      [screenWidth + 0.32, screenHeight + 0.32, 0.22],
    );
    instance(
      frame,
      [0, stage.y, -3.1],
      [screenWidth + 0.18, screenHeight + 0.18, 0.08],
    );
    const screenMat = basic(0xffffff);
    const screen = add(
      new THREE.PlaneGeometry(screenWidth, screenHeight),
      screenMat,
      0,
      stage.y,
      stage.z,
    );
    screen.visible = false;
    const loader = new THREE.TextureLoader();
    function artwork(src) {
      loader.load(
        src,
        (texture) => {
          if (disposed) {
            texture.dispose();
            return;
          }
          const ratio =
            texture.image.width /
            texture.image.height /
            (screenWidth / screenHeight);
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.repeat.set(Math.min(1, 1 / ratio), Math.min(1, ratio));
          texture.offset.set(
            (1 - texture.repeat.x) / 2,
            (1 - texture.repeat.y) / 2,
          );
          screenMat.map = texture;
          screenMat.needsUpdate = true;
          screen.visible = true;
          render();
        },
        undefined,
        () => {
          if (!disposed && src !== "/programme/orchestra.jpg")
            artwork("/programme/orchestra.jpg");
        },
      );
    }
    artwork(event.photo || "/programme/orchestra.jpg");
    // Velvet folds, side speakers and bands of warm metal frame the stage.
    const velvet = new THREE.MeshStandardMaterial({
      color: arena ? 0x243245 : 0x821932,
      roughness: 0.78,
      side: THREE.DoubleSide,
    });
    const foldWidth = (span - screenWidth) / 2 - 0.4;
    for (const sign of [-1, 1]) {
      const curtain = new THREE.PlaneGeometry(foldWidth, height, 90, 10);
      const positions = curtain.attributes.position;
      for (let i = 0; i < positions.count; i++) {
        const u = positions.getX(i) / foldWidth + 0.5;
        const v = positions.getY(i) / height + 0.5;
        positions.setZ(i, Math.sin(u * Math.PI * 14) * (0.14 + 0.1 * v));
        positions.setX(
          i,
          positions.getX(i) + sign * 0.28 * Math.sin(v * Math.PI),
        );
      }
      curtain.computeVertexNormals();
      if (!arena)
        add(curtain, velvet, sign * (half - foldWidth / 2), height / 2, -2.86);
      else {
        curtain.dispose();
        // Two banks of neon fins and a cross-braced lighting rig flank the festival screen.
        for (let i = 0; i < 9; i++) {
          const x = sign * (half - 0.55 - ((foldWidth - 0.7) * i) / 9);
          const h = height * (0.35 + 0.54 * (0.5 + 0.5 * Math.cos(i * 0.84)));
          instance(
            flat(i % 3 === 0 ? 0xff4988 : 0x5defff),
            [x, 1 + h / 2, -3.49],
            [0.105, h, 0.085],
          );
          instance(
            flat(0x2b3860),
            [x + 0.15 * sign, 1 + h / 2, -3.54],
            [0.2, h, 0.07],
          );
        }
        for (const h of [height - 0.22, height - 0.73]) {
          instance(frame, [(sign * span) / 4, h, -1.87], [half, 0.12, 0.2]);
        }
        for (let i = 0; i < 24; i++) {
          instance(
            frame,
            [(sign * (i + 0.5) * half) / 24, height - 0.47, -1.87],
            [0.08, Math.hypot(0.52, half / 24), 0.12],
            [0, 0, (i % 2 ? 1 : -1) * Math.atan2(half / 24, 0.52)],
          );
        }
      }
      const x = sign * (screenWidth * 0.5 + 0.88);
      for (let j = 0; j < 4; j++)
        instance(
          frame,
          [x, 1.15 + 0.52 * j, -1.72],
          [0.74, 0.48, 0.64],
          [-0.05, sign * -0.12, 0],
          cushion,
        );
      for (let j = 0; j < 3; j++)
        instance(
          brass,
          [sign * (half - 0.7 - j * 0.12), height / 2, -2.35],
          [0.045, height, 0.06],
        );
    }
    for (let i = 0; i < 9; i++) {
      const x = span * (i - 4) * 0.095;
      instance(
        frame,
        [x, height - 0.7, -2],
        [0.42, 0.45, 0.44],
        [0.4, 0, 0],
        cushion,
      );
      instance(led, [x, height - 0.82, -1.77], [0.26, 0.18, 0.04]);
      bulb(x, height - 0.85, -1.67, 1.9);
      instance(
        lightPool,
        [x, 0.805, -0.98],
        [span * 0.33, 3.6, 1],
        [-Math.PI / 2, 0, 0],
        disc,
      );
    }
    // Directional light cones are brightest at the lamp and fade towards the floor.
    const beamGeo = new THREE.CylinderGeometry(0.075, 1.35, 1, 32, 1, true);
    const beamMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader:
        "varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 vUv; void main(){gl_FragColor=vec4(1.,.75,.44,.075*pow(vUv.y,2.));}",
    });
    for (const i of [-3, -1, 1, 3]) {
      const top = new THREE.Vector3(span * i * 0.095, height - 0.85, -1.65);
      const base = new THREE.Vector3(span * i * 0.135, 0.8, -0.38);
      const beam = add(beamGeo, beamMat, 0, 0, 0);
      beam.position.lerpVectors(top, base, 0.5);
      beam.scale.y = top.distanceTo(base);
      beam.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        top.sub(base).normalize(),
      );
    }
    // Panels and sconces enclose the room. Hide the near wall for the aerial camera.
    const walls = [];
    for (const sign of [-1, 1]) {
      const group = new THREE.Group();
      scene.add(group);
      walls.push(group);
      const wallHeight = arena ? height * 0.42 : height;
      const count = Math.max(4, Math.ceil((back + 4) / 3.4)),
        size = (back + 4) / count;
      function wallPart(geometry, material, x, y, z, sx, sy, sz) {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(x, y, z);
        mesh.scale.set(sx, sy, sz);
        group.add(mesh);
        return mesh;
      }
      if (arena) {
        // The upper decks step outwards, leaving the open sky visible from the seats.
        const edge = sign * half;
        for (let tier = 0; tier < 4; tier++) {
          const x = edge + sign * (tier * 0.87 + 0.48),
            y = wallHeight + tier * 1.32;
          wallPart(solid, frame, x, y, (back - 4) / 2, 1, 1.42, back + 4);
          wallPart(
            solid,
            flat(tier % 2 === 0 ? 0x43cbf5 : 0xd73b80),
            x - sign * 0.54,
            y + 0.26,
            (back - 4) / 2,
            0.08,
            0.082,
            back + 4,
          );
          wallPart(
            solid,
            panel,
            x - sign * 0.53,
            y + 0.51,
            (back - 4) / 2,
            0.18,
            0.31,
            back + 4,
          );
        }
        for (let i = 0; i < 4; i++) {
          const z = -1 + ((back + 2) * i) / 4,
            x = edge + sign * 3.4;
          wallPart(solid, frame, x, height - 0.78, z, 0.16, 4.6, 0.2);
          wallPart(solid, frame, x, height + 1.2, z, 0.32, 1.25, 2.6);
          for (let j = -2; j <= 2; j++) {
            for (let k = 0; k < 2; k++)
              wallPart(
                solid,
                led,
                x - sign * 0.19,
                height + 0.95 + k * 0.49,
                z + j * 0.48,
                0.07,
                0.33,
                0.36,
              );
          }
          const light = new THREE.Sprite(glowMat);
          light.position.set(x - sign * 0.36, height + 1.15, z);
          light.scale.set(6.1, 6.1, 1);
          group.add(light);
        }
      }
      for (let i = 0; i < count; i++) {
        const z = -4 + (i + 0.5) * size;
        wallPart(
          solid,
          panel,
          sign * half,
          wallHeight / 2,
          z,
          0.2,
          wallHeight,
          size - 0.032,
        );
        wallPart(
          solid,
          brass,
          sign * (half - 0.11),
          wallHeight / 2,
          z - size * 0.49,
          0.075,
          wallHeight,
          0.034,
        );
        const center = wallHeight * 0.68;
        wallPart(
          disc,
          lightPool,
          sign * (half - 0.115),
          center,
          z,
          size * 1.26,
          5.9,
          1,
        ).rotation.y = (-sign * Math.PI) / 2;
        wallPart(
          solid,
          brass,
          sign * (half - 0.18),
          center,
          z,
          0.21,
          1.34,
          0.28,
        );
        wallPart(solid, led, sign * (half - 0.31), center, z, 0.08, 1.16, 0.12);
      }
      for (const y of [0.33, wallHeight - 0.19, wallHeight - 0.45])
        wallPart(
          solid,
          brass,
          sign * (half - 0.11),
          y,
          (back - 4) / 2,
          0.12,
          0.06,
          back + 4,
        );
    }
    const rear = add(solid, panel, 0, height / 2, back);
    rear.scale.set(span, height, 0.3);
    for (let i = -4; i <= 4; i++) {
      const lamp = new THREE.Mesh(solid, led);
      lamp.scale.set(0.003, 1.38 / height, 0.18);
      lamp.position.set(
        i * 0.105,
        (landing + 1.8 - height / 2) / height,
        -0.59,
      );
      rear.add(lamp);
      const light = new THREE.Sprite(glowMat);
      light.position.copy(lamp.position);
      light.position.z = -1;
      light.scale.set(2.7 / span, 4 / height, 1);
      rear.add(light);
    }
    const ceiling = add(solid, frame, 0, height + 0.13, depth / 2);
    ceiling.scale.set(span, 0.2, depth + 12);
    const canopy = new THREE.Group();
    scene.add(canopy);
    for (let i = 0; i < 6; i++) {
      const strip = new THREE.Mesh(solid, flat(0xffd092));
      strip.scale.set(span * 0.8, 0.03, 0.055);
      strip.position.set(0, height - 0.04, i * (back / 6));
      canopy.add(strip);
    }
    if (arena) {
      const points = [];
      for (let i = 0; i < 1300; i++) {
        const a = i * 2.39996,
          b = Math.acos((i + 0.5) / 1300);
        points.push(
          65 * Math.sin(b) * Math.cos(a),
          65 * Math.cos(b),
          65 * Math.sin(b) * Math.sin(a),
        );
      }
      const stars = new THREE.Points(
        new THREE.BufferGeometry().setAttribute(
          "position",
          new THREE.Float32BufferAttribute(points, 3),
        ),
        new THREE.PointsMaterial({ size: 0.11, color: 0xffe5ba }),
      );
      scene.add(stars);
    }
    venueVisibility = (camera, inside) => {
      walls[0].visible = inside || camera.position.x > -half;
      walls[1].visible = inside || camera.position.x < half;
      rear.visible = inside || camera.position.z < back;
      canopy.visible = ceiling.visible = inside && !arena;
    };
    festival(decor);
  } else {
    stage.set(...room.stage);
    const build =
      {
        stadium,
        pottery,
        courtyard,
        jazz: club,
        comedy: club,
        acoustic: club,
        gallery: exhibition,
        dance,
      }[room.type] || hall;
    build(decor, event);
  }
  decor.finish();
  // Each seat has a tilted shell, upholstered back and cushion, arms and a brass inset.
  const fabric = new THREE.MeshPhysicalMaterial({
    roughness: 0.86,
    metalness: 0,
    sheen: 0.65,
    sheenColor: new THREE.Color(0xe4b9bb),
    sheenRoughness: 0.8,
    bumpMap: weave,
    bumpScale: 0.012,
  });
  const shell = new THREE.MeshStandardMaterial({ roughness: 0.65 });
  const hitMat = basic(0xffffff);
  hitMat.visible = false;
  const button = new THREE.SphereGeometry(1, 8, 6);
  const base = new THREE.Matrix4(),
    offset = new THREE.Matrix4();
  const parts = [],
    layouts = [];
  function arrange(set, transform) {
    chairs.forEach((seat, i) => {
      base.makeRotationY(seat.turn);
      if (seat.scale) base.scale(new THREE.Vector3(seat.scale, 1, 1));
      base.setPosition(seat.x, seat.y, seat.z);
      set.setMatrixAt(i, new THREE.Matrix4().multiplyMatrices(base, transform));
    });
    set.count = chairs.length;
    set.instanceMatrix.needsUpdate = true;
    set.boundingSphere = null;
  }
  function reseat(next) {
    Object.assign(room, {
      block: next.block,
      tier: next.tier,
      rows: next.rows,
    });
    chairs.splice(0, chairs.length, ...next.chairs);
    decor.activate(room.block);
    for (const [mesh, transform] of layouts) arrange(mesh, transform);
  }
  function seats(geo, mat, x, y, z, w, h, d, tilt = 0, tint = 0) {
    const set = new THREE.InstancedMesh(
      geo,
      mat,
      room.stadium ? 500 : chairs.length,
    );
    offset.compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, 0, 0)),
      new THREE.Vector3(w, h, d),
    );
    arrange(set, offset);
    if (room.stadium) layouts.push([set, offset.clone()]);
    if (tint) parts.push({ set, tint });
    scene.add(set);
    return set;
  }
  const seam = new THREE.MeshStandardMaterial({
    color: 0x7c4950,
    roughness: 0.95,
  });
  if (room.tableSize || room.type === "pottery") {
    const disk = new THREE.CylinderGeometry(0.5, 0.5, 1, 28);
    const stool = room.type === "pottery";
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        seats(
          solid,
          wood,
          0.23 * a,
          0.27,
          0.22 * b,
          0.059,
          0.52,
          0.057,
          0.11 * b,
        );
        seats(
          solid,
          brass,
          0.23 * a,
          0.074,
          0.245 * b,
          0.066,
          0.12,
          0.066,
          0.11 * b,
        );
      }
    seats(disk, brass, 0, 0.48, 0, 0.75, 0.058, 0.75);
    seats(disk, fabric, 0, 0.57, 0, 0.74, 0.14, 0.74, 0, 1);
    if (!stool) {
      for (const a of [-1, 1])
        seats(solid, brass, 0.258 * a, 0.81, 0.265, 0.035, 0.65, 0.039, 0.15);
      seats(cushion, fabric, 0, 1.05, 0.31, 0.77, 0.37, 0.125, 0.15, 1);
      seats(cushion, brass, 0, 1.24, 0.345, 0.74, 0.024, 0.123, 0.15);
    }
  } else if (
    room.type === "stadium" ||
    room.type === "conference" ||
    room.type === "dance"
  ) {
    seats(solid, frame, 0, 0.26, 0, 0.15, 0.52, 0.17);
    seats(solid, frame, 0, 0.05, 0, 0.55, 0.07, 0.5);
    seats(cushion, shell, 0, 0.53, 0, 0.76, 0.15, 0.76, 0, 1);
    seats(cushion, shell, 0, 0.86, 0.32, 0.76, 0.78, 0.14, 0.12, 0.85);
    seats(solid, brass, 0, 1.14, 0.435, 0.22, 0.058, 0.016, 0.12);
  } else if (chairs.length) {
    for (const sign of [-1, 1]) {
      seats(
        cushion,
        seam,
        sign * 0.338,
        0.91,
        0.067,
        0.012,
        0.72,
        0.012,
        0.105,
      );
      seats(
        cushion,
        seam,
        sign * 0.33,
        0.686,
        -0.12,
        0.012,
        0.009,
        0.61,
        -0.045,
      );
    }
    seats(cushion, frame, 0, 0.26, 0, 0.68, 0.47, 0.68);
    seats(cushion, shell, 0, 0.85, 0.32, 0.88, 1.13, 0.25, 0.105, 0.56);
    seats(cushion, fabric, 0, 0.9, 0.195, 0.78, 0.93, 0.23, 0.105, 1);
    seats(cushion, fabric, 0, 0.58, -0.12, 0.77, 0.21, 0.78, -0.045, 1);
    seats(cushion, fabric, 0, 1.255, 0.237, 0.76, 0.26, 0.27, 0.12, 1.12);
    seats(cushion, fabric, 0, 1.11, 0.46, 0.77, 0.48, 0.062, 0.1, 0.9);
    seats(solid, brass, 0, 1.365, 0.493, 0.49, 0.018, 0.012, 0.1);
    for (const sign of [-1, 1]) {
      seats(cushion, frame, sign * 0.427, 0.48, -0.06, 0.124, 0.65, 0.87);
      seats(
        cushion,
        shell,
        sign * 0.427,
        0.835,
        -0.06,
        0.136,
        0.102,
        0.85,
        0,
        0.7,
      );
      seats(button, brass, sign * 0.427, 0.89, -0.345, 0.046, 0.009, 0.046);
    }
  }
  seats(disc, shadow, 0, 0.023, 0, 1.75, 1.5, 1, -Math.PI / 2);
  // A workshop station can be picked via the stool or the wheel in front of it.
  const hit =
    room.type === "pottery"
      ? seats(solid, hitMat, 0, 0.52, -0.48, 1.08, 1.08, 1.95)
      : seats(solid, hitMat, 0, 0.72, 0, 0.97, 1.46, 1.08);
  for (const { geometry, material, matrices } of groups.values()) {
    const set = new THREE.InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((matrix, i) => set.setMatrixAt(i, matrix));
    scene.add(set);
  }
  const halo = new THREE.MeshBasicMaterial({
    color: 0xffd990,
    transparent: true,
    opacity: 0.98,
  });
  const ring = new THREE.TorusGeometry(0.31, 0.029, 8, 34);
  const markers = new THREE.Group();
  scene.add(markers);
  let previous = null;
  const pulses = new Map();
  function tick(time, reduced) {
    if (!reduced) for (const motion of decor.motions) motion(time * 0.001);
    let active = false;
    for (const marker of markers.children) {
      const start = pulses.get(marker.userData.number);
      const elapsed = time - start;
      if (start !== undefined && elapsed < 850 && !reduced) {
        marker.scale.setScalar(1 + 0.33 * Math.sin((Math.PI * elapsed) / 850));
        active = true;
      } else {
        marker.scale.setScalar(1);
        pulses.delete(marker.userData.number);
      }
    }
    return active;
  }
  function paint(map, focused, hovered, row) {
    if (room.stadium) decor.highlight(hovered < 0 ? -hovered - 1 : -1);
    const booked = new Set(map.booked),
      held = new Set(map.held),
      chosen = new Set(map.seats);
    if (previous)
      for (const number of chosen)
        if (!previous.has(number)) pulses.set(number, performance.now());
    previous = chosen;
    for (const number of pulses.keys())
      if (!chosen.has(number)) pulses.delete(number);
    markers.clear();
    chairs.forEach(({ number, x, y, z, row: bank }, i) => {
      const selected = chosen.has(number);
      const baseColor = booked.has(number)
        ? 0x34343f
        : held.has(number)
          ? 0x796b6d
          : selected
            ? 0xffbb45
            : room.stadium && decor.mosaic(room.block, bank, chairs[i].col)
              ? 0xffe4b9
              : accent;
      const color = new THREE.Color(baseColor);
      if (room.stadium && !selected && !booked.has(number) && !held.has(number))
        color.multiplyScalar(0.74 + 0.16 * Math.sin(number * 5));
      if (row !== null && bank !== row && !selected) color.multiplyScalar(0.4);
      if (number === hovered || number === focused)
        color.lerp(new THREE.Color(0xffd490), 0.43);
      for (const { set, tint } of parts)
        set.setColorAt(i, color.clone().multiplyScalar(tint));
      if (selected || number === focused) {
        const marker = new THREE.Mesh(ring, halo);
        marker.rotation.x = -Math.PI / 2;
        marker.position.set(x, y + 1.55, z);
        marker.userData.number = number;
        if (selected) {
          const glow = new THREE.Sprite(glowMat);
          glow.scale.setScalar(2.3);
          marker.add(glow);
        }
        markers.add(marker);
      }
    });
    parts.forEach(({ set }) => {
      if (set.instanceColor) set.instanceColor.needsUpdate = true;
    });
  }
  function visibility(camera, inside, previewing) {
    // A marker floats at eye height. It must never obscure the view from the seat.
    markers.visible = !previewing;
    venueVisibility(camera, inside);
    decor.visibility(camera, inside);
  }
  function dispose() {
    disposed = true;
    const resources = new Set([
      weave,
      brush,
      seam,
      halo,
      ring,
      glow,
      solid,
      cushion,
      ...materials.values(),
    ]);
    scene.traverse((obj) => {
      if (obj.isInstancedMesh) obj.dispose();
      if (obj.geometry) resources.add(obj.geometry);
      if (obj.material) {
        resources.add(obj.material);
        if (obj.material.map) resources.add(obj.material.map);
      }
    });
    resources.forEach((item) => item.dispose());
  }
  return {
    stage,
    hit,
    targets: decor.targets,
    highlight: decor.highlight,
    reseat,
    paint,
    tick,
    visibility,
    dispose,
    animated: decor.motions.length > 0,
  };
}
