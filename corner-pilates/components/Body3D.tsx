"use client";

// Ölçülere göre şekillenen stilize 3D beden modeli.
// t = 0 → ilk ölçüm, t = 1 → son ölçüm. Değişimler gözle görülsün diye EXAG kat abartılır.
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

export type Body = {
  chest?: number | null; waist?: number | null; hip?: number | null; basen?: number | null;
  armR?: number | null; armL?: number | null; thighR?: number | null; thighL?: number | null;
};
type Key = keyof Body;
const DEF: Required<{ [K in Key]: number }> = { chest: 92, waist: 74, hip: 100, basen: 96, armR: 29, armL: 29, thighR: 56, thighL: 56 };
const LABEL: Record<Key, string> = { chest: "Göğüs", waist: "Bel", hip: "Kalça", basen: "Basen", armR: "Sağ Kol", armL: "Sol Kol", thighR: "Sağ Bacak", thighL: "Sol Bacak" };
const EXAG = 3;
const TAU = Math.PI * 2;
const TX = 1.18, TZ = 0.78; // gövde kesiti elips

export function Body3D({ before, after, tRef, height = 165, className = "" }: { before: Body; after: Body; tRef: React.MutableRefObject<number>; height?: number; className?: string }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current!;
    const W = () => el.clientWidth, H = () => el.clientHeight;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.setSize(W(), H());
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, W() / H(), 0.1, 50);
    camera.position.set(1.4, 1.2, 3.9);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0.76, 0);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = 2.2;
    controls.maxDistance = 6;
    controls.minPolarAngle = 0.5;
    controls.maxPolarAngle = 1.75;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 1.4;

    scene.add(new THREE.HemisphereLight(0xfff6ea, 0xb8a894, 1.3));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(2, 3.5, 2.5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -1; key.shadow.camera.right = 1; key.shadow.camera.top = 2; key.shadow.camera.bottom = -0.2;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xffc9a8, 1.6);
    rim.position.set(-2.5, 2, -2.5);
    scene.add(rim);

    // Zemin: kaide + yumuşak gölge
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.06, 64), new THREE.MeshStandardMaterial({ color: 0x24211d, roughness: 0.4, metalness: 0.2 }));
    pedestal.position.y = -0.03;
    pedestal.receiveShadow = true;
    scene.add(pedestal);
    const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.008, 8, 96), new THREE.MeshBasicMaterial({ color: 0xa85d3f }));
    glowRing.rotation.x = Math.PI / 2;
    glowRing.position.y = 0.002;
    scene.add(glowRing);

    const S = height / 165; // boy ölçeği
    const root = new THREE.Group();
    root.scale.setScalar(S);
    scene.add(root);

    const skin = new THREE.MeshPhysicalMaterial({ color: 0xead6c3, roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.4, sheen: 0.6, sheenColor: new THREE.Color(0xffe1cc) });
    const ghostMat = new THREE.MeshBasicMaterial({ color: 0xe7a07e, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.BackSide });
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xa85d3f, emissive: 0xa85d3f, emissiveIntensity: 0.9, roughness: 0.3 });

    const val = (b: Body, k: Key) => (b[k] ?? before[k] ?? after[k] ?? DEF[k]) as number;
    // gösterim yarıçapı (m): çevre/2π, değişim EXAG kat
    const R = (k: Key, t: number) => {
      const c0 = val(before, k), c1 = val(after, k);
      const c = c0 + (c1 - c0) * t;
      const shown = c0 * (1 + EXAG * (c / c0 - 1));
      return shown / TAU / 100;
    };

    const lathe = (pts: [number, number][]) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y)), 72);
    const torsoPts = (t: number): [number, number][] => {
      const ch = R("chest", t), wa = R("waist", t), hi = R("hip", t), ba = R("basen", t);
      return [[0.001, 0.78], [hi * 0.88, 0.8], [hi, 0.87], [ba, 0.94], [wa * 1.02, 0.99], [wa, 1.03], [(wa + ch) / 2, 1.12], [ch, 1.2], [ch * 0.95, 1.27], [ch * 0.82, 1.33], [ch * 0.5, 1.38], [0.06, 1.41], [0.001, 1.42]];
    };
    const legPts = (r: number): [number, number][] => [[0.001, 0.02], [0.036, 0.05], [0.05, 0.2], [0.058, 0.32], [0.046, 0.46], [r * 0.82, 0.6], [r, 0.72], [r * 0.97, 0.8], [0.001, 0.83]];
    const armPts = (r: number): [number, number][] => [[0.001, -0.64], [0.028, -0.6], [0.036, -0.48], [0.042, -0.38], [0.036, -0.32], [r * 0.9, -0.22], [r, -0.14], [r * 0.95, -0.06], [0.045, 0], [0.001, 0.02]];

    type Part = { mesh: THREE.Mesh; build: (t: number) => THREE.BufferGeometry };
    const parts: Part[] = [];
    const mk = (build: (t: number) => THREE.BufferGeometry, parent: THREE.Object3D, sx = 1, sz = 1) => {
      const mesh = new THREE.Mesh(build(0), skin);
      mesh.scale.set(sx, 1, sz);
      mesh.castShadow = true;
      parent.add(mesh);
      // hayalet (ilk hal)
      const ghost = new THREE.Mesh(build(0), ghostMat);
      ghost.scale.set(sx * 1.002, 1, sz * 1.002);
      parent.add(ghost);
      parts.push({ mesh, build });
      return { mesh, ghost };
    };

    // gövde
    mk((t) => lathe(torsoPts(t)), root, TX, TZ);
    // boyun + baş
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.058, 0.1, 32), skin);
    neck.position.y = 1.44; neck.castShadow = true; root.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 48, 32), skin);
    head.scale.set(0.92, 1.12, 1); head.position.y = 1.58; head.castShadow = true; root.add(head);
    // bacaklar
    const legX = () => R("hip", 0) * TX * 0.46;
    const legs: Record<string, THREE.Group> = {};
    (["thighR", "thighL"] as const).forEach((k, i) => {
      const g = new THREE.Group();
      g.position.x = (i === 0 ? -1 : 1) * legX();
      root.add(g);
      legs[k] = g;
      mk((t) => lathe(legPts(R(k, t))), g, 1, 0.92);
    });
    // kollar
    const arms: Record<string, THREE.Group> = {};
    (["armR", "armL"] as const).forEach((k, i) => {
      const sgn = i === 0 ? -1 : 1;
      const g = new THREE.Group();
      g.position.set(sgn * (R("chest", 0) * TX + 0.045), 1.33, 0);
      g.rotation.z = sgn * 0.17;
      root.add(g);
      arms[k] = g;
      mk((t) => lathe(armPts(R(k, t))), g);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.038, 24, 16), skin);
      hand.scale.set(0.8, 1.3, 0.55); hand.position.y = -0.66; g.add(hand);
    });

    // ölçü halkaları
    type Ring = { k: Key; mesh: THREE.Mesh; parent: THREE.Object3D; y: number; sx: number; sz: number; side: number; dy: number; label: HTMLDivElement };
    const rings: Ring[] = [];
    const addRing = (k: Key, parent: THREE.Object3D, y: number, sx: number, sz: number, side: number, dy = 0) => {
      const c0 = before[k], c1 = after[k];
      if (c0 == null || c1 == null) return;
      const mesh = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 10, 96), ringMat);
      mesh.rotation.x = Math.PI / 2;
      mesh.position.y = y;
      parent.add(mesh);
      const label = document.createElement("div");
      label.className = "b3d-label";
      el.appendChild(label);
      rings.push({ k, mesh, parent, y, sx, sz, side, dy, label });
    };
    addRing("chest", root, 1.2, TX, TZ, 1);
    addRing("waist", root, 1.03, TX, TZ, -1);
    addRing("basen", root, 0.94, TX, TZ, 1);
    addRing("hip", root, 0.87, TX, TZ, -1);
    addRing("thighR", legs.thighR, 0.7, 1, 0.92, -1);
    addRing("thighL", legs.thighL, 0.7, 1, 0.92, 1);
    addRing("armR", arms.armR, -0.15, 1, 1, -1, -1);
    addRing("armL", arms.armL, -0.15, 1, 1, 1, -1);

    let lastT = -1;
    const rebuild = (t: number) => {
      for (const p of parts) {
        p.mesh.geometry.dispose();
        p.mesh.geometry = p.build(t);
      }
      for (const r of rings) {
        const rad = R(r.k, t) * 1.04 + 0.004;
        r.mesh.scale.set(rad * r.sx, rad * r.sz, 1);
      }
      lastT = t;
    };
    rebuild(0);

    const v = new THREE.Vector3();
    let raf = 0;
    const clock = new THREE.Timer();
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const t = Math.max(0, Math.min(1, tRef.current));
      if (Math.abs(t - lastT) > 0.002) rebuild(t);
      clock.update();
      const time = clock.getElapsed();
      ringMat.emissiveIntensity = 0.7 + Math.sin(time * 3) * 0.3;
      controls.update();
      renderer.render(scene, camera);
      // etiketler
      for (const r of rings) {
        const rad = R(r.k, t);
        r.mesh.getWorldPosition(v);
        v.x += r.side * (rad * r.sx * S + 0.03);
        v.project(camera);
        const x = (v.x * 0.5 + 0.5) * W(), y = (-v.y * 0.5 + 0.5) * H();
        const c0 = before[r.k] as number, c1 = after[r.k] as number;
        const d = (c1 - c0) * t;
        const compact = W() < 520;
        r.label.classList.toggle("compact", compact);
        r.label.style.transform = `translate(${x}px, ${y + r.dy * (compact ? 26 : 34)}px) translate(${r.side > 0 ? "8px" : "calc(-100% - 8px)"}, -50%)`;
        r.label.style.opacity = v.z < 1 ? "1" : "0";
        r.label.innerHTML = `<span>${LABEL[r.k]}</span><b class="${d < -0.05 ? "down" : d > 0.05 ? "up" : ""}">${d > 0 ? "+" : d < 0 ? "−" : ""}${Math.abs(d).toFixed(1).replace(".", ",")} cm</b>`;
      }
    };
    loop();

    const ro = new ResizeObserver(() => {
      renderer.setSize(W(), H());
      camera.aspect = W() / H();
      camera.updateProjectionMatrix();
    });
    ro.observe(el);
    const stopSpin = () => (controls.autoRotate = false);
    renderer.domElement.addEventListener("pointerdown", stopSpin);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
      scene.traverse((o) => { if ((o as THREE.Mesh).geometry) (o as THREE.Mesh).geometry.dispose(); });
      el.innerHTML = "";
    };
  }, [before, after, tRef, height]);

  return <div ref={host} className={`relative overflow-hidden ${className}`} />;
}
