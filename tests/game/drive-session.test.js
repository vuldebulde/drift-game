import { describe, it, expect } from 'vitest';
import { createScorer } from '../../src/game/scoring.js';
import { createDriveSession } from '../../src/game/drive-session.js';

/** Ét sekunds drift (45°, 60 km/t), så der er en combo i gang. */
function driftOneSecond(scorer) {
  for (let i = 0; i < 60; i++) scorer.update(1 / 60, { speedKmh: 60, driftAngleDeg: 45 });
}

describe('createDriveSession', () => {
  it('begin gives the scorer the money and points from the save', () => {
    const save = { money: 5000, totalPoints: 1234 };
    const scorer = createScorer();
    createDriveSession(save, scorer).begin();
    expect(scorer.state.money).toBe(5000);
    expect(scorer.state.totalPoints).toBe(1234);
  });

  it('end banks a running combo into the save', () => {
    const save = { money: 5000, totalPoints: 1234 };
    const scorer = createScorer();
    const session = createDriveSession(save, scorer);
    session.begin();
    driftOneSecond(scorer);
    expect(session.end()).toBe(true);
    expect(save.totalPoints).toBeGreaterThan(1234);
    expect(save.money).toBeGreaterThan(5000);
  });

  it('end without begin leaves the save alone (Freestyle that never started must not write $0)', () => {
    const save = { money: 5000, totalPoints: 1234 };
    const scorer = createScorer();                   // ny side: scoreren har $0 og 0 point
    const session = createDriveSession(save, scorer);
    expect(session.end()).toBe(false);
    expect(save).toEqual({ money: 5000, totalPoints: 1234 });
  });
});
