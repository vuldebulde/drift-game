import { describe, it, expect } from 'vitest';
import { chaseTarget, createCameraRig, fovForSpeed, CAMERA_MODES, nextCameraMode } from '../../src/game/camera-rig.js';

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
  it('sits 4.6 m behind and 2.1 m above a parked car, aiming 0.6 m up (camera C: the car fills about a quarter of the width)', () => {
    const { position, lookAt } = chaseTarget({ x: 3, z: 5, yaw: 0 }, { x: 0, z: 0 }, 0);
    expect(position.z).toBeLessThan(5);
    expect(Math.hypot(position.x - 3, position.z - 5)).toBeCloseTo(4.6, 9);
    expect(position.y).toBeCloseTo(2.1, 9);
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
    expect(cam.position.z).toBeCloseTo(-4.6, 1);
  });
});

describe('fovForSpeed', () => {
  it('widens from 52° at rest to 65° at 200 km/h and no further (speed feel)', () => {
    expect(fovForSpeed(0)).toBe(52);
    expect(fovForSpeed(100 / 3.6)).toBeCloseTo(58.5, 9);
    expect(fovForSpeed(200 / 3.6)).toBe(65);
    expect(fovForSpeed(300 / 3.6)).toBe(65);
  });
});

describe('createCameraRig', () => {
  it('snaps to the chase position on the first update, then follows smoothly', () => {
    const cam = fakeCamera();
    const rig = createCameraRig(cam);
    expect(rig.mode).toBe('near');
    rig.update(1 / 60, { x: 0, z: 0, yaw: 0 }, { x: 0, z: 0 }, 0);
    expect(cam.position.z).toBeCloseTo(-4.6, 9);
    rig.update(1 / 60, { x: 0, z: 10, yaw: 0 }, { x: 0, z: 0 }, 0);
    expect(cam.position.z).toBeGreaterThan(-4.6);
    expect(cam.position.z).toBeLessThan(10 - 4.6);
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

describe('camera modes', () => {
  const pose = { x: 0, z: 0, yaw: 0 }, still = { x: 0, z: 0 };
  const placed = (mode, length = 4.4) => {
    const cam = fakeCamera();
    const rig = createCameraRig(cam);
    rig.setCar({ length });
    rig.mode = mode;
    rig.update(1 / 60, pose, still, 0);
    return cam;
  };

  it('C cycles near → far → hood → bumper → near, and an unknown mode starts over at near', () => {
    expect(CAMERA_MODES).toEqual(['near', 'far', 'hood', 'bumper']);
    expect(nextCameraMode('near')).toBe('far');
    expect(nextCameraMode('far')).toBe('hood');
    expect(nextCameraMode('hood')).toBe('bumper');
    expect(nextCameraMode('bumper')).toBe('near');
    expect(nextCameraMode('chase')).toBe('near');
  });

  it('far sits further back and higher than near, so more of the track shows', () => {
    const near = placed('near'), far = placed('far');
    expect(-far.position.z).toBeGreaterThan(-near.position.z + 1.5);
    expect(far.position.y).toBeGreaterThan(near.position.y + 0.5);
  });

  it('bumper sits low just in front of the nose of this car and looks ahead', () => {
    for (const length of [4.2, 4.8]) {
      const cam = placed('bumper', length);
      expect(cam.position.y).toBeLessThan(0.6);
      expect(cam.position.z).toBeGreaterThan(length / 2);
      expect(cam.position.z).toBeLessThan(length / 2 + 0.3);
      expect(cam.look.z).toBeGreaterThan(cam.position.z + 5);
    }
  });
});

describe('mouse look', () => {
  const pose = { x: 0, z: 0, yaw: 0 }, still = { x: 0, z: 0 };
  const run = (rig, seconds) => { for (let i = 0; i < seconds * 60; i++) rig.update(1 / 60, pose, still, 0); };

  it('dragging swings the chase camera round the car, it stays while held and springs back on release', () => {
    const cam = fakeCamera();
    const rig = createCameraRig(cam);
    run(rig, 0.1);
    rig.look(300, 0);                                    // ca. 90° til højre: kameraet står ude på siden
    run(rig, 1);
    expect(Math.abs(cam.position.x)).toBeGreaterThan(3);
    expect(Math.hypot(cam.position.x, cam.position.z)).toBeCloseTo(4.6, 0);
    rig.releaseLook();
    run(rig, 2);
    expect(Math.abs(cam.position.x)).toBeLessThan(0.1);
    expect(cam.position.z).toBeCloseTo(-4.6, 1);
  });

  it('never swings past straight behind looking forward: at most a look straight back', () => {
    const cam = fakeCamera();
    const rig = createCameraRig(cam);
    rig.look(100000, 0);
    run(rig, 0.5);
    expect(cam.position.z).toBeGreaterThan(4);           // foran bilen og kigger bagud
  });

  it('dragging down lifts the chase camera, but never under the road', () => {
    const cam = fakeCamera();
    const rig = createCameraRig(cam);
    rig.look(0, 200);
    run(rig, 0.5);
    expect(cam.position.y).toBeGreaterThan(2.5);
    rig.look(0, -100000);
    run(rig, 0.5);
    expect(cam.position.y).toBeGreaterThan(0.3);
  });

  it('turns the view from the hood without moving the camera', () => {
    const cam = fakeCamera();
    const rig = createCameraRig(cam);
    rig.mode = 'hood';
    run(rig, 0.1);
    const before = { ...cam.position };
    rig.look(300, 0);
    run(rig, 0.5);
    expect(cam.position.x).toBeCloseTo(before.x, 9);
    expect(Math.abs(cam.look.x - cam.position.x)).toBeGreaterThan(10);
  });

  it('switching camera (snap) forgets the look', () => {
    const cam = fakeCamera();
    const rig = createCameraRig(cam);
    rig.look(1000, 0);
    rig.snap();
    run(rig, 0.1);
    expect(Math.abs(cam.position.x)).toBeLessThan(0.01);
  });
});

describe('speed shake', () => {
  const pose = { x: 0, z: 0, yaw: 0 }, still = { x: 0, z: 0 };
  const path = (speed, mode = 'near') => {
    const cam = fakeCamera();
    const rig = createCameraRig(cam);
    rig.mode = mode;
    const out = [];
    for (let i = 0; i < 90; i++) {
      rig.update(1 / 60, pose, still, speed);
      out.push({ ...cam.position });
    }
    return out;
  };

  it('is still at low speed and shakes lightly (a few cm) at 200 km/h', () => {
    const slow = path(50 / 3.6), calm = path(0), fast = path(200 / 3.6);
    const most = (a, b) => Math.max(...a.map((p, i) => Math.hypot(p.x - b[i].x, p.y - b[i].y, p.z - b[i].z)));
    expect(most(slow, calm)).toBeLessThan(1e-9);
    expect(most(fast, calm)).toBeGreaterThan(0.005);
    expect(most(fast, calm)).toBeLessThan(0.05);
  });
});
