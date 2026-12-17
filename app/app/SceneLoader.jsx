'use client'

import Tour from './Tour'
import { useEffect, useState } from 'react'

// The single-page scene owns its WebGL context until pagehide.
let startup

export default function SceneLoader() {
  const [status, setStatus] = useState({ label: '正在啟動街區…', percent: 0 })
  const [error, setError] = useState('')
  useEffect(() => {
    if (process.env.NODE_ENV === 'development') window.dispatchEvent(new Event('walk:hydrated'))
    let active = true
    const lost = () => setError('顯示資源中斷')
    window.addEventListener('walk:contextlost', lost)
    const update = (event) => setStatus(event.detail)
    window.addEventListener('walk:progress', update)
    startup ??= import('../main.js').then((scene) => scene.init())
    startup
      .then(() => {
        if (active) setStatus(null)
      })
      .catch((reason) => {
        if (active) {
          console.error(reason)
          setError(reason.message)
        }
      })
    return () => {
      active = false
      window.removeEventListener('walk:contextlost', lost)
      window.removeEventListener('walk:progress', update)
    }
  }, [])

  if (!status && !error) return <Tour />
  return (
    <div
      id="load"
      role="status"
      className="fixed top-[45%] left-1/2 z-10 min-w-[260px] -translate-x-1/2 rounded-[14px] bg-[#153e37] px-[25px] py-[15px] text-center text-white"
    >
      {error ? (
        <>
          場景載入失敗 · {error}
          <button onClick={() => location.reload()}>重新載入</button>
        </>
      ) : (
        <>
          <span id="stage">
            {status.label}
            {status.percent > 0 && ' · ' + status.percent + '%'}
          </span>
          <progress max="100" value={status.percent} />
        </>
      )}
    </div>
  )
}
