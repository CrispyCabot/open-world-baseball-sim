import type { GamePosition } from '../game/practiceGame/GamePosition.js';
import type { ScoutOfferView } from '../game/schedule/ScoutOfferView.js';

/** What the scout's offer screen needs from the app. */
export interface ScoutPanelProps {
  offer: ScoutOfferView;
  onAnswer: (accept: boolean, position: GamePosition, entire: boolean) => void;
}
