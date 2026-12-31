import { beforeEach, describe, expect, it } from 'vitest'
import {
  createInitialTracks,
  isMixDirty,
  useCalculatorStore,
} from '@/stores/calculatorStore'
import { isComparisonDirty, useComparisonStore } from '@/stores/comparisonStore'

const LIVE = { fixed: 5.2, variableIndexed5y: 4.1 }

beforeEach(() => {
  useCalculatorStore.setState({ trackDefaultRates: {} })
  useCalculatorStore.getState().reset()
  useComparisonStore.setState({ primeRate: null, trackDefaultRates: {} })
  useComparisonStore.getState().reset()
})

describe('calculator live track-type defaults', () => {
  it('seeds auto non-prime tracks without overwriting manual rates or prime', () => {
    const state = useCalculatorStore.getState()
    const fixed = state.tracks.find((track) => track.type === 'fixed')!
    const indexed = state.tracks.find((track) => track.type === 'variableIndexed5y')!
    const prime = state.tracks.find((track) => track.type === 'prime')!
    state.updateTrackRate(prime.id, '6.5')
    useCalculatorStore.getState().commitTrackRateBlur(prime.id)
    // Manual rate on the fixed track must survive the live defaults.
    const fixedId = fixed.id
    useCalculatorStore.getState().updateTrackRate(fixedId, '4.95')
    useCalculatorStore.getState().commitTrackRateBlur(fixedId)

    useCalculatorStore.getState().applyTrackDefaultRates(LIVE)
    const after = useCalculatorStore.getState()
    expect(
      after.tracks.find((track) => track.id === fixedId)!.rateText,
    ).toBe('4.95')
    expect(
      after.tracks.find((track) => track.id === fixedId)!.isAutoRate,
    ).toBe(false)
    expect(after.tracks.find((track) => track.id === indexed.id)!.rateText).toBe('4.1')
    expect(after.tracks.find((track) => track.id === prime.id)!.rateText).toBe('6.5')
    expect(after.trackDefaultRates).toEqual(LIVE)
  })

  it('does not mark a clean mix dirty when live defaults arrive', () => {
    expect(isMixDirty(useCalculatorStore.getState())).toBe(false)
    useCalculatorStore.getState().applyTrackDefaultRates(LIVE)
    const state = useCalculatorStore.getState()
    expect(state.tracks.find((track) => track.type === 'fixed')!.rateText).toBe('5.2')
    expect(state.tracks.find((track) => track.type === 'variableIndexed5y')!.rateText).toBe('4.1')
    expect(isMixDirty(state)).toBe(false)
  })

  it('keeps dirty state when the user already edited the mix', () => {
    const state = useCalculatorStore.getState()
    const variable = state.tracks.find((track) => track.type === 'variableIndexed5y')!
    state.changeTrackResetMonths(variable.id, 24)
    expect(isMixDirty(useCalculatorStore.getState())).toBe(true)
    useCalculatorStore.getState().applyTrackDefaultRates(LIVE)
    expect(isMixDirty(useCalculatorStore.getState())).toBe(true)
  })

  it('ignores empty, null and invalid live payloads', () => {
    useCalculatorStore.getState().applyTrackDefaultRates(LIVE)
    useCalculatorStore.getState().applyTrackDefaultRates(null)
    useCalculatorStore.getState().applyTrackDefaultRates({})
    useCalculatorStore.getState().applyTrackDefaultRates({ fixed: 0, variable5y: 200 })
    const state = useCalculatorStore.getState()
    expect(state.trackDefaultRates).toEqual(LIVE)
    expect(state.tracks.find((track) => track.type === 'fixed')!.rateText).toBe('5.2')
  })

  it('keeps live defaults across reset, preset loads and type changes', () => {
    useCalculatorStore.getState().applyTrackDefaultRates(LIVE)
    useCalculatorStore.getState().reset()
    let state = useCalculatorStore.getState()
    expect(state.tracks.find((track) => track.type === 'fixed')!.rateText).toBe('5.2')
    expect(state.tracks.find((track) => track.type === 'variableIndexed5y')!.rateText).toBe('4.1')

    useCalculatorStore.getState().loadPreset('basket1')
    state = useCalculatorStore.getState()
    expect(state.tracks[0].type).toBe('fixed')
    expect(state.tracks[0].rateText).toBe('5.2')

    const track = state.tracks[0]
    useCalculatorStore.getState().changeTrackType(track.id, 'variableIndexed5y')
    expect(
      useCalculatorStore.getState().tracks.find((entry) => entry.id === track.id)!.rateText,
    ).toBe('4.1')
  })

  it('createInitialTracks accepts live defaults', () => {
    const tracks = createInitialTracks(null, LIVE)
    expect(tracks.find((track) => track.type === 'fixed')!.rateText).toBe('5.2')
    expect(tracks.find((track) => track.type === 'variableIndexed5y')!.rateText).toBe('4.1')
  })
})

