import type { Pitch } from '../ballpark/Pitch.js';
import type { PitchResult } from './GameScore.js';

const HIT_BY_PITCH_X = 0.62;

/** What a pitch that was not put in play counts as: a swing and a miss, a hit batter, a called strike or a ball. */
export function judgePitch(pitch: Pitch, swung: boolean): PitchResult {
  if (swung) return 'strike';
  const { marker } = pitch;
  if (marker.x > HIT_BY_PITCH_X && marker.y > 0.2 && marker.y < 1.75 && !pitch.inDirt) return 'hitByPitch';
  return pitch.call.strike ? 'strike' : 'ball';
}
