import { describe, it, expect } from "vitest";
import * as THREE from "three";
import { makeHero } from "../src/game/heroModel";

const visibleMeshes = (root: THREE.Object3D) => { let n = 0; root.traverse((o) => { if ((o as THREE.Mesh).isMesh) { let v = true, p: THREE.Object3D | null = o; while (p) { if (!p.visible) v = false; p = p.parent; } if (v) n++; } }); return n; };

describe("주인공 모델", () => {
  it("기준 구조(팔다리 피벗·검)를 유지한다", () => {
    const h = makeHero();
    expect(h.limbs.legL.position.y).toBeCloseTo(0.84); expect(h.limbs.armL.position.y).toBeCloseTo(1.5);
    expect(h.sword.position.y).toBeCloseTo(1.0);
  });
  it("직업마다 보이는 부품이 달라 서로 다른 외형이다", () => {
    const h = makeHero(); const counts: Record<string, number> = {};
    for (const id of ["vanguard", "tracker", "igniter"]) { h.look(id); counts[id] = visibleMeshes(h.root); }
    h.look(null); counts.none = visibleMeshes(h.root);
    expect(new Set(Object.values(counts)).size).toBe(4);
    for (const c of Object.values(counts)) expect(c).toBeGreaterThan(60); // 세밀한 모델(부품 수)
  });
  it("직업을 바꾸면 이전 직업 부품이 숨겨진다", () => {
    const h = makeHero(); h.look("vanguard"); const a = visibleMeshes(h.root); h.look("igniter"); h.look("vanguard");
    expect(visibleMeshes(h.root)).toBe(a);
  });
  it("점화술사는 검 대신 지팡이를 든다", () => {
    const h = makeHero(); h.look("igniter");
    const swordVisible = h.sword.children.filter((c) => c.visible).length; // 지팡이 그룹 1개만
    expect(swordVisible).toBe(1);
  });
});

describe("주인공 생동감(tick)", () => {
  it("눈 깜빡임: 주기적으로 눈이 거의 감기고 다시 열린다", () => {
    const h = makeHero(); const eye = h.root.children.find((c) => (c as THREE.Mesh).isMesh && Math.abs(c.position.y - 1.81) < 1e-6) as THREE.Mesh;
    h.tick(0.05, 0); const closed = eye.scale.y; h.tick(1, 0); const open = eye.scale.y;
    expect(closed).toBeLessThan(open * 0.2); h.tick(1.0, 0); expect(eye.scale.y).toBeCloseTo(open);
  });
  it("망토는 걸을 때 더 크게 나부낀다", () => {
    const h = makeHero(); const cape = h.root.children.find((c) => c.position.z < -0.26 && c.position.y > 0.9 && c.position.y < 1.1) as THREE.Object3D;
    h.tick(0.3, 0); const idle = Math.abs(cape.rotation.x - 0.08);
    h.tick(0.3, 1); expect(Math.abs(cape.rotation.x - 0.08)).toBeGreaterThan(idle);
  });
});
