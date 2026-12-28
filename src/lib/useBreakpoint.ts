import { useEffect, useState } from 'react'

export type Breakpoint = 'mobile' | 'tablet' | 'desktop'

export function useBreakpoint(): Breakpoint {
  const [bp, setBp] = useState<Breakpoint>(() => {
    if (typeof window === 'undefined') return 'desktop'
    const w = window.innerWidth
    if (w < 768) return 'mobile'
    if (w < 1024) return 'tablet'
    return 'desktop'
  })

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)')
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setBp('desktop')
      else if (window.innerWidth >= 768) setBp('tablet')
      else setBp('mobile')
    }
    mq.addEventListener('change', onChange)
    const onResize = () => {
      if (window.innerWidth >= 1024) setBp('desktop')
      else if (window.innerWidth >= 768) setBp('tablet')
      else setBp('mobile')
    }
    window.addEventListener('resize', onResize)
    return () => {
      mq.removeEventListener('change', onChange)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  return bp
}
