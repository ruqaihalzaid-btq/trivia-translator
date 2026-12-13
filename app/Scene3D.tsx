"use client";

import { useEffect, useRef } from "react";

export type Mood = "home" | "loading" | "error" | "play" | "done";
/** A one-off reaction. `n` changes each time so the same kind can fire twice in a row. */
export type Pulse = { kind: "right" | "wrong" | "next" | null; n: number };

type Api = { setMood(m: Mood): void; pulse(kind: NonNullable<Pulse["kind"]>): void; dispose(): void };

/**
 * A full-page WebGL backdrop of glazed 8-point star tiles floating in 3D, in the page's
 * lapis, turquoise and saffron. It reacts to the quiz: a swirl while loading, a bright jump
 * for a right answer, a shudder for a wrong one, and a burst at the final score.
 * Three.js loads after the page, so the quiz never waits for it; without WebGL it shows nothing.
 */
export default function Scene3D({ mood, pulse }: { mood: Mood; pulse: Pulse }) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<Api | null>(null);
  const moodRef = useRef(mood);
  moodRef.current = mood;

  useEffect(() => {
    let cancelled = false;
    import("three").then((THREE) => {
      if (cancelled || !host.current) return;
      try {
        api.current = build(THREE, host.current, moodRef.current);
      } catch {
        // No WebGL: the page works the same without the backdrop.
      }
    });
    return () => {
      cancelled = true;
      api.current?.dispose();
      api.current = null;
    };
  }, []);

  useEffect(() => api.current?.setMood(mood), [mood]);
  useEffect(() => {
    if (pulse.kind) api.current?.pulse(pulse.kind);
  }, [pulse]);

  return <div ref={host} className="scene3d" aria-hidden="true" />;
}

