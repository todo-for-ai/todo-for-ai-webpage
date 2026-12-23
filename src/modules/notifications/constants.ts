export const notificationLevelColorMap: Record<string, string> = {
  success: 'green',
  warning: 'orange',
  error: 'red',
  info: 'blue',
}

/** 通知级别对应的圆点/文本色（与 antd Tag 配色保持一致）。 */
export const notificationLevelDotColorMap: Record<string, string> = {
  success: '#52c41a',
  warning: '#faad14',
  error: '#ff4d4f',
  info: '#1677ff',
}

export const notificationLevelLabelMap: Record<string, string> = {
  success: '成功',
  warning: '警告',
  error: '错误',
  info: '提示',
}

export const notificationCategoryLabelMap: Record<string, string> = {
  task: '任务',
  agent: '个人助理',
  system: '系统',
  message: '站内信',
  other: '其他',
}

export const notificationCategoryOptions = [
  { label: '全部类别', value: 'all' },
  { label: '任务', value: 'task' },
  { label: '个人助理', value: 'agent' },
  { label: '站内信', value: 'message' },
]

export const notificationChannelTypeOptions = [
  { label: 'Webhook', value: 'webhook' },
  { label: '飞书', value: 'feishu' },
  { label: '企业微信', value: 'wecom' },
  { label: '钉钉', value: 'dingtalk' },
]
