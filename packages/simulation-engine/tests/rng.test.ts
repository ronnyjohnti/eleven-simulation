import { describe, it, expect } from 'vitest'
import { SeededRandom } from '../src/utils/rng'

describe('SeededRandom', () => {
  it('should generate same sequence of numbers for the same seed', () => {
    const rng1 = new SeededRandom(12345)
    const rng2 = new SeededRandom(12345)

    for (let i = 0; i < 100; i++) {
      expect(rng1.next()).toBe(rng2.next())
    }
  })

  it('should generate different sequence of numbers for different seeds', () => {
    const rng1 = new SeededRandom(12345)
    const rng2 = new SeededRandom(54321)

    // Using a counter because occasionally two different seeds might
    // produce the same number at the same step, but the sequence overall should differ
    let matches = 0
    for (let i = 0; i < 100; i++) {
      if (rng1.next() === rng2.next()) {
        matches++
      }
    }

    expect(matches).toBeLessThan(100)
  })

  it('should generate numbers within 0 and 1 for next()', () => {
    const rng = new SeededRandom(999)
    for (let i = 0; i < 1000; i++) {
      const val = rng.next()
      expect(val).toBeGreaterThanOrEqual(0)
      expect(val).toBeLessThan(1)
    }
  })

  it('should generate integers within min and max for nextInt()', () => {
    const rng = new SeededRandom(42)
    const min = 5
    const max = 15
    for (let i = 0; i < 1000; i++) {
      const val = rng.nextInt(min, max)
      expect(Number.isInteger(val)).toBe(true)
      expect(val).toBeGreaterThanOrEqual(min)
      expect(val).toBeLessThanOrEqual(max)
    }
  })

  it('should shuffle arrays deterministically', () => {
    const array = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

    const rng1 = new SeededRandom(777)
    const shuffled1 = rng1.shuffle(array)

    const rng2 = new SeededRandom(777)
    const shuffled2 = rng2.shuffle(array)

    expect(shuffled1).toEqual(shuffled2)

    // Ensure original array is not modified
    expect(array).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])

    // Ensure all elements are still there
    expect([...shuffled1].sort((a, b) => a - b)).toEqual(array)
  })
})
