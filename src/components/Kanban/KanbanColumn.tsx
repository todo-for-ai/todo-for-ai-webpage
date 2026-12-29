import { useDroppable } from '@dnd-kit/core'
import { Tips } from '../common'
import { Card, Typography, Badge, Button, Spin } from 'antd'
import { PlusOutlined } from '@ant-design/icons'
import { useTranslation } from '../../i18n/hooks/useTranslation'

const { Title } = Typography

/** 看板列的悬停说明：讲清这个状态「意味着谁该动手」 */
const COLUMN_TIP: Record<string, string> = {
  todo: '待办：还没开始，等负责人或 Agent 领取。',
  in_progress: '进行中：有人或 Agent 正在执行，拖到别的列会改变任务状态。',
  blocked: '阻塞：被外部条件卡住（等他人、等审批、等依赖），解除后才能继续。',
  review: '待审核：Agent 已交付产出，等人工核对证据后通过或驳回。',
  done: '已完成：产出确认无误，任务关闭。',
}

interface KanbanColumnProps {
  id: string
  title: string
  color: string
  count: number
  loading?: boolean
  children: React.ReactNode
  onAddTask?: () => void
}

const KanbanColumn: React.FC<KanbanColumnProps> = ({
  id,
  title,
  color,
  count,
  loading = false,
  children,
  onAddTask,
}) => {
  const { tc } = useTranslation()
  const { setNodeRef, isOver } = useDroppable({
    id,
  })

  return (
    <div
      ref={setNodeRef}
      style={{
        minWidth: 300,
        maxWidth: 300,
        height: 'fit-content',
        minHeight: 400,
      }}
    >
      <Card
        size="small"
        style={{
          backgroundColor: isOver ? '#f0f8ff' : color,
          border: isOver ? '2px dashed var(--mario-green, #349439)' : '1px solid #d9d9d9',
          transition: 'all 0.2s ease',
          height: '100%',
        }}
        bodyStyle={{ padding: '12px' }}
      >
        {/* 列标题（悬停/聚焦列名可看该状态的解释，术语来自 glossary.taskStatus 系列） */}
        <div style={{ 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center',
          marginBottom: '12px',
          paddingBottom: '8px',
          borderBottom: '1px solid #f0f0f0'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Tips tipId={`kanban.column.${id}`} content={COLUMN_TIP[id]}>
              <Title level={5} style={{ margin: 0, fontSize: '14px', fontWeight: 600 }}>
                {title}
              </Title>
            </Tips>
            <Badge 
              count={count} 
              style={{ 
                backgroundColor: '#f0f0f0', 
                color: '#666',
                fontSize: '11px',
                minWidth: '18px',
                height: '18px',
                lineHeight: '18px'
              }} 
            />
          </div>
          
          {onAddTask && (
            <Button
              type="text"
              size="small"
              icon={<PlusOutlined />}
              onClick={onAddTask}
              style={{ 
                color: '#666',
                fontSize: '12px',
                padding: '2px 4px',
                height: 'auto'
              }}
            />
          )}
        </div>

        {/* 任务列表 */}
        <div style={{ 
          minHeight: 300,
          position: 'relative'
        }}>
          {loading ? (
            <div style={{ 
              display: 'flex', 
              justifyContent: 'center', 
              alignItems: 'center',
              height: 200
            }}>
              <Spin />
            </div>
          ) : (
            <div style={{ 
              display: 'flex', 
              flexDirection: 'column', 
              gap: '8px' 
            }}>
              {children}
            </div>
          )}
          
          {/* 拖拽提示 */}
          {isOver && (
            <div style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'color-mix(in srgb, var(--mario-green, #349439) 10%, transparent)',
              border: '2px dashed var(--mario-green, #349439)',
              borderRadius: '6px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--mario-green, #349439)',
              fontSize: '14px',
              fontWeight: 500,
              pointerEvents: 'none',
            }}>
              {tc('kanban.dropHere')}
            </div>
          )}
        </div>
      </Card>
    </div>
  )
}

export default KanbanColumn
