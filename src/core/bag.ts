import { PIECE_TYPES } from './types';
import type { PieceType, Rng } from './types';

export class Bag {
  private pieces: PieceType[] = [];

  constructor(private readonly rng: Rng) {}

  next(): PieceType {
    if (this.pieces.length === 0) this.pieces = this.shuffledBag();
    return this.pieces.pop() as PieceType;
  }

  private shuffledBag(): PieceType[] {
    const shuffled = [...PIECE_TYPES];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }
}
