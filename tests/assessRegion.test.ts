import { describe, it, expect } from 'vitest';
import { regionOf, PRESETS } from '../src/lib/assess';
describe('assessment region', () => {
  it.each([
    ['Distal radius fracture right', 'hand'], ['Carpal tunnel syndrome', 'hand'], ['Scaphoid nonunion', 'hand'],
    ['Rotator cuff tear', 'shoulder'], ['Shaft humerus fracture', 'elbow'], ['Both bone forearm', 'elbow'],
    ['Intertrochanteric fracture femur', 'hip'], ['ACL tear', 'knee'], ['Tibial plateau fracture', 'knee'],
    ['Bimalleolar ankle fracture', 'foot'], ['Lumbar disc prolapse', 'spine'], ['Fever', 'other'],
  ])('%s -> %s', (t, r) => expect(regionOf(t)).toBe(r));
  it('hand preset leads with 2PD and has no lower-limb rows', () => { expect(PRESETS.hand.sec[0]).toBe('twopd'); expect(PRESETS.hand.limb).toBe('upper'); });
});
