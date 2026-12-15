import { describe, it, expect } from 'vitest';
import { chaseTarget, createCameraRig, fovForSpeed } from '../../src/game/camera-rig.js';

const RAD = Math.PI / 180;

function fakeCamera() {
  return {
    fov: 50, updated: 0, look: null,
    position: { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } },
    lookAt(x, y, z) { this.look = { x, y, z }; },
    updateProjectionMatrix() { this.updated++; },
  };
}

describe('chaseTarget', () => {
  it('sits 5.4 m behind and 1.8 m above a parked car, aiming 0.6 m up (camera C: the car fills about a quarter of the width)', () => {
    const { position, lookAt } = chaseTarget({ x: 3, z: 5, yaw: 0 }, { x: 0, z: 0 }, 0);
    expect(position.z).toBeLessThan(5);
    expect(Math.hypot(position.x - 3, position.z - 5)).toBeCloseTo(5.4, 9);
    expect(position.y).toBeCloseTo(1.8, 9);
    expect(lookAt.y).toBeCloseTo(0.6, 9);
    expect(position.x).toBeCloseTo(3, 9);
    expect(lookAt.z).toBeGreaterThan(position.z);
  });

  it('swings towards the direction of travel in a drift (between heading and velocity)', () => {
    const vel = { x: 10 * Math.sin(30 * RAD), z: 10 * Math.cos(30 * RAD) };
    const { position } = chaseTarget({ x: 0, z: 0, yaw: 0 }, vel, 30);
    const camYaw = Math.atan2(-position.x, -position.z) / RAD;   // retning fra kamera mod bil
    expect(camYaw).toBeGreaterThan(1);
    expect(camYaw).toBeLessThan(29);
  });

  it('stays straight behind the car when reversing – no side view', () => {
    for (const drift of [180, -180, 175, -175]) {
      const { position } = chaseTarget({ x: 0, z: 0, yaw: 0 }, { x: 0, z: -5 }, drift);
      expect(Math.abs(Math.atan2(-position.x, -position.z) / RAD)).toBeLessThan(3);
    }
  });

  it('does not jump when the slide angle wraps from +180° to −180° in a spin', () => {
    const pose = { x: 0, z: 0, yaw: 0 }, vel = { x: 0, z: -5 };
    const a = chaseTarget(pose, vel, 179.5).position, b = chaseTarget(pose, vel, -179.5).position;
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.2);
  });

  it('does not swing round to the side when the car spins', () => {
    const { position } = chaseTarget({ x: 0, z: 0, yaw: 0 }, { x: 0, z: -5 }, 180);
    const camYaw = Math.abs(Math.atan2(-position.x, -position.z) / RAD);
    expect(camYaw).toBeLessThan(45);
  });
});

describe('createCameraRig when reversing', () => {
  it('keeps the camera behind the car, also with a hint of sideways speed', () => {
    const cam = fakeCamera();
    const rig = createCameraRig(cam);
    rig.update(1 / 60, { x: 0, z: 0, yaw: 0 }, { x: 0.05, z: -8 }, 8);
    expect(Math.abs(cam.position.x)).toBeLessThan(0.5);
    expect(cam.position.z).toBeCloseTo(-5.4, 1);
  });
});

describe('fovForSpeed', () => {
  it('goes from 52° at rest to 62° at 160 km/h and no further', () => {
    expect(fovForSpeed(0)).toBe(52);
    expect(fovForSpeed(80 / 3.6)).toBeCloseTo(57, 9);
    expect(fovForSpeed(160 / 3.6)).toBe(62);
    expect(fovForSpeed(300 / 3.6)).toBe(62);
  });
});

describe('createCameraRig', () => {
  it('snaps to the chase position on the first update, then follows smoothly', () => {
    const cam = fakeCamera();
    const rig = createCameraRig(cam);
    expect(rig.mode).toBe('chase');
    rig.update(1 / 60, { x: 0, z: 0, yaw: 0 }, { x: 0, z: 0 }, 0);
    expect(cam.position.z).toBeCloseTo(-5.4, 9);
    rig.update(1 / 60, { x: 0, z: 10, yaw: 0 }, { x: 0, z: 0 }, 0);
    expect(cam.position.z).toBeGreaterThan(-5.4);
    expect(cam.position.z).toBeLessThan(10 - 5.4);
    expect(cam.fov).toBe(52);
    expect(cam.updated).toBeGreaterThan(0);
  });

  it('hood mode sits on the car and looks straight ahead', () => {
    const cam = fakeCamera();
    const rig = createCameraRig(cam);
    rig.mode = 'hood';
    rig.update(1 / 60, { x: 2, z: 2, yaw: 0 }, { x: 0, z: 0 }, 0);
    expect(Math.hypot(cam.position.x - 2, cam.position.z - 2)).toBeLessThan(2);
    expect(cam.position.y).toBeGreaterThan(0.8);
    expect(cam.look.z).toBeGreaterThan(cam.position.z + 5);
    expect(cam.look.x).toBeCloseTo(2, 9);
  });

  it('hood mode keeps a wider lens than the chase camera (60° at rest), for a sense of speed', () => {
    const cam = fakeCamera();
    const rig = createCameraRig(cam);
    rig.mode = 'hood';
    rig.update(1 / 60, { x: 0, z: 0, yaw: 0 }, { x: 0, z: 0 }, 0);
    expect(cam.fov).toBe(60);
  });
});
