import { describe, expect, it, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'

import ProfileCard from '../../../src/pages/personal-agent/ProfileCard'
import type { PersonalAgentProfile } from '../../../src/api/personalAgent'

/**
 * 人格预设与技能开关（T7 验收标准 #4）：
 * - 卡片上要真的渲染出四档预设下拉与四个技能开关；
 * - 保存时 settings 走「读旧值 → 只覆盖 persona_preset / skills」，
 *   不能把主动推送（push）等其它键抹掉；
 * - 后端返回的 settings 要回填到表单（勾选状态与下拉值一致）。
 */

function makeProfile(overrides: Partial<PersonalAgentProfile> = {}): PersonalAgentProfile {
  return {
    id: 1,
    user_id: 9,
    agent_id: 3,
    display_name: '小艾',
    language: 'zh-CN',
    auto_accept_delegations: false,
    is_enabled: true,
    settings: {
      persona_preset: 'brief',
      skills: { tasks: true, reminders: false, inbox: true, memory: false },
      push: { enabled: true, interval_minutes: 45 },
    },
    ...overrides,
  } as PersonalAgentProfile
}

describe('ProfileCard 人格预设与技能开关', () => {
  it('渲染人格预设下拉与四个技能开关，并回填已保存的值', () => {
    render(<ProfileCard profile={makeProfile()} onSave={vi.fn()} />)

    expect(screen.getByText('人格预设')).toBeTruthy()
    for (const label of ['任务', '提醒', '收件箱', '记忆']) {
      expect(screen.getByText(label)).toBeTruthy()
    }
    expect(screen.getByText('极简优先 · 先一句话结论，再最多三条要点')).toBeTruthy()

    // 技能开关按已保存值渲染（reminders / memory 关、tasks / inbox 开）
    const switches = screen.getAllByRole('switch')
    const states = switches.map((el) => el.getAttribute('aria-checked'))
    expect(states.filter((s) => s === 'true').length).toBeGreaterThanOrEqual(2)
    expect(states.filter((s) => s === 'false').length).toBeGreaterThanOrEqual(2)
  })

  it('保存时只覆盖 persona_preset 与 skills，保住已有的 push 配置', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined)
    render(<ProfileCard profile={makeProfile()} onSave={onSave} />)

    fireEvent.click(screen.getByRole('button', { name: /保存配置/ }))

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1))
    const payload = onSave.mock.calls[0][0]
    // 旧 settings 里的 push 必须还在（否则「选个风格」会把推送关掉）
    expect(payload.settings.push).toEqual({ enabled: true, interval_minutes: 45 })
    expect(payload.settings.persona_preset).toBe('brief')
    expect(payload.settings.skills).toEqual({
      tasks: true, reminders: false, inbox: true, memory: false,
    })
  })

  it('切换技能开关后保存，skills 跟着变', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined)
    render(<ProfileCard profile={makeProfile()} onSave={onSave} />)

    // 打开「提醒」（当前是关）
    const reminderSwitch = screen.getByText('提醒')
      .closest('.ant-form-item')!
      .querySelector('[role="switch"]') as HTMLElement
    fireEvent.click(reminderSwitch)

    fireEvent.click(screen.getByRole('button', { name: /保存配置/ }))
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1))
    expect(onSave.mock.calls[0][0].settings.skills.reminders).toBe(true)
  })

  it('没有 settings 的旧 profile 也能渲染并保存出完整 skills 表', async () => {
    const onSave = vi.fn().mockResolvedValue(undefined)
    render(<ProfileCard profile={makeProfile({ settings: undefined })} onSave={onSave} />)

    fireEvent.click(screen.getByRole('button', { name: /保存配置/ }))
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1))
    const payload = onSave.mock.calls[0][0]
    expect(payload.settings.skills).toEqual({
      tasks: true, reminders: true, inbox: true, memory: true,
    })
    expect('persona_preset' in payload.settings).toBe(false)
  })
})
