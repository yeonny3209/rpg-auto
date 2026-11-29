import * as THREE from "three";
import { heightAt } from "../logic/terrain";

// 파편 파티클 + 화면 흔들림 + 히트스톱
interface Particle { mesh: THREE.Mesh; vel: THREE.Vector3; life: number; max: number }

export class Fx {
  private particles: Particle[] = [];
  private geo = new THREE.TetrahedronGeometry(0.09, 0);
  private mats = new Map<string, THREE.MeshStandardMaterial>();
  private slashes: { mesh: THREE.Mesh; life: number; max: number; grow: number }[] = [];
  shake = 0;
  hitstop = 0;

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

  addShake(a: number) { this.shake = Math.max(this.shake, a); }
  addHitstop(t: number) { this.hitstop = Math.max(this.hitstop, t); }

  update(dt: number) {
    this.shake = Math.max(0, this.shake - dt * 2.5);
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
