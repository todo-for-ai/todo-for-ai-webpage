/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Form } from 'antd'
import dayjs from 'dayjs'
import { useTaskStore } from '../stores'
import type { CreateTaskData, TaskPlacement } from '../api/tasks'
import { tasksApi } from '../api/tasks'
import { taskContentForEditing } from '../utils/taskContent'

/** 表单的「放置要求」简单模式（地域 + 必需标签）→ 后端 placement 对象。
 *  留空则不传，保持「本机任意节点」的默认行为。 */
/** 表单里的任务预算（token / 时长 / 成本 / 回合 / 下限 / 策略）→ 后端字段。
 *  留空则显式传 null，表示「不限」。
 *  同时产出 v2 ``budget`` 与旧三列：后端两者双向同步，旧客户端零破坏。 */
export function buildBudget(values: any): {
  token_budget: number | null
  time_budget_seconds: number | null
  budget_policy: { on_overrun: 'report' | 'stop' | 'ask'; note?: string } | null
  budget: Record<string, number | string> | null
} {
  const tokens = values.token_budget
  const minutes = values.time_budget_minutes
  const cost = values.budget_cost_usd
  const turns = values.budget_turns
  const tokensMin = values.budget_tokens_min
  const minutesMin = values.budget_minutes_min
  const note = typeof values.budget_note === 'string' ? values.budget_note.trim() : ''
  const onOverrun = values.budget_on_overrun === 'stop' ? 'stop'
    : values.budget_on_overrun === 'ask' ? 'ask' : 'report'
  const anyBudget = (typeof tokens === 'number' && tokens > 0)
    || (typeof minutes === 'number' && minutes > 0)
    || (typeof cost === 'number' && cost > 0)
    || (typeof turns === 'number' && turns > 0)
    || (typeof tokensMin === 'number' && tokensMin > 0)
    || (typeof minutesMin === 'number' && minutesMin > 0)

  const budget = anyBudget
    ? {
        ...(typeof tokens === 'number' && tokens > 0 ? { tokens_max: tokens } : {}),
        ...(typeof minutes === 'number' && minutes > 0 ? { time_seconds_max: Math.round(minutes * 60) } : {}),
        ...(typeof cost === 'number' && cost > 0 ? { cost_usd_max: cost } : {}),
        ...(typeof turns === 'number' && turns > 0 ? { turns_max: turns } : {}),
        ...(typeof tokensMin === 'number' && tokensMin > 0 ? { tokens_min: tokensMin } : {}),
        ...(typeof minutesMin === 'number' && minutesMin > 0 ? { time_seconds_min: Math.round(minutesMin * 60) } : {}),
        on_overrun: onOverrun,
        ...(note ? { note } : {}),
      }
    : null

  return {
    token_budget: typeof tokens === 'number' && tokens > 0 ? tokens : null,
    time_budget_seconds:
      typeof minutes === 'number' && minutes > 0 ? Math.round(minutes * 60) : null,
    // 没有实际预算时不传策略，避免无意义的默认值
    budget_policy: anyBudget ? { on_overrun: onOverrun, ...(note ? { note } : {}) } : null,
    budget,
  }
}

function buildPlacement(values: any): TaskPlacement | undefined {
  const placement: TaskPlacement = {}
  const region = typeof values.node_region === 'string' ? values.node_region.trim() : ''
  if (region) placement.region = region
  const labels = (values.node_required_labels || []).map((v: string) => String(v).trim()).filter(Boolean)
  if (labels.length) placement.required_node_labels = labels
  return Object.keys(placement).length ? placement : undefined
}


interface CreateTaskHook {
form: any
loading: boolean
isEditMode: boolean
editorContent: string
setEditorContent: (content: string) => void
taskLoaded: boolean
originalTaskContent: string
isAutoSaving: boolean
lastSavedTime: string | undefined
defaultProjectId: string | null
handleSubmit: (attachments?: File[]) => Promise<void>
handleSubmitAndEdit: (attachments?: File[]) => Promise<void>
handleCancel: () => void
handleCreateAndContinue: (attachments?: File[]) => Promise<void>
debouncedSaveDraft: (content: string) => void
debouncedSaveEditDraft: (content: string) => void
debouncedAutoSave: () => void
performAutoSave: () => Promise<void>
clearDraft: (projectId: number) => void
clearEditDraft: (taskId: number) => void
}

