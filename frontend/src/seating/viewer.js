import * as THREE from "three";
import { eyePoint, roomFor, stadiumSeat } from "./layout";
import { buildTheatre } from "./theatre";

const clamp = THREE.MathUtils.clamp;
const v = (...args) => new THREE.Vector3(...args);
export function createViewer(canvas, room, event, callbacks) {
  const stadium = room.stadium;
  // Keep the bowl mounted while a new block loads. Never mutate React's copy.
  room = { ...room, chairs: [...room.chairs] };
  let closeUp = !!(stadium && callbacks.initialClose),
    visible = true,
    idleTimer,
    tour = null;
  const defaultYaw = stadium ? 0.56 : 0.12,
    defaultPitch = stadium ? 0.94 : room.custom ? 0.91 : 0.79;
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, stadium ? 1.5 : 1.8));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(46, 1, 0.07, 2300);
  const ray = new THREE.Raycaster();
  let animation,
    frame = 0,
    dead = false,
    started = false;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const theatre = buildTheatre(scene, room, event, invalidate);
  const { chairs, rows, span, rise, depth } = room;
  let zoom = 1,
    yaw = defaultYaw,
    pitch = defaultPitch,
    look = 0,
    tilt = 0,
    row = null,
    seat = null;
  let map, focus, hover;
  const target = v(0, rows * rise * 0.5, room.center);
  const pan = v();
  function invalidate() {
    if (!frame && !dead) frame = requestAnimationFrame(draw);
  }
  const lens = () =>
    seat
      ? camera.aspect < 1
        ? 83
        : stadium
          ? 74
          : 68
      : stadium && !closeUp
        ? 34
        : 46;
  const viewBlock = () => {
    const pos = stadiumSeat(room.block, 9.5, 12);
    return { pos, angle: pos.turn + Math.PI };
  };
  function draw(time) {
    frame = 0;
    if (tour) advanceTour(time);
    if (tour) theatre.highlight(tour.step === 1 ? room.block : -1);
    if (animation) {
      const t = clamp((time - animation.start) / animation.duration, 0, 1);
      const ease = t * t * t * (t * (t * 6 - 15) + 10);
      camera.fov = THREE.MathUtils.lerp(animation.fov, lens(), ease);
      camera.updateProjectionMatrix();
      // Lift on departure and land gently, without stopping above the backrests.
      // Scale long flights by distance. A straight linear zoom rushes the last few rows.
      const ratio = animation.travel;
      const travel =
        ratio === 1 ? ease : (Math.pow(ratio, ease) - 1) / (ratio - 1);
      camera.position.lerpVectors(animation.from, animation.to, travel);
      const peak = Math.max(animation.to.y, animation.from.y);
      const lift =
        animation.arc >= 2
          ? Math.max(
              animation.arc,
              (rows - 1) * rise + 2.8 - peak,
              stadium && peak < 50 ? 12 : 0,
            )
          : animation.arc;
      camera.position.y += 4 * travel * (1 - travel) * lift;
      if (animation.tracking) {
        // Keep the destination in the frame on a long flight out of a stand.
        const target = v().lerpVectors(
          animation.tracking,
          animation.aim,
          THREE.MathUtils.smootherstep(t, 0, 0.73),
        );
        camera.lookAt(target);
      } else {
        // Interpolate heading and elevation separately, so a half turn never rolls the horizon.
        const heading = animation.spin
          ? THREE.MathUtils.smootherstep(t, 0.32, 0.96)
          : ease;
        const pitch = THREE.MathUtils.lerp(
          animation.before.x,
          animation.after.x,
          ease,
        );
        camera.rotation.set(
          pitch - (animation.spin ? 0.22 * Math.sin(Math.PI * ease) : 0),
          animation.before.y + heading * animation.turn,
          0,
          "YXZ",
        );
      }
      if (t === 1) animation = null;
      else invalidate();
    }
    theatre.visibility(
      camera,
      !!seat && (!animation || camera.position.y < seat.y + 2.2),
      !!seat || !!animation,
    );
    if (theatre.tick(time, reduce.matches)) invalidate();
    renderer.render(scene, camera);
    clearTimeout(idleTimer);
    if (
      !frame &&
      visible &&
      !document.hidden &&
      theatre.animated &&
      !reduce.matches
    )
      idleTimer = setTimeout(invalidate, stadium ? 70 : 45);
    // Anchor the label to the chair even as the user moves the camera.
    const chair =
      focus &&
      !hover &&
      !seat &&
      !animation &&
      chairs.length > 0 &&
      chairs[focus - chairs[0].number];
    const point = chair && v(chair.x, chair.y + 1.55, chair.z).project(camera);
    callbacks.pin(
      point && point.z < 1 && point.y < 0.83 && Math.abs(point.x) < 0.95
        ? point
        : null,
    );
    canvas.dataset.moving = String(!!animation);
    if (!started) {
      started = true;
      callbacks.ready();
    }
  }
  function move(duration = 0, arc = 0, spin = false) {
    const eye = v(),
      aim = v();
    if (seat) {
      eye.set(...eyePoint(seat));
      const direction = (seat.aim ? v(...seat.aim) : theatre.stage.clone())
        .sub(eye)
        .normalize();
      const a = Math.atan2(direction.x, -direction.z) + look;
      const b = clamp(Math.asin(direction.y) + tilt, -1.12, 1.12);
      aim
        .copy(eye)
        .add(
          v(Math.sin(a) * Math.cos(b), Math.sin(b), -Math.cos(a) * Math.cos(b)),
        );
    } else {
      aim.copy(target);
      if (stadium && closeUp) {
        const { pos } = viewBlock();
        aim.set(pos.x, pos.y + 0.8, pos.z);
      }
      if (row !== null) {
        const first = chairs.find((c) => c.row === row);
        if (first) aim.set(0, first.y + 0.6, first.z);
      }
      // Stay above the back of a raked stand when orbiting behind it.
      const elevation =
        stadium && closeUp
          ? Math.max(pitch, 0.57 - 0.42 * Math.cos(yaw - viewBlock().angle))
          : pitch;
      const dir = v(
        Math.sin(yaw) * Math.cos(elevation),
        Math.sin(elevation),
        Math.cos(yaw) * Math.cos(elevation),
      );
      const right = v()
          .crossVectors(v(0, 1, 0), dir)
          .normalize(),
        up = v().crossVectors(dir, right);
      const tan = Math.tan((lens() * Math.PI) / 360);
      // Fit the entire seat bank and the screen for this viewport aspect ratio.
      let radius = 0;
      function include(point) {
        const delta = point.sub(aim);
        radius = Math.max(
          radius,
          delta.dot(dir) +
            Math.max(
              Math.abs(delta.dot(right)) / (tan * camera.aspect * 0.9),
              Math.abs(delta.dot(up)) / (tan * 0.83),
            ),
        );
      }
      if (stadium && !closeUp) {
        aim.set(0, 12, 0);
        radius = Math.max(195 / tan, 218 / (tan * camera.aspect));
      } else
        for (const chair of chairs) {
          if (row !== null && Math.abs(row - chair.row) > 1) continue;
          include(v(chair.x - 0.54, chair.y, chair.z - 0.51));
          include(v(chair.x + 0.54, chair.y + 1.45, chair.z + 0.48));
        }
      if (room.custom) {
        for (const x of [-0.45, 0.45])
          for (const z of [-0.46, 0.46]) include(v(x * span, 1.8, z * depth));
      } else if (row === null && !stadium)
        for (const sign of [-1, 1])
          include(v(sign * span * 0.32, 2 * theatre.stage.y - 0.6, -3));
      if (zoom > 1) aim.add(pan);
      eye.copy(aim).addScaledVector(dir, Math.max(4.4, radius / zoom));
    }
    const rotation = new THREE.Quaternion().setFromRotationMatrix(
      new THREE.Matrix4().lookAt(eye, aim, camera.up),
    );
    animation = null;
    if (duration && !reduce.matches) {
      canvas.dataset.moving = "true";
      const before = new THREE.Euler().setFromQuaternion(
        camera.quaternion,
        "YXZ",
      );
      const after = new THREE.Euler().setFromQuaternion(rotation, "YXZ");
      const track = stadium && !seat && arc > 1;
      const tracking = track
        ? camera.position
            .clone()
            .addScaledVector(
              camera.getWorldDirection(v()),
              Math.max(14, camera.position.distanceTo(aim)),
            )
        : null;
      animation = {
        start: performance.now(),
        duration,
        spin,
        travel:
          stadium && arc > 1
            ? clamp((eye.y + 12) / (camera.position.y + 12), 0.09, 11)
            : 1,
        fov: camera.fov,
        arc,
        from: camera.position.clone(),
        to: eye,
        before,
        after,
        tracking,
        aim,
        turn: Math.atan2(
          Math.sin(after.y - before.y),
          Math.cos(after.y - before.y),
        ),
      };
    } else {
      camera.fov = lens();
      camera.updateProjectionMatrix();
      camera.position.copy(eye);
      camera.quaternion.copy(rotation);
    }
    invalidate();
  }
  let width, height;
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h || (w === width && h === height)) return;
    width = w;
    height = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    if (tour) endTour();
    else move();
  }
  const visibilityObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) invalidate();
  });
  visibilityObserver.observe(canvas);
  document.addEventListener("visibilitychange", invalidate);
  reduce.addEventListener("change", invalidate);
  if (closeUp) {
    yaw = viewBlock().angle;
    pitch = 0.52;
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  if (!reduce.matches) {
    camera.position.multiplyScalar(1.08);
    camera.position.x += span * 0.07;
    move(950);
  }
  function paint() {
    if (map) theatre.paint(map, focus, hover, row);
    invalidate();
  }
  function pick(e) {
    if (tour || seat || animation) return null;
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new THREE.Vector2(
        ((e.clientX - box.left) / box.width) * 2 - 1,
        1 - (2 * (e.clientY - box.top)) / box.height,
      ),
      camera,
    );
    if (stadium && !closeUp) {
      const target = ray.intersectObjects(theatre.targets, false)[0];
      return target && target.object.userData.number <= map?.sections
        ? -target.object.userData.number
        : null;
    }
    const hit = ray.intersectObject(theatre.hit, false)[0];
    return hit ? chairs[hit.instanceId]?.number : null;
  }
  function highlight(event) {
    const number = event ? pick(event) : null;
    if (hover !== number) {
      hover = number;
      if (stadium && !closeUp) {
        theatre.highlight(number < 0 ? -number - 1 : -1);
        invalidate();
      } else paint();
    }
    callbacks.hover(number, event);
    canvas.style.cursor = number ? "pointer" : "grab";
  }
  const pointers = new Map();
  let dragged = false,
    origin,
    pinch;
  function distance() {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }
  function start(e) {
    if (e.button !== 0 || tour) return;
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.size === 1) {
      dragged = false;
      origin = { x: e.clientX, y: e.clientY };
    } else {
      dragged = true;
      pinch = distance();
    }
  }
  function drag(e) {
    const prev = pointers.get(e.pointerId);
    if (!prev) {
      if (e.pointerType === "mouse") highlight(e);
      return;
    }
    const dx = e.clientX - prev.x,
      dy = e.clientY - prev.y;
    prev.x = e.clientX;
    prev.y = e.clientY;
    if (!dragged && Math.hypot(prev.x - origin.x, prev.y - origin.y) < 5)
      return;
    dragged = true;
    highlight(null);
    if (pointers.size > 1) {
      const now = distance();
      if (!seat && pinch) zoom = clamp((zoom * now) / pinch, 0.78, 3.4);
      pinch = now;
    } else if (seat) {
      look -= dx * 0.006;
      tilt = clamp(tilt + dy * 0.005, -1.1, 1);
    } else if (zoom > 1.05 && (e.shiftKey || e.pointerType === "touch")) {
      // Once zoomed in, drag the map to reach seats along the outer aisles.
      const scale =
        (stadium && closeUp
          ? 50 / canvas.clientWidth
          : Math.max(span / canvas.clientWidth, depth / canvas.clientHeight)) /
        zoom;
      pan.x = clamp(
        pan.x - (dx * Math.cos(yaw) + dy * Math.sin(yaw)) * scale,
        -span * 0.47,
        span * 0.47,
      );
      pan.z = clamp(
        pan.z + (dx * Math.sin(yaw) - dy * Math.cos(yaw)) * scale,
        -depth * 0.45,
        depth * 0.45,
      );
      if (stadium && closeUp) {
        const angle = viewBlock().angle;
        pan.x = clamp(pan.x, -23, 23);
        pan.z = clamp(pan.z, -23, 23);
        pan.y =
          (-(pan.z * Math.cos(angle) + pan.x * Math.sin(angle)) *
            (room.tier ? 0.93 : 0.625)) /
          room.pitch;
      } else pan.y = (pan.z * rise) / room.pitch;
    } else {
      yaw -= dx * 0.006;
      pitch = clamp(pitch + dy * 0.005, 0.34, 1.46);
    }
    move();
  }
  function end(e) {
    if (!pointers.delete(e.pointerId)) return;
    if (!dragged && e.type === "pointerup" && !seat) {
      const n = pick(e);
      if (n < 0) callbacks.block(-n);
      else if (n) callbacks.focus(n);
    }
    highlight(null);
  }
  function blockView(value, duration = 1350) {
    closeUp = value;
    seat = null;
    yaw = value ? viewBlock().angle : defaultYaw;
    pitch = value ? 0.52 : defaultPitch;
    row = null;
    pan.set(0, 0, 0);
    zoom = tour && value ? 0.49 : 1;
    look = tilt = 0;
    paint();
    move(duration, 2.5);
  }
  // A read-only camera rehearsal. No hold request or seat selection is made.
  function startTour() {
    if (!stadium || tour || reduce.matches || !chairs.length) return;
    highlight(null);
    tour = { started: performance.now(), step: 0 };
    callbacks.touring(true);
    blockView(false, 780);
    invalidate();
  }
  function endTour() {
    tour = null;
    callbacks.touring(false);
    blockView(false, 0);
  }
  function advanceTour(time) {
    if (reduce.matches) return endTour();
    const elapsed = time - tour.started;
    if (elapsed >= 13900) return endTour();
    if (tour.step === 0 && elapsed >= 1900) {
      tour.step++;
      blockView(true, 1640);
    } else if (tour.step === 1 && elapsed >= 4720) {
      tour.step++;
      seat = chairs[Math.floor(chairs.length * 0.475)];
      move(1610, 2.5, true);
    } else if (tour.step === 2 && elapsed >= 6510) {
      tour.step++;
      look = 1.43;
      tilt = 0.09;
      move(1620);
    } else if (tour.step === 3 && elapsed >= 8270) {
      tour.step++;
      look = -0.38;
      tilt = 0.21;
      move(2050);
    } else if (tour.step === 4 && elapsed >= 10950) {
      tour.step++;
      blockView(false, 2210);
    }
    invalidate();
  }
  function reset() {
    if (stadium && !seat) return blockView(closeUp, 540);
    yaw = defaultYaw;
    pitch = defaultPitch;
    zoom = 1;
    look = tilt = 0;
    row = null;
    pan.set(0, 0, 0);
    paint();
    move(580);
  }
  function wheel(e) {
    if (tour) return;
    const horizontal = Math.abs(e.deltaX) > Math.abs(e.deltaY);
    if (
      !horizontal &&
      !e.ctrlKey &&
      (seat || document.activeElement !== canvas)
    )
      return;
    e.preventDefault();
    highlight(null);
    if (horizontal) {
      if (seat) look += e.deltaX * 0.005;
      else yaw += e.deltaX * 0.005;
    } else if (!seat) {
      zoom = clamp(
        zoom * Math.exp(-e.deltaY * (e.ctrlKey ? 0.007 : 0.0015)),
        0.78,
        3.4,
      );
    }
    move();
  }
  function key(e) {
    if (tour) return;
    if (!["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"].includes(e.key))
      return;
    e.preventDefault();
    highlight(null);
    const dx = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    const dy = e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0;
    if (seat) {
      look += dx * 0.22;
      tilt = clamp(tilt + dy * 0.15, -1, 1);
    } else {
      yaw += dx * 0.18;
      pitch = clamp(pitch + dy * 0.12, 0.34, 1.46);
    }
    move(210);
  }
  const listeners = {
    pointerdown: start,
    pointermove: drag,
    pointerup: end,
    pointercancel: end,
    pointerleave: () => highlight(null),
    wheel,
    keydown: key,
    lostpointercapture: end,
    webglcontextlost: callbacks.failed,
  };
  for (const [name, fn] of Object.entries(listeners))
    canvas.addEventListener(name, fn, { passive: false });
  return {
    update(data, number) {
      if (
        stadium &&
        (data.section !== room.block + 1 ||
          data.last - data.first + 1 !== chairs.length)
      ) {
        if (tour) endTour();
        theatre.reseat(roomFor(event, data));
        blockView(true);
      }
      map = data;
      focus = number;
      paint();
    },
    blockView,
    startTour,
    endTour,
    preview(number) {
      const adjacent =
        seat &&
        number &&
        Math.abs(number - seat.number) === 1 &&
        seat.row === chairs.find((c) => c.number === number)?.row;
      seat =
        (room.gallery
          ? room.views[number - 1]
          : chairs.find((c) => c.number === number)) || null;
      if (stadium && number && !closeUp) {
        closeUp = true;
        yaw = viewBlock().angle;
        pitch = 0.52;
        zoom = 1;
        pan.set(0, 0, 0);
      }
      look = tilt = 0;
      if (adjacent && !room.custom) move(620, 0.22);
      else move(1650, room.gallery ? 4.5 : 2.5, stadium && !!seat);
    },
    row(index) {
      row = index;
      pan.set(0, 0, 0);
      paint();
      zoom = 1;
      yaw = 0;
      pitch = 1.19;
      move(620);
    },
    zoom(factor) {
      zoom = clamp(zoom * factor, 0.78, 3.4);
      move(290);
    },
    reset,
    destroy() {
      dead = true;
      cancelAnimationFrame(frame);
      clearTimeout(idleTimer);
      visibilityObserver.disconnect();
      document.removeEventListener("visibilitychange", invalidate);
      reduce.removeEventListener("change", invalidate);
      observer.disconnect();
      for (const [name, fn] of Object.entries(listeners))
        canvas.removeEventListener(name, fn);
      theatre.dispose();
      renderer.dispose();
      if (!canvas.isConnected) renderer.forceContextLoss();
    },
  };
}
