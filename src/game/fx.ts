import * as THREE from "three";
import { heightAt } from "../logic/terrain";

// 파편 파티클 + 화면 흔들림 + 히트스톱
interface Particle { mesh: THREE.Mesh; vel: THREE.Vector3; life: number; max: number }


/** 무기 궤적: 매 프레임 날의 아래·위 두 점을 받아 이어 붙인 리본. 오래된 쪽부터 어두워져 사라진다(가산 혼합이라 어두움=투명). */
export class Trail {
  readonly mesh: THREE.Mesh;
  private geo = new THREE.BufferGeometry();
  private pos: Float32Array;
  private col: Float32Array;
  private samples: { b: THREE.Vector3; t: THREE.Vector3; age: number }[] = [];
  private mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
  readonly color = new THREE.Color("#ffffff");
  life = 0.22;
  constructor(scene: THREE.Scene, private max = 40) {
    this.pos = new Float32Array(max * 2 * 3);
    this.col = new Float32Array(max * 2 * 3);
    const idx: number[] = [];
    for (let i = 0; i < max - 1; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
    this.geo.setIndex(idx);
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("color", new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.name = "trail";
    scene.add(this.mesh);
  }
  /** 같은 위치가 거듭 들어와도(히트스톱) 새로 쌓지 않고 머리 표본의 나이만 되돌린다 */
  push(base: THREE.Vector3, tip: THREE.Vector3) {
    const head = this.samples[0];
    if (head && head.b.distanceToSquared(base) + head.t.distanceToSquared(tip) < 1e-6) { head.age = 0; return; }
    this.samples.unshift({ b: base.clone(), t: tip.clone(), age: 0 });
    if (this.samples.length > this.max) this.samples.pop();
  }
  clear() { this.samples.length = 0; this.mesh.visible = false; }
  update(dt: number) {
    for (const s of this.samples) s.age += dt;
    while (this.samples.length && this.samples[this.samples.length - 1].age > this.life) this.samples.pop();
    const n = this.samples.length;
    if (n < 2) { this.mesh.visible = false; return; }
    this.mesh.visible = true;
    for (let i = 0; i < n; i++) {
      const s = this.samples[i];
      const f = Math.pow(Math.max(0, 1 - s.age / this.life), 1.3);
      const o = i * 6;
      this.pos[o] = s.b.x; this.pos[o + 1] = s.b.y; this.pos[o + 2] = s.b.z;
      this.pos[o + 3] = s.t.x; this.pos[o + 4] = s.t.y; this.pos[o + 5] = s.t.z;
      const lo = f * 0.22, hi = f; // 안쪽(손잡이 쪽)은 옅게, 바깥 끝은 환하게
      this.col[o] = this.color.r * lo; this.col[o + 1] = this.color.g * lo; this.col[o + 2] = this.color.b * lo;
      this.col[o + 3] = this.color.r * hi; this.col[o + 4] = this.color.g * hi; this.col[o + 5] = this.color.b * hi;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
    this.geo.setDrawRange(0, (n - 1) * 6);
  }
}

export class Fx {
  private particles: Particle[] = [];
  private geo = new THREE.TetrahedronGeometry(0.09, 0);
  private mats = new Map<string, THREE.MeshStandardMaterial>();
  private slashes: { mesh: THREE.Mesh; life: number; max: number; grow: number }[] = [];
  private pops: { mesh: THREE.Mesh; life: number; max: number; update: (k: number) => void }[] = [];
  private trails: Trail[] = [];
  shake = 0;
  hitstop = 0;
  /** 카메라 연출: 시야각 확대(도), 앞으로 밀어 넣기(m), 기울이기(라디안, 부호=방향). 모두 빠르게 원래대로 돌아온다. */
  fov = 0; push = 0; roll = 0;
  /** 슬로 모션: 남은 시간과 시간 배율 */
  slowT = 0; slowScale = 1;

  constructor(private scene: THREE.Scene) {}

  private mat(color: string) {
    let m = this.mats.get(color);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.5, transparent: true });
      this.mats.set(color, m);
    }
    return m;
  }

