import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Alert, Button, Card, Descriptions, Input, List, message, Popconfirm, Tag, Typography } from 'antd'
import { DeleteOutlined, LinkOutlined, PlusOutlined, SaveOutlined } from '@ant-design/icons'
import TaskIdBadge from '../../../components/TaskIdBadge'
import { MarkdownEditor } from '../../../components/MarkdownEditor'
import { tasksApi, type Task } from '../../../api/tasks'
import { agentsApi, type SharedContextEntry } from '../../../api/agents'
import { parseTaskDocument } from '../../../utils/taskContent'
import dayjs from 'dayjs'
import { TaskCollaborationTimeline } from './TaskCollaborationTimeline'
import { AgentTerminal } from './AgentTerminal'
import SubtaskTree from '../../../components/Task/SubtaskTree'
import { FieldTips, KeyTips } from '../../../components/common'

const { Paragraph, Text, Link } = Typography

/** 跨站任务来源：标签约定是 ['federation', <delegation_id>, 'fed:<对端站点>']。
 *  没有这一段时用户看到的只是普通标签，无法判断任务是从别的实例派来的。 */
function parseFederationOrigin(tags?: string[]) {
  if (!Array.isArray(tags) || !tags.includes('federation')) return null
  const delegationId = tags.find(
    (t) => typeof t === 'string' && t !== 'federation' && !t.startsWith('fed:'),
  )
  const fromSite = tags.find((t) => typeof t === 'string' && t.startsWith('fed:'))
  return {
    delegationId: delegationId || '',
    fromSiteId: fromSite ? fromSite.slice(4) : '',
  }
}

const statusColor = (s: string) =>
  s === 'done' ? 'green'
    : s === 'in_progress' ? 'blue'
      : s === 'blocked' ? 'red'
        : s === 'review' ? 'purple'
          : 'default'

interface TaskDetailContentProps {
  task: any
  customButtons: any[]
  handleCreateFromTask: () => void
  handleCreateTask: () => void
  handleCopyTask: () => void
  /** 外部状态变化（如停止执行）后刷新任务 */
  onRefreshTask?: () => void
  tp: (key: string, options?: any) => string
}

