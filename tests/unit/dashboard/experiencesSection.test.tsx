import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render } from '@testing-library/react'

const { hookSpy } = vi.hoisted(() => ({
  hookSpy: vi.fn(),
}))

const emptyBundle = {
  experiencesStats: null,
  setExperiencesStats: vi.fn(),
  experiencesLowConfidence: null,
  setExperiencesLowConfidence: vi.fn(),
  experiencesScatter: null,
  setExperiencesScatter: vi.fn(),
  experiencesReuseTrend: null,
  setExperiencesReuseTrend: vi.fn(),
  experiencesDecayForecast: null,
  setExperiencesDecayForecast: vi.fn(),
  experiencesDecayByDomain: null,
  setExperiencesDecayByDomain: vi.fn(),
  experiencesDecayByTaskType: null,
  setExperiencesDecayByTaskType: vi.fn(),
  experiencesConfidenceDistribution: null,
  setExperiencesConfidenceDistribution: vi.fn(),
  experiencesSourceDistribution: null,
  setExperiencesSourceDistribution: vi.fn(),
  experiencesPropagationChain: null,
  setExperiencesPropagationChain: vi.fn(),
  skillCoverageRadar: null,
  setSkillCoverageRadar: vi.fn(),
}

vi.mock('../../../src/pages/dashboard/useExperiencesData', () => ({
  useExperiencesData: () => {
    hookSpy()
    return emptyBundle
  },
}))

vi.mock('../../../src/pages/dashboard/LowConfidenceExperiencesCard', () => ({ default: () => null }))
vi.mock('../../../src/pages/dashboard/ExperiencesConfidenceCard', () => ({ ExperiencesConfidenceCard: () => null }))
vi.mock('../../../src/pages/dashboard/ExperiencesConfidenceDistributionCard', () => ({ default: () => null }))
vi.mock('../../../src/pages/dashboard/ExperiencesSourceDistributionCard', () => ({ default: () => null }))
vi.mock('../../../src/pages/dashboard/ExperiencesPropagationChainCard', () => ({ default: () => null }))
vi.mock('../../../src/pages/dashboard/SkillCoverageRadarCard', () => ({ default: () => null }))

import ExperiencesSection from '../../../src/pages/dashboard/ExperiencesSection'

describe('ExperiencesSection', () => {
  beforeEach(() => {
    hookSpy.mockClear()
  })

  it('只调用一次 useExperiencesData（不再重复挂载 11 个经验分析请求）', () => {
    render(<ExperiencesSection />)
    expect(hookSpy).toHaveBeenCalledTimes(1)
  })
})
