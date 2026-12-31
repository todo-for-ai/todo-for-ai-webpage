import React from 'react'

import { useTranslation } from '../i18n/hooks/useTranslation'
import { AuthGuard } from '../components/AuthGuard'
import { useUserManagement } from '../hooks/useUserManagement'
import { UserStatsCards } from '../components/UserManagement/UserStatsCards'
import { UserFilters } from '../components/UserManagement/UserFilters'
import { UserTable } from '../components/UserManagement/UserTable'
import { PageHeader, TermText } from '../components/common'


const UserManagement: React.FC = () => {
  const { t } = useTranslation('userManagement')
  const {
    users,
    loading,
    pagination,
    filters,
    stats,
    currentUserId,
    loadUsers,
    handleSearch,
    handleStatusFilter,
    handleRoleFilter,
    handleUpdateUserStatus,
    setPagination
  } = useUserManagement()

  const handleTableChange = (page: number, pageSize: number) => {
    setPagination(prev => ({ ...prev, current: page, pageSize: pageSize || 20 }))
  }

  return (
    <AuthGuard requireAuth requireAdmin>
      <div className="page-container">
        <PageHeader
          title={t('title')}
          summary={<TermText text={t('description')} only={['role', 'permission']} />}
        />

        <UserStatsCards stats={stats} tp={t} />

        <UserFilters
          filters={filters}
          loading={loading}
          onSearch={handleSearch}
          onStatusFilter={handleStatusFilter}
          onRoleFilter={handleRoleFilter}
          onRefresh={loadUsers}
          tp={t}
        />

        <UserTable
          users={users}
          loading={loading}
          pagination={pagination}
          currentUserId={currentUserId}
          onUpdateUserStatus={handleUpdateUserStatus}
          onChange={handleTableChange}
          tp={t}
        />
      </div>
    </AuthGuard>
  )
}

export default UserManagement
