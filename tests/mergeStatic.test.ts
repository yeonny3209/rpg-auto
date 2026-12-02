import { describe, it, expect } from "vitest";
import * as THREE from "three";
import { mergeStatic } from "../src/game/mergeStatic";

const tris = (o: THREE.Object3D) => { let t = 0; o.traverse((m: any) => { if (m.isMesh) { const g = m.geometry; t += (g.index ? g.index.count : g.attributes.position.count) / 3; } }); return t; };
const mk = (c: string, x: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: c })); m.position.set(x, 0, 0); return m; };

describe("정적 메시 병합", () => {
  it("같은 색 메시는 하나로 합쳐지고 삼각형 수·위치 범위가 같다", () => {
    const root = new THREE.Group(); root.position.set(10, 2, -3); root.rotation.y = 0.7;
    for (let i = 0; i < 6; i++) root.add(mk(i % 2 ? "#ff0000" : "#00ff00", i * 2));
    const before = tris(root), box0 = new THREE.Box3().setFromObject(root);
    const r = mergeStatic(root);
    expect(r.before).toBe(6); expect(r.after).toBe(2);
    expect(root.children.length).toBe(2);
    expect(tris(root)).toBe(before);
    const box1 = new THREE.Box3().setFromObject(root);
    expect(box1.min.distanceTo(box0.min)).toBeLessThan(1e-4); expect(box1.max.distanceTo(box0.max)).toBeLessThan(1e-4);
  });
  it("noMerge 표시한 메시(애니메이션 대상)는 그대로 둔다", () => {
    const root = new THREE.Group(); const a = mk("#ff0000", 0); a.userData.noMerge = true; root.add(a, mk("#ff0000", 3), mk("#ff0000", 5));
    mergeStatic(root);
    expect(root.children).toContain(a); expect(root.children.length).toBe(2);
  });
});

describe("움직이는 묶음 보존", () => {
  it("walkLeg/idleArm 묶음 안의 메시는 합치지 않는다", () => {
    const root = new THREE.Group(); const arm = new THREE.Group(); arm.userData.idleArm = 1; arm.add(mk("#ff0000", 1), mk("#ff0000", 2));
    root.add(arm, mk("#ff0000", 3), mk("#ff0000", 4));
    mergeStatic(root);
    expect(arm.children.length).toBe(2); expect(root.children.length).toBe(2); // arm + 합쳐진 1개
  });
});
