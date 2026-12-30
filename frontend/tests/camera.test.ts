import { describe, expect, it } from 'vitest';
import { CameraRig, EYE_HEIGHT, easeTravel, shortestAngle, yawTowards } from '../src/museum/camera/cameraRig.ts';

const FRAME = 1 / 60;

function finish(rig: CameraRig): number {
  let seconds = 0;
  while (rig.advance(FRAME)) {
    seconds += FRAME;
    if (seconds > 30) throw new Error('The journey never ended');
  }
  return seconds;
}

describe('camera rig', () => {
  it('turns the short way round', () => {
    expect(shortestAngle(3, -3)).toBeCloseTo(Math.PI * 2 - 6);
    expect(shortestAngle(-3, 3)).toBeCloseTo(6 - Math.PI * 2);
    expect(shortestAngle(0, 1)).toBe(1);
  });

  it('looks along the negative z axis at yaw zero and turns left with positive yaw', () => {
    expect(yawTowards({ x: 0, z: 0 }, { x: 0, z: -5 })).toBeCloseTo(0);
    expect(yawTowards({ x: 0, z: 0 }, { x: -5, z: 0 })).toBeCloseTo(Math.PI / 2);
  });

  it('starts and stops gently', () => {
    expect(easeTravel(0)).toBe(0);
    expect(easeTravel(1)).toBe(1);
    expect(easeTravel(0.5)).toBeCloseTo(0.5);
    expect(easeTravel(0.05)).toBeLessThan(0.05);
  });

  it('arrives exactly at the end of the route with the requested view', () => {
    const rig = new CameraRig();
    rig.travel([{ x: 0, z: 0 }, { x: 0, z: -10 }, { x: 6, z: -10 }], -1, 0.1);
    const seconds = finish(rig);
    expect(rig.pose.x).toBeCloseTo(6);
    expect(rig.pose.z).toBeCloseTo(-10);
    expect(rig.pose.y).toBe(EYE_HEIGHT);
    expect(shortestAngle(rig.pose.yaw, -1)).toBeCloseTo(0, 1);
    expect(rig.pose.pitch).toBeCloseTo(0.1, 2);
    expect(seconds).toBeLessThan(12);
    expect(rig.isTravelling).toBe(false);
  });

  it('never jumps between two frames', () => {
    const rig = new CameraRig();
    rig.travel([{ x: 0, z: 0 }, { x: 0, z: -40 }, { x: 30, z: -40 }], 0);
    let previous = rig.pose;
    while (rig.advance(FRAME)) {
      expect(Math.hypot(rig.pose.x - previous.x, rig.pose.z - previous.z)).toBeLessThan(0.3);
      expect(Math.abs(shortestAngle(previous.yaw, rig.pose.yaw))).toBeLessThan(0.15);
      previous = rig.pose;
    }
  });

  it('limits the pitch and keeps manual looking in place', () => {
    const rig = new CameraRig();
    rig.look(0.4, 9);
    expect(rig.pose.pitch).toBeLessThan(Math.PI / 2);
    expect(rig.pose.yaw).toBeCloseTo(0.4);
    expect(rig.advance(FRAME)).toBe(false);
  });
});
