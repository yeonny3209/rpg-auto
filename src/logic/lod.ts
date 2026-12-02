/** 거리 기반 가시성(LOD): 안개가 완전히 덮는 거리(world.ts Fog far=70) + 카메라가 플레이어 뒤로 물러난 거리만큼 더한 뒤에는 그리지 않는다. */
export const FOG_FAR = 70;
export const CAM_MARGIN = 28;
export const CULL_DIST = FOG_FAR + CAM_MARGIN;
/** 히스테리시스: 켜진 건 CULL_DIST까지, 꺼진 건 CULL_DIST-6 안으로 들어와야 다시 켠다(경계에서 깜빡임 방지) */
export function lodVisible(dist: number, wasVisible: boolean): boolean {
  return dist < (wasVisible ? CULL_DIST : CULL_DIST - 6);
}
