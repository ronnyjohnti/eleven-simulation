export class SeededRandom {
  private seed: number

  constructor(seed: number) {
    this.seed = seed
  }

  getState(): number {
    return this.seed >>> 0
  }

  setState(state: number): void {
    if (!Number.isInteger(state) || state < 0 || state > 0xffffffff) {
      throw new Error('Random state must be an unsigned 32-bit integer')
    }
    this.seed = state
  }

  /**
   * Returns a pseudo-random floating point number between 0 (inclusive) and 1 (exclusive).
   * Uses Mulberry32 algorithm.
   */
  next(): number {
    let t = (this.seed += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  /**
   * Returns a pseudo-random integer between min (inclusive) and max (inclusive).
   */
  nextInt(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min
  }

  /**
   * Shuffles an array in place using the Fisher-Yates algorithm.
   * Returns the shuffled array.
   */
  shuffle<T>(array: T[]): T[] {
    const result = [...array]
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1))
      const valI = result[i]
      const valJ = result[j]
      if (valI !== undefined && valJ !== undefined) {
        result[i] = valJ
        result[j] = valI
      }
    }
    return result
  }
}
