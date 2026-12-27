import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './styles/flat-design.css' // 全局扁平化样式
import './styles/mario-theme.css' // 皮肤变量缺省（:root）与全局组件皮肤规则
import './i18n' // 初始化i18n
import App from './App.tsx'
import { LanguageProvider } from './contexts/LanguageContext'
import { loadGAScript } from './utils/analytics'
import { ThemeBridge } from './theme/ThemeBridge'

// 初始化Google Analytics
loadGAScript().catch(error => {
  console.warn('[GA] Failed to load Google Analytics:', error)
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LanguageProvider>
      <ThemeBridge>
        <App />
      </ThemeBridge>
    </LanguageProvider>
  </StrictMode>,
)
