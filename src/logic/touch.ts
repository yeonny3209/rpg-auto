// 터치 조작(M7-3): 가상 조이스틱 입력을 WASD 키 집합으로 바꾼다. 화면 위쪽이 앞(W).
export type MoveKey = "KeyW" | "KeyA" | "KeyS" | "KeyD";

/** dx, dy: 조이스틱 중심에서 손가락까지 화면 픽셀(아래·오른쪽이 +), radius: 최대 반경. 데드존 안이면 빈 배열 */
export function stickKeys(dx: number, dy: number, radius: number, deadzone = 0.28): MoveKey[] {
  const len = Math.hypot(dx, dy);
  if (!(radius > 0) || len < radius * deadzone) return [];
  const a = Math.atan2(dx, -dy); // 0 = 위(W), 시계 방향 +
  const sector = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8; // 0..7, 45도씩
  const table: MoveKey[][] = [["KeyW"], ["KeyW", "KeyD"], ["KeyD"], ["KeyS", "KeyD"], ["KeyS"], ["KeyS", "KeyA"], ["KeyA"], ["KeyW", "KeyA"]];
  return table[sector];
}

/** 손가락 위치를 조이스틱 반경 안으로 눌러 담는다(그리기용) */
export function clampStick(dx: number, dy: number, radius: number): { x: number; y: number } {
  const len = Math.hypot(dx, dy);
  if (len <= radius || len === 0) return { x: dx, y: dy };
  return { x: (dx / len) * radius, y: (dy / len) * radius };
}

/** 터치 기기 판별: 거친 포인터(손가락)가 주 입력이거나 ?touch가 있을 때 */
export function wantsTouchUi(coarse: boolean, search: string): boolean {
  const p = new URLSearchParams(search);
  if (p.has("notouch")) return false;
  return coarse || p.has("touch");
}
