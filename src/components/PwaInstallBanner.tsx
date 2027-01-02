import { useState, useEffect } from 'react'
import { isIOS, isStandalone } from '../lib/versionCheck'

/** Аккуратная сворачивающая памятка в стиле Apple: кремово-жёлтая карточка с иконкой public/logo.png и кнопкой закрытия «×». */
export function PwaInstallBanner({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null)

  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault()
      setDeferredPrompt(e as any)
      sessionStorage.setItem('justnotes:install-hint', 'dismissed-after-install-attempt')
    }
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
  }, [])

  const shouldShow = visible && !isStandalone() && !sessionStorage.getItem('justnotes:install-hint')
  if (!shouldShow) return null

  const isIOS_ = isIOS()
  const installText = isIOS_
    ? 'Установите JustNotes на экран: нажмите кнопку „Поделиться“ внизу браузера и выберите „На экран Домой“.'
    : 'Установите JustNotes как приложение: нажмите меню браузера (⋮) → „Установить приложение“'

  return (
    <div className="fixed top-4 left-4 right-4 z-50 px-4 sm:max-w-[340px] sm:mx-auto sm:left-auto sm:top-8 sm:right-auto">
      <div className="flex items-start gap-3 border border-sep rounded-2xl bg-bg p-3 shadow-2xl border">
        <img src="./logo.png" alt="JustNotes" className="h-8 w-8 shrink-0 rounded-lg" />
        <div className="flex-1 min-w-0">
          <p className="text-[13px] text-ink leading-5">{installText}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть"
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-ink2/60 hover:bg-fill transition-colors"
        >
          <span className="text-[13px] font-bold">×</span>
        </button>
      </div>
      {deferredPrompt && (
        <div className="mt-3 flex justify-center">
          <button
            type="button"
            onClick={() => {
              void deferredPrompt.prompt()
              sessionStorage.setItem('justnotes:install-hint', 'dismissed-after-install-attempt')
            }}
            className="flex h-9 w-[120px] items-center justify-center rounded-lg px-3 bg-accent text-xs font-semibold text-white shadow-sm active:bg-accent-pressed"
          >
            Установить
          </button>
        </div>
      )}
    </div>
  )
}