describe('comparison live track-type defaults', () => {
  it('seeds auto non-prime tracks in every scenario without touching manual rates', () => {
    const state = useComparisonStore.getState()
    const scenario0 = state.scenarios[0]
    const fixed = scenario0.tracks.find((track) => track.type === 'fixed')!
    state.updateTrackRate(scenario0.id, fixed.id, '4.95')
    useComparisonStore.getState().commitTrackRateBlur(scenario0.id, fixed.id)
    expect(isComparisonDirty(useComparisonStore.getState())).toBe(true)

    const beforeDirty = isComparisonDirty(useComparisonStore.getState())
    useComparisonStore.getState().applyTrackDefaultRates(LIVE)
    const after = useComparisonStore.getState()
    const manual = after.scenarios[0].tracks.find((track) => track.id === fixed.id)!
    expect(manual.rateText).toBe('4.95')
    expect(manual.isAutoRate).toBe(false)
    expect(
      after.scenarios[0].tracks.find((track) => track.type === 'variableIndexed5y')!.rateText,
    ).toBe('4.1')
    expect(after.scenarios[1].tracks[0].rateText).toBe('5.2')
    expect(after.trackDefaultRates).toEqual(LIVE)
    expect(isComparisonDirty(after)).toBe(beforeDirty)
  })

  it('does not mark a clean comparison dirty when live defaults arrive', () => {
    expect(isComparisonDirty(useComparisonStore.getState())).toBe(false)
    useComparisonStore.getState().applyTrackDefaultRates(LIVE)
    const state = useComparisonStore.getState()
    expect(state.scenarios[0].tracks.find((track) => track.type === 'fixed')!.rateText).toBe('5.2')
    expect(
      state.scenarios[0].tracks.find((track) => track.type === 'variableIndexed5y')!.rateText,
    ).toBe('4.1')
    expect(state.scenarios[1].tracks[0].rateText).toBe('5.2')
    expect(isComparisonDirty(state)).toBe(false)
  })

  it('keeps live defaults across reset, presets and new tracks', () => {
    useComparisonStore.getState().applyTrackDefaultRates(LIVE)
    useComparisonStore.getState().reset()
    const reset = useComparisonStore.getState()
    expect(reset.scenarios[0].tracks.find((track) => track.type === 'fixed')!.rateText).toBe('5.2')
    expect(reset.scenarios[1].tracks[0].rateText).toBe('5.2')

    useComparisonStore.getState().loadScenarioPreset(reset.scenarios[1].id, 'basket2')
    const loaded = useComparisonStore.getState().scenarios[1]
    expect(loaded.tracks[0].type).toBe('fixed')
    expect(loaded.tracks[0].rateText).toBe('5.2')

    const state = useComparisonStore.getState()
    state.addTrack(state.scenarios[1].id)
    const added = useComparisonStore.getState().scenarios[1].tracks.at(-1)!
    // Next free type after fixed/prime is fixedIndexed; no live value was
    // supplied for it, so it keeps the official 2026-11 fallback.
    expect(added.type).toBe('fixedIndexed')
    expect(added.rateText).toBe('3.35')
  })
})
