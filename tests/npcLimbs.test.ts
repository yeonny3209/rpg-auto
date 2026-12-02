import { describe, it, expect } from "vitest";
import { makeNpcMesh } from "../src/game/actors";

describe("NPC/주민 팔다리 묶음", () => {
  for (const id of ["farmer", "villager", "smith", "priest", "captain", "merchant"]) {
    it(`${id}: 다리 2·팔 2 묶음, 각각 부품이 있다`, () => {
      const root = makeNpcMesh("#887766", "", id);
      const legs: any[] = [], arms: any[] = [];
      root.traverse((o) => { if (o.userData.walkLeg) legs.push(o); if (o.userData.idleArm) arms.push(o); });
      expect(legs.length).toBe(2);
      expect(arms.length).toBe(2);
      for (const l of [...legs, ...arms]) expect(l.children.length).toBeGreaterThanOrEqual(3);
    });
  }
});