  burst(pos: THREE.Vector3, color: string, count: number, speed = 4) {
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(this.geo, this.mat(color));
      mesh.position.copy(pos);
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.8 + 0.4, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.5 + Math.random()));
      this.scene.add(mesh);
      const max = 0.5 + Math.random() * 0.4;
      this.particles.push({ mesh, vel: v, life: max, max });
    }
  }

  /** 공격 궤적: 바닥과 평행한 부채꼴 호가 순간 번쩍이고 사라진다. look으로 직업별 굵기·색을 정한다. */
  slash(pos: THREE.Vector3, facing: number, range: number, arcDeg: number, look: { color: string; thick: number; life: number }, heavy: boolean) {
    const arc = (arcDeg * Math.PI) / 180, c = facing - Math.PI / 2;
    const outer = range, inner = Math.max(0.2, range * (1 - look.thick * (heavy ? 1.25 : 1)));
    const geo = new THREE.RingGeometry(inner, outer, 20, 1, c - arc / 2, arc);
    const mat = new THREE.MeshBasicMaterial({ color: look.color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos.x, pos.y + 0.95, pos.z);
    this.scene.add(mesh);
    this.slashes.push({ mesh, life: look.life, max: look.life, grow: heavy ? 0.25 : 0.12 });
  }

  /** 퍼지는 고리: 광역 스킬·버프 연출. radius에서 시작해 grow배까지 커지며 사라진다. */
  ring(pos: THREE.Vector3, radius: number, color: string, grow = 1.5, life = 0.35) {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(radius * 0.82, radius, 36), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos.x, pos.y + 0.12, pos.z);
    this.scene.add(mesh);
    this.slashes.push({ mesh, life, max: life, grow: grow - 1 });
  }

  /** 무기 궤적 리본 하나를 만들어 등록한다(매 프레임 update가 갱신) */
  makeTrail(): Trail { const t = new Trail(this.scene); this.trails.push(t); return t; }

  /** 빛줄기: from→to를 잇는 가는 기둥이 순식간에 번쩍이고 가늘어지며 사라진다(원거리 스킬) */
  beam(from: THREE.Vector3, to: THREE.Vector3, color: string, width = 0.12, life = 0.22) {
    const dir = to.clone().sub(from), len = dir.length();
    if (len < 0.01) return;
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 1 });
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(width, width, 1, 8, 1, true), mat);
    mesh.position.copy(from).addScaledVector(dir, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    mesh.scale.set(1, len, 1);
    this.scene.add(mesh);
    this.pops.push({ mesh, life, max: life, update: (k) => { mesh.scale.x = mesh.scale.z = Math.max(0.01, 1 - k); mat.opacity = 1 - k * k; } });
  }

  /** 카메라 연출을 한 번 건다(이미 더 큰 값이 남아 있으면 유지) */
  kick(o: { fov?: number; push?: number; roll?: number }) {
    if (o.fov) this.fov = Math.max(this.fov, o.fov);
    if (o.push) this.push = Math.max(this.push, o.push);
    if (o.roll && Math.abs(o.roll) > Math.abs(this.roll)) this.roll = o.roll;
  }
  /** 잠깐 느리게(마무리 일격의 여운) */
  slowFor(t: number, scale: number) { if (t > this.slowT) { this.slowT = t; this.slowScale = scale; } }

  addShake(a: number) { this.shake = Math.max(this.shake, a); }
  addHitstop(t: number) { this.hitstop = Math.max(this.hitstop, t); }

  update(dt: number) {
    this.shake = Math.max(0, this.shake - dt * 2.5);
    const decay = (v: number, rate: number) => (Math.abs(v) < 1e-3 ? 0 : v * Math.exp(-dt * rate));
    this.fov = decay(this.fov, 9); this.push = decay(this.push, 8); this.roll = decay(this.roll, 10);
    for (const t of this.trails) t.update(dt);
    for (let i = this.pops.length - 1; i >= 0; i--) {
      const p = this.pops[i];
      p.life -= dt;
      p.update(Math.min(1, 1 - p.life / p.max));
      if (p.life <= 0) { this.scene.remove(p.mesh); p.mesh.geometry.dispose(); (p.mesh.material as THREE.Material).dispose(); this.pops.splice(i, 1); }
    }
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const sl = this.slashes[i];
      sl.life -= dt;
      const k = 1 - sl.life / sl.max;
      (sl.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 * (1 - k));
      sl.mesh.scale.setScalar(1 + k * sl.grow);
      if (sl.life <= 0) { this.scene.remove(sl.mesh); sl.mesh.geometry.dispose(); (sl.mesh.material as THREE.Material).dispose(); this.slashes.splice(i, 1); }
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.vel.y -= 12 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const gy = heightAt(p.mesh.position.x, p.mesh.position.z) + 0.05;
      if (p.mesh.position.y < gy) { p.mesh.position.y = gy; p.vel.multiplyScalar(0.5); p.vel.y = Math.abs(p.vel.y) * 0.3; }
      p.mesh.rotation.x += dt * 8;
      p.mesh.scale.setScalar(Math.max(0.01, p.life / p.max));
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
  }

  applyShake(cam: THREE.Camera) {
    if (this.shake <= 0) return;
    const s = this.shake * this.shake;
    cam.position.x += (Math.random() - 0.5) * s;
    cam.position.y += (Math.random() - 0.5) * s;
  }
}
