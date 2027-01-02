import { FC, useState } from 'react'
import { Loader2 } from 'lucide-react'

export const UpdateVersionModal: FC<{
  version: string | null
  onClose: () => void
}> = ({ version, onClose }) => {
  const [updating, setUpdating] = useState(false)

  const handleUpdate = async () => {
    setUpdating(true)
    // Даём индикатору загрузки успеть отрисоваться перед перезагрузкой
    await new Promise((resolve) => setTimeout(resolve, 50))
    try {
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        const registration = await navigator.serviceWorker.getRegistration()
        await registration?.update()
        await registration?.unregister()
      }
      if (typeof caches !== 'undefined') {
        const names = await caches.keys()
        await Promise.all(names.map((name) => caches.delete(name)))
      }
    } catch {
      // Ошибки очистки кэша не критичны — перезагружаемся всё равно
    }
    window.location.reload()
  }

  if (!version) return null
  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4">
      {/* Полупрозрачное затемнение с размытием (iOS backdrop) */}
      <div className="fade-in absolute inset-0 bg-black/30 backdrop-blur-[2px]" />
      <div className="pop-in relative w-full max-w-[300px] overflow-hidden rounded-[14px] border border-sep bg-bg backdrop-blur-md shadow-xl">
        <div className="px-5 pt-5 pb-4 text-center">
          <img
            src="./logo.png"
            alt="JustNotes"
            className="mx-auto h-[44px] w-[44px] rounded-[10px] object-cover"
          />
          <h2 className="mt-4 text-[17px] font-semibold text-ink">Доступна новая версия</h2>
          <p className="mt-2 text-[13px] text-ink2 leading-snug">
            Версия {version} готова к установке. Обновите приложение, чтобы получить последние улучшения.
          </p>
        </div>
        <div className="border-t border-sep grid grid-cols-2">
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex items-center justify-center text-[17px] text-ink2 active:bg-[#F2EDD6]"
          >
            Позже
          </button>
          <button
            type="button"
            onClick={handleUpdate}
            disabled={updating}
            className="h-11 border-l border-sep flex items-center justify-center text-[17px] font-semibold text-accent active:bg-[#FFF1DD] disabled:opacity-60"
          >
            {updating ? (
              <>
                <Loader2 size={16} className="mr-2 animate-spin" />
                Обновление…
              </>
            ) : (
              'Обновить'
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