const parseParticipants = (raw: any): Array<{ type: 'human' | 'agent'; id: number }> => {
if (!Array.isArray(raw)) return []
return raw
  .map((item) => {
    if (typeof item === 'object' && item?.type && item?.id) {
      return { type: item.type, id: Number(item.id) }
    }
    if (typeof item !== 'string' || !item.includes(':')) return null
    const [type, idStr] = item.split(':')
    const normalizedType = type === 'agent' ? 'agent' : type === 'human' ? 'human' : null
    const id = Number(idStr)
    if (!normalizedType || Number.isNaN(id)) return null
    return { type: normalizedType, id }
  })
  .filter((item): item is { type: 'human' | 'agent'; id: number } => Boolean(item))
}

const formatParticipantsForForm = (raw: any): string[] => {
const parsed = parseParticipants(raw)
return parsed.map((item) => `${item.type}:${item.id}`)
}

export const useCreateTask = (_tp: (key: string) => string): CreateTaskHook => {
const navigate = useNavigate()
const [searchParams] = useSearchParams()
const { id } = useParams<{ id: string }>()
const [form] = Form.useForm()

const [loading, setLoading] = useState(false)
const [isEditMode, setIsEditMode] = useState(false)
const [editorContent, setEditorContent] = useState('')
const [taskLoaded, setTaskLoaded] = useState(false)
const [originalTaskContent, setOriginalTaskContent] = useState('')
const [isAutoSaving, setIsAutoSaving] = useState(false)
const [lastSavedTime, setLastSavedTime] = useState<string>()

const saveDraftTimeoutRef = useRef<number | undefined>(undefined)
const saveEditDraftTimeoutRef = useRef<number | undefined>(undefined)
const autoSaveTimeoutRef = useRef<number | undefined>(undefined)

const { createTask, updateTask, getTask } = useTaskStore()
const defaultProjectId = searchParams.get('project_id')

const getDraftKey = (projectId: number, isEdit: boolean, taskId?: string) => {
if (isEdit && taskId) return `task-edit-${projectId}`
const sessionId = sessionStorage.getItem('newTaskSessionId') || Date.now().toString()
if (!sessionStorage.getItem('newTaskSessionId')) {
sessionStorage.setItem('newTaskSessionId', sessionId)
}
return `task-draft-${projectId}-${sessionId}`
}

const getEditDraftKey = (taskId: number) => `task-edit-draft-${taskId}`

const saveDraft = (projectId: number, formData: any, isEdit: boolean, taskId?: string) => {
try {
const draftKey = getDraftKey(projectId, isEdit, taskId)
localStorage.setItem(draftKey, JSON.stringify({ ...formData, savedAt: new Date().toISOString() }))
} catch (error) {
console.warn('Failed to save draft:', error)
}
}

const loadDraft = (projectId: number, isEdit: boolean, taskId?: string) => {
try {
const draftKey = getDraftKey(projectId, isEdit, taskId)
const saved = localStorage.getItem(draftKey)
if (saved) {
const draft = JSON.parse(saved)
const { savedAt: _savedAt, ...formData } = draft
return formData
}
} catch (error) {
console.warn('Failed to load draft:', error)
}
return null
}

const clearDraft = (projectId: number) => {
try {
const draftKey = getDraftKey(projectId, false)
localStorage.removeItem(draftKey)
} catch (error) {
console.warn('Failed to clear draft:', error)
}
}

const saveEditDraft = (taskId: number, formData: any) => {
try {
const draftKey = getEditDraftKey(taskId)
localStorage.setItem(draftKey, JSON.stringify({ ...formData, savedAt: new Date().toISOString() }))
} catch (error) {
console.warn('Failed to save edit draft:', error)
}
}

const loadEditDraft = (taskId: number) => {
try {
const draftKey = getEditDraftKey(taskId)
const saved = localStorage.getItem(draftKey)
return saved ? JSON.parse(saved) : null
} catch (error) {
console.warn('Failed to load edit draft:', error)
}
return null
}

const clearEditDraft = (taskId: number) => {
try {
const draftKey = getEditDraftKey(taskId)
localStorage.removeItem(draftKey)
} catch (error) {
console.warn('Failed to clear edit draft:', error)
}
}

const uploadAttachments = async (taskId: number, attachments: File[] = []) => {
if (!taskId || !attachments.length) return
const uploadJobs = attachments.map((file) => tasksApi.uploadTaskAttachment(taskId, file))
await Promise.all(uploadJobs)
}

const debouncedSaveDraft = useCallback((content: string) => {
if (saveDraftTimeoutRef.current) {
clearTimeout(saveDraftTimeoutRef.current)
}
saveDraftTimeoutRef.current = window.setTimeout(() => {
const currentValues = form.getFieldsValue()
if (currentValues.project_id) {
const projectId = parseInt(currentValues.project_id, 10)
const draftData = {
title: currentValues.title,
content: content,
status: currentValues.status,
priority: currentValues.priority,
due_date: currentValues.due_date,
tags: currentValues.tags,
is_ai_task: currentValues.is_ai_task,
assignees: parseParticipants(currentValues.assignees),
mentions: parseParticipants(currentValues.mentions)
}
saveDraft(projectId, draftData, false)
}
}, 500)
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [form])

const debouncedSaveEditDraft = useCallback((content: string) => {
if (!isEditMode || !id) return
if (saveEditDraftTimeoutRef.current) {
clearTimeout(saveEditDraftTimeoutRef.current)
}
saveEditDraftTimeoutRef.current = window.setTimeout(() => {
const currentValues = form.getFieldsValue()
const taskId = parseInt(id, 10)
const draftData = {
title: currentValues.title,
content: content,
status: currentValues.status,
priority: currentValues.priority,
due_date: currentValues.due_date,
tags: currentValues.tags,
is_ai_task: currentValues.is_ai_task,
assignees: parseParticipants(currentValues.assignees),
mentions: parseParticipants(currentValues.mentions),
}
saveEditDraft(taskId, draftData)
}, 500)
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [isEditMode, id, form])

const performAutoSave = useCallback(async () => {
if (!isEditMode || !id || isAutoSaving) return
const autoSaveEnabled = localStorage.getItem('taskEdit_autoSave') === 'true'
if (!autoSaveEnabled) return
try {
setIsAutoSaving(true)
const formValues = form.getFieldsValue()
const taskData = {
title: formValues.title,
content: editorContent,
status: formValues.status,
priority: formValues.priority,
due_date: formValues.due_date,
tags: formValues.tags || [],
is_ai_task: formValues.is_ai_task,
assignees: parseParticipants(formValues.assignees),
mentions: parseParticipants(formValues.mentions),
expected_revision: formValues.revision
}
await updateTask(parseInt(id), taskData)
setLastSavedTime(new Date().toISOString())
setOriginalTaskContent(editorContent)
} catch (error) {
console.error('自动保存失败:', error)
} finally {
setIsAutoSaving(false)
}
}, [isEditMode, id, isAutoSaving, form, editorContent, updateTask])

const debouncedAutoSave = useCallback(() => {
if (autoSaveTimeoutRef.current) {
clearTimeout(autoSaveTimeoutRef.current)
}
autoSaveTimeoutRef.current = window.setTimeout(() => {
performAutoSave()
}, 2000)
}, [performAutoSave])

const loadTask = async (taskId: number) => {
try {
setLoading(true)
const task = await getTask(taskId)
if (task) {
// 编辑器加载归一化：历史 JSON 信封还原为正文+Agent 分节，人类编辑不破坏 Agent 产出
const editableContent = taskContentForEditing(task.content)
const formData = {
project_id: task.project_id,
title: task.title,
content: editableContent,
status: task.status,
priority: task.priority,
due_date: task.due_date ? dayjs(task.due_date) : null,
tags: task.tags,
is_ai_task: task.is_ai_task,
id: task.id,
required_capabilities: task.required_capabilities || [],
assignees: formatParticipantsForForm(task.assignees),
mentions: formatParticipantsForForm(task.mentions),
revision: task.revision || 1,
}
form.setFieldsValue(formData)
setOriginalTaskContent(editableContent)
setLastSavedTime(task.updated_at || task.created_at)
const editDraft = loadEditDraft(taskId)
if (editDraft) {
const draftFormData = {
project_id: editDraft.project_id || task.project_id,
title: editDraft.title || task.title,
content: editDraft.content || editableContent,
status: editDraft.status || task.status,
priority: editDraft.priority || task.priority,
due_date: editDraft.due_date ? dayjs(editDraft.due_date) : (task.due_date ? dayjs(task.due_date) : null),
tags: editDraft.tags || task.tags,
is_ai_task: editDraft.is_ai_task !== undefined ? editDraft.is_ai_task : task.is_ai_task,
id: task.id,
required_capabilities: editDraft.required_capabilities || task.required_capabilities || [],
node_region: task.placement?.region || undefined,
node_required_labels: task.placement?.required_node_labels || [],
token_budget: task.token_budget ?? (task.budget?.tokens_max as number | undefined) ?? undefined,
time_budget_minutes: (task.budget?.time_seconds_max as number | undefined)
  ? Math.round((task.budget?.time_seconds_max as number) / 60)
  : task.time_budget_seconds
    ? Math.round(task.time_budget_seconds / 60)
    : undefined,
budget_cost_usd: (task.budget?.cost_usd_max as number | undefined) ?? undefined,
budget_turns: (task.budget?.turns_max as number | undefined) ?? undefined,
budget_tokens_min: (task.budget?.tokens_min as number | undefined) ?? undefined,
budget_minutes_min: (task.budget?.time_seconds_min as number | undefined)
  ? Math.round((task.budget?.time_seconds_min as number) / 60)
  : undefined,
budget_on_overrun: task.budget?.on_overrun || task.budget_policy?.on_overrun || 'report',
budget_note: (task.budget?.note as string | undefined) || task.budget_policy?.note || '',
assignees: formatParticipantsForForm(editDraft.assignees || task.assignees || []),
mentions: formatParticipantsForForm(editDraft.mentions || task.mentions || []),
revision: task.revision || 1,
}
form.setFieldsValue(draftFormData)
setEditorContent(editDraft.content || editableContent)
} else {
setEditorContent(editableContent)
}
setTaskLoaded(true)
} else {
navigate('/todo-for-ai/pages/tasks')
}
} catch (error) {
console.error('加载任务失败:', error)
navigate('/todo-for-ai/pages/tasks')
} finally {
setLoading(false)
}
}

const handleSubmit = async (attachments: File[] = []) => {
try {
setLoading(true)
const values = await form.validateFields()
const taskData = {
project_id: values.project_id,
title: values.title?.trim() || undefined,
content: editorContent?.trim() || undefined,
status: values.status || 'todo',
priority: values.priority || 'medium',
due_date: values.due_date ? values.due_date.format('YYYY-MM-DD') : undefined,
tags: values.tags || [],
is_ai_task: values.is_ai_task || false,
required_capabilities: values.required_capabilities || [],
placement: buildPlacement(values),
...buildBudget(values),
assignees: parseParticipants(values.assignees),
mentions: parseParticipants(values.mentions),
expected_revision: values.revision,
}
let result
if (isEditMode && id) {
result = await updateTask(parseInt(id, 10), taskData)
if (result) {
await uploadAttachments(result.id, attachments)
clearEditDraft(parseInt(id, 10))
setLastSavedTime(new Date().toISOString())
setOriginalTaskContent(editorContent)
navigate(`/todo-for-ai/pages/tasks/${id}`)
}
} else {
result = await createTask(taskData as CreateTaskData)
if (result) {
await uploadAttachments(result.id, attachments)
if (taskData.project_id) {
clearDraft(taskData.project_id)
}
navigate(`/todo-for-ai/pages/tasks/${result.id}`)
}
}
} catch (error) {
console.error(isEditMode ? '更新任务失败:' : '创建任务失败:', error)
} finally {
setLoading(false)
}
}

const handleSubmitAndEdit = async (attachments: File[] = []) => {
try {
setLoading(true)
const values = await form.validateFields()
const taskData = {
project_id: values.project_id,
title: values.title?.trim() || undefined,
content: editorContent?.trim() || undefined,
status: values.status || 'todo',
priority: values.priority || 'medium',
due_date: values.due_date ? values.due_date.format('YYYY-MM-DD') : undefined,
tags: values.tags || [],
is_ai_task: values.is_ai_task || false,
required_capabilities: values.required_capabilities || [],
placement: buildPlacement(values),
...buildBudget(values),
assignees: parseParticipants(values.assignees),
mentions: parseParticipants(values.mentions),
expected_revision: values.revision,
}
let result
if (isEditMode && id) {
result = await updateTask(parseInt(id, 10), taskData)
if (result) {
await uploadAttachments(result.id, attachments)
clearEditDraft(parseInt(id, 10))
setOriginalTaskContent(taskData.content || '')
}
} else {
result = await createTask(taskData as CreateTaskData)
if (result) {
await uploadAttachments(result.id, attachments)
if (taskData.project_id) {
clearDraft(taskData.project_id)
}
navigate(`/todo-for-ai/pages/tasks/${result.id}/edit`)
}
}
} catch (error) {
console.error(isEditMode ? '保存任务失败:' : '创建任务失败:', error)
} finally {
setLoading(false)
}
}

const handleCancel = () => {
navigate(-1)
}

const handleCreateAndContinue = async (attachments: File[] = []) => {
try {
setLoading(true)
const values = await form.validateFields()
const taskData = {
project_id: values.project_id,
title: values.title?.trim() || undefined,
content: editorContent?.trim() || undefined,
status: values.status || 'todo',
priority: values.priority || 'medium',
due_date: values.due_date ? values.due_date.format('YYYY-MM-DD') : undefined,
tags: values.tags || [],
is_ai_task: values.is_ai_task || false,
required_capabilities: values.required_capabilities || [],
placement: buildPlacement(values),
...buildBudget(values),
assignees: parseParticipants(values.assignees),
mentions: parseParticipants(values.mentions),
}
const result = await createTask(taskData as CreateTaskData)
if (result) {
await uploadAttachments(result.id, attachments)
if (taskData.project_id) {
clearDraft(taskData.project_id)
}
if (taskData.project_id) {
navigate(`/todo-for-ai/pages/tasks/create?project_id=${taskData.project_id}&continue=true`)
} else {
navigate('/todo-for-ai/pages/tasks/create?continue=true')
}
}
} catch (error) {
console.error('创建任务失败:', error)
} finally {
setLoading(false)
}
}

useEffect(() => {
if (id) {
setIsEditMode(true)
setTaskLoaded(false)
loadTask(parseInt(id, 10))
} else {
// 检查是否是复制任务模式
const isCopyMode = searchParams.get('copy') === 'true'
if (isCopyMode) {
try {
const copyDataStr = sessionStorage.getItem('copyTaskData')
if (copyDataStr) {
const copyData = JSON.parse(copyDataStr)
// 复制来源可能是含 Agent 分节/历史信封的协同文档，统一归一化
const editableCopyContent = taskContentForEditing(copyData.content)
// 设置表单值
form.setFieldsValue({
project_id: copyData.project_id,
title: copyData.title,
content: editableCopyContent,
priority: copyData.priority || 'medium',
due_date: copyData.due_date ? dayjs(copyData.due_date) : null,
tags: copyData.tags || [],
is_ai_task: copyData.is_ai_task !== undefined ? copyData.is_ai_task : true,
assignees: formatParticipantsForForm(copyData.assignees || []),
mentions: formatParticipantsForForm(copyData.mentions || [])
})
// 设置编辑器内容
setEditorContent(editableCopyContent)
// 清除sessionStorage中的数据
sessionStorage.removeItem('copyTaskData')
}
} catch (error) {
console.warn('Failed to load copy task data:', error)
}
}
}
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [id, searchParams, form])

// Suppress unused variable warnings for loadDraft
void loadDraft

return {
form,
loading,
isEditMode,
editorContent,
setEditorContent,
taskLoaded,
originalTaskContent,
isAutoSaving,
lastSavedTime,
defaultProjectId,
handleSubmit,
handleSubmitAndEdit,
handleCancel,
handleCreateAndContinue,
debouncedSaveDraft,
debouncedSaveEditDraft,
debouncedAutoSave,
performAutoSave,
clearDraft,
clearEditDraft,
}
}