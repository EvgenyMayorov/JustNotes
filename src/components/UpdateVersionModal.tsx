import { FC, useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { getRemoteVersion, isNewer } from '../lib/versionCheck'
import { APP_VERSION } from '../lib/version'

export const UpdateVersionModal: FC<{ onClose: () => void }> = ({ onClose }) => {
  const [open, setOpen] = useState(false)
  const [remote, setRemote] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    const check = async () => {
      const v = await getRemoteVersion()
      if (cancelled) return
      setRemote(v)
      if (v && isNewer(v, APP_VERSION)) setOpen(true)
    }
    check()
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void check()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  const updateNow = async () => {
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration()
        await reg?.unregister()
        const names = await caches.keys()
        await Promise.all(names.map((name) => caches.delete(name)))
      }
    } catch { /* ignore */ }
    location.reload()
  }

  if (!open || !remote) return null
  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4">
      <div className="fade-in absolute inset-0 bg-black/40" />
      <div className="pop-in relative w-full max-w-[300px] overflow-hidden rounded-2xl bg-card text-center shadow-2xl border border-sep">
        <div className="px-6 pt-6 pb-3">
          <Download size={34} className="mx-auto mb-2 text-accent" />
          <h2 className="text-[17px] font-semibold">Доступна новая версия JustNotes</h2>
          <p className="mt-1 text-[14px] text-ink2">v{remote}</p>
          <p className="mt-3 text-[13px] text-ink2 leading-6">
            Чтобы изменения применились, полностью закройте приложение (выгрузите его из памяти телефона) и откройте заново, либо нажмите кнопку «Обновить сейчас».
          </p>
        </div>
        <div className="border-t border-sep flex gap-2">
          <button type="button" onClick={() => { onClose(); setOpen(false) }} className="h-12 flex-1 text-[17px] text-accent active:bg-fill">Позже</button>
          <button type="button" onClick={updateNow} className="h-12 flex-1 border-l border-sep text-[17px] font-bold text-accent active:bg-fill disabled:opacity-40">Обновить сейчас</button>
        </div>
      </div>
    </div>
  )
}