function build(THREE: typeof import("three"), el: HTMLDivElement, initialMood: Mood): Api {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const dark = matchMedia("(prefers-color-scheme: dark)");

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  el.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 0, 18);

  scene.add(new THREE.HemisphereLight(0xffffff, 0x223355, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(5, 8, 10);
  scene.add(key);
  const rim = new THREE.PointLight(0x3fd0dc, 30, 40);
  rim.position.set(-8, -4, 6);
  scene.add(rim);

  // An 8-point star: two squares, one turned 45°, traced as a single 16-point outline.
  const star = new THREE.Shape();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + Math.PI / 16;
    const r = i % 2 === 0 ? 1 : 0.76;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) star.moveTo(x, y);
    else star.lineTo(x, y);
  }
  star.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.28, 0, Math.PI * 2, true);
  const ringStar = star.clone();
  ringStar.holes.push(hole);

  const extrude = { depth: 0.22, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 3, curveSegments: 16 };
  const geoms = [new THREE.ExtrudeGeometry(star, extrude), new THREE.ExtrudeGeometry(ringStar, extrude)];
  geoms.forEach((g) => g.center());

  const palette = [0x1f4fbf, 0x2a63e0, 0x0e9aa7, 0x3fd0dc, 0xf2a516, 0xf6f8fc];
  const mats = palette.map(
    (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.28, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.15 }),
  );
  const good = new THREE.Color(0x3ccf8e);
  const bad = new THREE.Color(0xff6b78);

  type Tile = {
    mesh: InstanceType<typeof THREE.Mesh>;
    home: InstanceType<typeof THREE.Vector3>;
    spin: InstanceType<typeof THREE.Vector3>;
    phase: number;
    size: number;
    base: InstanceType<typeof THREE.Color>;
  };
  const tiles: Tile[] = [];
  const count = innerWidth < 600 ? 14 : 24;
  for (let i = 0; i < count; i++) {
    const mat = mats[i % mats.length].clone();
    const mesh = new THREE.Mesh(geoms[i % 3 === 0 ? 1 : 0], mat);
    // Spread tiles on a wide shell, keeping the middle (where the card sits) mostly clear.
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const radius = 7 + Math.random() * 5;
    const home = new THREE.Vector3(Math.cos(angle) * radius * 1.3, Math.sin(angle) * radius * 0.8, -4 - Math.random() * 10);
    const size = 0.6 + Math.random() * 1.1;
    mesh.position.copy(home);
    mesh.scale.setScalar(size);
    mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    scene.add(mesh);
    tiles.push({
      mesh,
      home,
      size,
      phase: Math.random() * Math.PI * 2,
      spin: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.6),
      base: mat.color.clone(),
    });
  }

  let mood = initialMood;
  let speed = 1; // eased toward the mood's target
  let swirl = 0; // 0..1, how much the tiles orbit (loading)
  let flash = 0; // 0..1, colour flash strength
  let flashColor = good;
  let jump = 0; // 0..1, outward burst
  let shake = 0; // 0..1, camera shudder
  const pointer = { x: 0, y: 0 };

  function onPointer(e: PointerEvent) {
    pointer.x = (e.clientX / innerWidth) * 2 - 1;
    pointer.y = (e.clientY / innerHeight) * 2 - 1;
  }
  addEventListener("pointermove", onPointer, { passive: true });

  function resize() {
    const w = innerWidth;
    const h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w < 600 ? 60 : 45;
    camera.updateProjectionMatrix();
  }
  resize();
  addEventListener("resize", resize);

  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  function applyTheme() {
    renderer.toneMappingExposure = dark.matches ? 0.85 : 1.15;
  }
  applyTheme();
  dark.addEventListener("change", applyTheme);

  const clock = new THREE.Clock();
  let time = 0;
  let raf = 0;
  const tmp = new THREE.Color();

  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    const still = reduce.matches;
    const target = still ? 0.15 : mood === "loading" ? 4 : mood === "done" ? 2 : mood === "error" ? 0.4 : 1;
    speed += (target - speed) * Math.min(1, dt * 2);
    swirl += ((mood === "loading" && !still ? 1 : 0) - swirl) * Math.min(1, dt * 1.5);
    time += dt * speed;
    flash = Math.max(0, flash - dt * 1.4);
    jump = Math.max(0, jump - dt * 1.6);
    shake = Math.max(0, shake - dt * 2.5);

    for (const t of tiles) {
      const m = t.mesh;
      const bob = Math.sin(time * 0.8 + t.phase) * 0.5;
      const orbit = swirl * time * 0.6;
      const c = Math.cos(orbit);
      const s = Math.sin(orbit);
      const burst = 1 + jump * 0.35;
      m.position.set(
        (t.home.x * c - t.home.y * s) * burst,
        (t.home.x * s + t.home.y * c) * burst + bob,
        t.home.z + jump * 2,
      );
      m.rotation.x += t.spin.x * dt * speed;
      m.rotation.y += t.spin.y * dt * speed + (jump > 0 && !still ? jump * dt * 6 : 0);
      m.rotation.z += t.spin.z * dt * speed;
      m.scale.setScalar(t.size * (1 + jump * 0.25));
      const mat = m.material as InstanceType<typeof THREE.MeshPhysicalMaterial>;
      mat.color.copy(t.base).lerp(tmp.copy(flashColor), flash * 0.7);
      mat.emissive.copy(flashColor).multiplyScalar(flash * 0.35);
    }

    const sx = still ? 0 : (Math.random() - 0.5) * shake * 0.6;
    const sy = still ? 0 : (Math.random() - 0.5) * shake * 0.6;
    camera.position.x += (pointer.x * 1.5 - camera.position.x) * Math.min(1, dt * 2) + sx;
    camera.position.y += (-pointer.y * 1.0 - camera.position.y) * Math.min(1, dt * 2) + sy;
    camera.lookAt(0, 0, -6);
    renderer.render(scene, camera);
  }
  frame();

  return {
    setMood(m) {
      if (m === "done" && mood !== "done") {
        jump = 1;
        flash = 0.8;
        flashColor = new THREE.Color(0xf2a516);
      }
      mood = m;
    },
    pulse(kind) {
      if (kind === "right") {
        flashColor = good;
        flash = 1;
        jump = 1;
      } else if (kind === "wrong") {
        flashColor = bad;
        flash = 1;
        shake = 1;
      } else {
        jump = Math.max(jump, 0.4);
      }
    },
    dispose() {
      cancelAnimationFrame(raf);
      removeEventListener("pointermove", onPointer);
      removeEventListener("resize", resize);
      dark.removeEventListener("change", applyTheme);
      geoms.forEach((g) => g.dispose());
      tiles.forEach((t) => (t.mesh.material as InstanceType<typeof THREE.Material>).dispose());
      mats.forEach((m) => m.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