export const TaskDetailContent: React.FC<TaskDetailContentProps> = ({
  task,
  customButtons,
  handleCreateFromTask,
  handleCreateTask,
  handleCopyTask,
  onRefreshTask,
  tp
}) => {
  const [subtasks, setSubtasks] = useState<Task[]>([])
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('')
  const [creatingSubtask, setCreatingSubtask] = useState(false)
  const [sharedCtx, setSharedCtx] = useState<SharedContextEntry[]>([])
  const [newCtxKey, setNewCtxKey] = useState('')
  const [newCtxValue, setNewCtxValue] = useState('')
  const [savingCtx, setSavingCtx] = useState(false)

  const loadSubtasks = useCallback(async () => {
    if (!task?.id) return
    try {
      const result = await tasksApi.getSubtasks(task.id)
      setSubtasks(Array.isArray(result) ? result : (result as any)?.data || [])
    } catch {
      // silent — may not have subtasks
    }
  }, [task?.id])

  useEffect(() => {
    loadSubtasks()
  }, [loadSubtasks])

  const handleCreateSubtask = useCallback(async () => {
    if (!task?.id || !newSubtaskTitle.trim()) return
    setCreatingSubtask(true)
    try {
      await tasksApi.createTask({
        title: newSubtaskTitle.trim(),
        project_id: task.project_id,
        parent_task_id: task.id,
      })
      setNewSubtaskTitle('')
      message.success(tp('subtask.created') || '子任务已创建')
      loadSubtasks()
    } catch {
      message.error(tp('subtask.createFailed') || '创建子任务失败')
    } finally {
      setCreatingSubtask(false)
    }
  }, [task, newSubtaskTitle, loadSubtasks, tp])

  const loadSharedCtx = useCallback(async () => {
    if (!task?.id) return
    try {
      const result = await agentsApi.getSharedContext(task.id)
      setSharedCtx(Array.isArray(result) ? result : [])
    } catch {
      // silent
    }
  }, [task?.id])

  useEffect(() => {
    loadSharedCtx()
  }, [loadSharedCtx])

  const handleSaveCtx = useCallback(async () => {
    if (!task?.id || !newCtxKey.trim()) return
    setSavingCtx(true)
    try {
      await agentsApi.setSharedContext(task.id, { key: newCtxKey.trim(), value: newCtxValue })
      setNewCtxKey('')
      setNewCtxValue('')
      message.success(tp('sharedContext.saved') || '已保存')
      loadSharedCtx()
    } catch {
      message.error(tp('sharedContext.saveFailed') || '保存失败')
    } finally {
      setSavingCtx(false)
    }
  }, [task, newCtxKey, newCtxValue, loadSharedCtx, tp])

  const handleDeleteCtx = useCallback(async (entryId: number) => {
    if (!task?.id) return
    try {
      await agentsApi.deleteSharedContext(task.id, entryId)
      loadSharedCtx()
    } catch {
      message.error(tp('sharedContext.deleteFailed') || '删除失败')
    }
  }, [task, loadSharedCtx, tp])

  // 协同文档：人类正文在前，Agent 产出分节（带归属）随后；历史 JSON 信封在此归一化还原
  const doc = useMemo(() => parseTaskDocument(task?.content), [task?.content])

  if (!task) return null

  return (
    <div>
      {/* 交互终端：Claude Code 风格的统一 REPL（AI 任务专属，顶栏通栏） */}
      {task.is_ai_task && (
        <div style={{ marginBottom: 16 }}>
          <AgentTerminal
            taskId={task.id}
            running={task.status === 'in_progress'}
            onStopped={onRefreshTask}
          />
        </div>
      )}

      <div className="task-detail-cols" style={{ display: 'flex', gap: '16px' }}>
      <div className="task-detail-col-main" style={{ flex: 3, minWidth: 0 }}>
        <Card title={tp('content.title')} style={{ marginBottom: '16px' }}>
          <div className="markdown-content">
            {doc.body.trim() ? (
              <MarkdownEditor value={doc.body} readOnly hideToolbar height={undefined} autoHeight />
            ) : doc.sections.length === 0 ? (
              <Paragraph type="secondary">{tp('content.empty')}</Paragraph>
            ) : null}
            {doc.sections.map((section, index) => (
              <Card
                key={index}
                type="inner"
                size="small"
                title={<span>🤖 {section.label}</span>}
                style={{ marginTop: doc.body.trim() || index > 0 ? 12 : 0 }}
              >
                <MarkdownEditor value={section.content} readOnly hideToolbar height={undefined} autoHeight />
              </Card>
            ))}
          </div>
        </Card>

        {/* 任务对话线程已并入顶部交互终端（历史对话入口在终端工具栏） */}
      </div>

      <div className="task-detail-col-side" style={{ flex: 2, minWidth: 0 }}>
        {(() => {
          const origin = parseFederationOrigin(task.tags)
          if (!origin) return null
          return (
            <Alert
              type="info"
              showIcon
              style={{ marginBottom: 8 }}
              message="该任务由其他站点派发"
              description={
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <Text>来源站点：{origin.fromSiteId || '（未记录）'}</Text>
                  {origin.delegationId && (
                    <Text type="secondary" copyable={{ text: origin.delegationId }}>
                      委托编号：{origin.delegationId}
                    </Text>
                  )}
                  <Text type="secondary">
                    执行完成后结果会自动签名回传发起方；发起方撤回时本任务会被置为已取消。
                  </Text>
                </div>
              }
            />
          )
        })()}
        <Card title={tp('info.title')}>
          <Descriptions column={1} size="small">
            <Descriptions.Item label={<FieldTips label={tp('info.taskId')} tipId="task.detail.id" content="任务的唯一编号，提交 commit、提 PR、在 Inbox 里关联任务时都用它。" />}>
              <KeyTips tipId="task.detail.idValue" content="任务 ID：全站唯一，可用于搜索、关联消息与回溯日志。"><span>#{task.id}</span></KeyTips>
            </Descriptions.Item>
            <Descriptions.Item label={<FieldTips label={tp('info.project')} tipId="task.project" template="{{term:project}} 任务归属的项目，决定可见范围与负责人。" />}>
              {task.project_id}
            </Descriptions.Item>
            <Descriptions.Item label={<FieldTips label={tp('info.status')} tipId="task.status" template="{{term:taskStatus}}" />}>
              <Tag color={statusColor(task.status)}>
                {tp(`status.${task.status}`)}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label={<FieldTips label={tp('info.priority')} tipId="task.priority" template="{{term:taskPriority}}" />}>
              <Tag color={task.priority === 'urgent' ? 'red' : task.priority === 'high' ? 'orange' : 'blue'}>
                {tp(`priority.${task.priority}`)}
              </Tag>
            </Descriptions.Item>
            {task.due_date && (
              <Descriptions.Item label={<FieldTips label={tp('info.dueDate')} tipId="task.dueDate" template="{{term:taskDueDate}}" />}>
                {dayjs(task.due_date).format('YYYY-MM-DD')}
              </Descriptions.Item>
            )}
            <Descriptions.Item label={<FieldTips label={tp('info.createdAt')} tipId="task.createdAt" content="任务首次创建的时间，不会随编辑改变。" />}>
              {dayjs(task.created_at).format('YYYY-MM-DD HH:mm')}
            </Descriptions.Item>
            <Descriptions.Item label={<FieldTips label={tp('info.updatedAt')} tipId="task.updatedAt" content="任务最近一次变更（改内容、状态流转、指派）的时间。" />}>
              {dayjs(task.updated_at).format('YYYY-MM-DD HH:mm')}
            </Descriptions.Item>
            {task.required_capabilities && task.required_capabilities.length > 0 && (
              <Descriptions.Item label={<FieldTips label="能力要求" tipId="task.requiredCapabilities" template="{{term:agentCapability}}" />}>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {task.required_capabilities.map((cap: string) => (
                    <Tag key={cap} color="blue">{cap}</Tag>
                  ))}
                </div>
              </Descriptions.Item>
            )}
            {(() => {
              const status = task.budget_status
              const b = task.budget
              const tokensMax = status?.token_budget ?? b?.tokens_max ?? task.token_budget
              const secondsMax = status?.time_budget_seconds ?? b?.time_seconds_max ?? task.time_budget_seconds
              const costMax = b?.cost_usd_max ?? status?.limits?.cost_usd?.max
              const turnsMax = b?.turns_max ?? status?.limits?.turns?.max
              if (!tokensMax && !secondsMax && !costMax && !turnsMax) return null
              const overrunPolicy = b?.on_overrun || task.budget_policy?.on_overrun || 'report'
              return (
                <Descriptions.Item label={<FieldTips label="任务预算" tipId="task.budget" template="{{term:budgetQuota}} 达到上限默认停止，超限策略可配置。" />}>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center' }}>
                    {tokensMax ? (
                      <Tag color="cyan">Token ≈ {Number(tokensMax).toLocaleString()}</Tag>
                    ) : null}
                    {secondsMax ? (
                      <Tag color="gold">时长 ≈ {Math.round(Number(secondsMax) / 60)} 分钟</Tag>
                    ) : null}
                    {costMax ? <Tag color="blue">成本 ≤ ${Number(costMax).toFixed(2)}</Tag> : null}
                    {turnsMax ? <Tag color="geekblue">回合 ≤ {turnsMax}</Tag> : null}
                    {b?.tokens_min ? (
                      <Tag color="green">Token ≥ {Number(b.tokens_min).toLocaleString()}</Tag>
                    ) : null}
                    {b?.time_seconds_min ? (
                      <Tag color="green">时长 ≥ {Math.round(Number(b.time_seconds_min) / 60)} 分钟</Tag>
                    ) : null}
                    {overrunPolicy === 'stop' ? (
                      <Tag color="volcano">到上限即停</Tag>
                    ) : overrunPolicy === 'ask' ? (
                      <Tag color="orange">超限走审批</Tag>
                    ) : (
                      <Tag>超限继续并说明</Tag>
                    )}
                    {(() => {
                      if (!status) return null
                      const used = status.used
                      if (status.overrun) {
                        const dims = status.overrun_dimensions || []
                        return (
                          <Tag color="red">
                            已超支：{used.tokens.toLocaleString()} tokens
                            {status.overrun_tokens ? `（+${status.overrun_tokens.toLocaleString()}）` : ''}
                            {used.cost_usd ? ` · $${Number(used.cost_usd).toFixed(2)}` : ''}
                            {used.turns ? ` · ${used.turns} 回合` : ''}
                            {` · ${Math.round(used.seconds / 60)} 分钟`}
                            {dims.length ? `（${dims.join('/')}）` : ''}
                          </Tag>
                        )
                      }
                      if (status.underflow) {
                        return (
                          <Tag color="lime">
                            未达下限：{used.tokens.toLocaleString()} tokens
                            {` · ${Math.round(used.seconds / 60)} 分钟`}
                          </Tag>
                        )
                      }
                      if (status.remaining?.tokens != null || used.tokens || used.seconds
                          || used.cost_usd || used.turns) {
                        return (
                          <Tag color="green">
                            已用 {used.tokens.toLocaleString()} tokens
                            {status.remaining?.tokens != null
                              ? `，剩余 ${Number(status.remaining.tokens).toLocaleString()}`
                              : ''}
                            {used.cost_usd ? ` · $${Number(used.cost_usd).toFixed(2)}` : ''}
                            {used.turns ? ` · ${used.turns} 回合` : ''}
                            {used.seconds ? ` · ${Math.round(used.seconds / 60)} 分钟` : ''}
                          </Tag>
                        )
                      }
                      return null
                    })()}
                    {/* 强制等级：让人看见这份预算是「真拦住」还是「只能事后问责」 */}
                    {status?.enforcement ? (
                      <Tag color={status.enforcement === 'metered'
                        ? 'green'
                        : status.enforcement === 'enforced' ? 'blue'
                          : status.enforcement === 'observed' ? 'gold' : 'default'}>
                        {status.enforcement === 'metered' ? '网关强制'
                          : status.enforcement === 'enforced' ? '本地硬闸'
                            : status.enforcement === 'observed' ? '仅可观测' : '未验证'}
                      </Tag>
                    ) : null}
                    {status?.degraded ? (
                      <Tag color="orange" title={status.degraded_reason || ''}>
                        已降级
                      </Tag>
                    ) : null}
                    {(b?.note || task.budget_policy?.note) ? (
                      <Text type="secondary">{b?.note || task.budget_policy?.note}</Text>
                    ) : null}
                  </div>
                </Descriptions.Item>
              )
            })()}
          </Descriptions>
        </Card>

        {/* 父任务链接 */}
        {task.parent_task_id && (
          <Card size="small" style={{ marginTop: 8 }}>
            <Text type="secondary"><LinkOutlined /> {tp('subtask.parentLabel') || '父任务'}</Text>
            <div style={{ marginTop: 4 }}>
              <Tag color="blue">#{task.parent_task_id}</Tag>
            </div>
          </Card>
        )}

        {/* 子任务区域 */}
        <Card
          title={tp('subtask.listTitle') || '子任务'}
          size="small"
          style={{ marginTop: 8 }}
        >
          {subtasks.length > 0 && (
            <List
              size="small"
              dataSource={subtasks}
              renderItem={(sub) => (
                <List.Item style={{ padding: '6px 0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
                    <span>
                      <Tag>#{sub.id}</Tag>
                      <Text>{sub.title}</Text>
                    </span>
                    <Tag color={statusColor(sub.status)}>{sub.status}</Tag>
                  </div>
                </List.Item>
              )}
            />
          )}
          <div style={{ display: 'flex', gap: 8, marginTop: subtasks.length > 0 ? 8 : 0 }}>
            <Input
              size="small"
              placeholder={tp('subtask.createPlaceholder') || '输入子任务标题...'}
              value={newSubtaskTitle}
              onChange={(e) => setNewSubtaskTitle(e.target.value)}
              onPressEnter={handleCreateSubtask}
              disabled={creatingSubtask}
            />
            <Button
              size="small"
              type="primary"
              icon={<PlusOutlined />}
              onClick={handleCreateSubtask}
              loading={creatingSubtask}
              disabled={!newSubtaskTitle.trim()}
            >
              {tp('subtask.createButton') || '创建'}
            </Button>
          </div>
        </Card>

        {/* 共享上下文 */}
        <Card
          title={tp('sharedContext.title') || '共享上下文'}
          size="small"
          style={{ marginTop: 8 }}
        >
          {sharedCtx.length > 0 && (
            <List
              size="small"
              dataSource={sharedCtx}
              renderItem={(entry) => (
                <List.Item
                  style={{ padding: '6px 0' }}
                  actions={[
                    <Popconfirm
                      key="del"
                      title={tp('sharedContext.confirmDelete') || '确定删除？'}
                      onConfirm={() => handleDeleteCtx(entry.id)}
                    >
                      <Button size="small" danger icon={<DeleteOutlined />} />
                    </Popconfirm>,
                  ]}
                >
                  <List.Item.Meta
                    title={<Tag color="geekblue">{entry.key}</Tag>}
                    description={
                      <div>
                        <div style={{ whiteSpace: 'pre-wrap', fontSize: 12, maxHeight: 80, overflow: 'auto' }}>
                          {entry.value}
                        </div>
                        <div style={{ fontSize: 11, color: '#999', marginTop: 2 }}>
                          {entry.author_agent_name || entry.author_user_name || ''} · {dayjs(entry.updated_at).format('HH:mm')}
                        </div>
                      </div>
                    }
                  />
                </List.Item>
              )}
            />
          )}
          <div style={{ marginTop: sharedCtx.length > 0 ? 8 : 0 }}>
            <Input
              size="small"
              placeholder={tp('sharedContext.keyPlaceholder') || 'key（如 research_summary）'}
              value={newCtxKey}
              onChange={(e) => setNewCtxKey(e.target.value)}
              style={{ marginBottom: 4 }}
            />
            <Input.TextArea
              size="small"
              rows={2}
              placeholder={tp('sharedContext.valuePlaceholder') || '值（Markdown 或 JSON）'}
              value={newCtxValue}
              onChange={(e) => setNewCtxValue(e.target.value)}
            />
            <Button
              size="small"
              type="primary"
              icon={<SaveOutlined />}
              onClick={handleSaveCtx}
              loading={savingCtx}
              disabled={!newCtxKey.trim()}
              style={{ marginTop: 4 }}
            >
              {tp('sharedContext.save') || '保存'}
            </Button>
          </div>
        </Card>

        <TaskCollaborationTimeline taskId={task.id} tp={tp} />

        {/* Subtask tree */}
        {task.project_id && (
          <SubtaskTree parentTaskId={task.id} projectId={task.project_id} />
        )}
      </div>
      </div>
    </div>
  )
}
