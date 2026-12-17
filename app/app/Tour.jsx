'use client'

import { useEffect, useRef, useState } from 'react'
import { icons } from '../icons'
import { english } from '../language'

const key = 'kh.tour.1'

export default function Tour() {
  const dialog = useRef(null)
  const [index, setIndex] = useState(0)
  const en = english()
  const steps = en
    ? [
        [
          'walk',
          'Welcome to Kaohsiung',
          'Drag to orbit and scroll to zoom. Choose Walk and use WASD to move. On a phone, slide on the left to move and on the right to look around.',
        ],
        [
          'map',
          'Choose a destination',
          'Click the compass or press M. Zoom in, select a location and confirm with Go. Switch on the land use legend to explore zoning.',
        ],
        [
          'sun',
          'Explore sunlight',
          'Set the date and time at the bottom left. Open Research and select a turquoise dot to see sunlight hours and solar radiation. Press Esc for settings.',
        ],
      ]
    : [
        [
          'walk',
          '歡迎來到高雄漫步',
          '拖曳畫面旋轉鳥瞰視角，滾輪縮放。切換「步行」後用 WASD 移動。手機用左半邊滑動行走，右半邊滑動轉頭。',
        ],
        [
          'map',
          '選個地方開始逛',
          '點右上角羅盤或按 M 開啟地圖。放大後點選目的地，按「傳送」抵達附近。開啟「土地利用圖例」可查看使用分區。',
        ],
        [
          'sun',
          '看看街道的日照',
          '在左下角調整日期與時間，開啟「研究分析」，點選亮青色採樣點查看日照時數與輻射量。按 Esc 可開啟設定。',
        ],
      ]

  const [symbol, title, body] = steps[index]
  const last = index === steps.length - 1

  useEffect(() => {
    const panel = dialog.current
    const replay = document.getElementById('tourReplay')
    function open() {
      replay.closest('dialog').close()
      setIndex(0)
      panel.showModal()
    }
    replay.addEventListener('click', open)
    if (en) replay.textContent = 'Replay tour'
    let seen = false
    try {
      seen = localStorage.getItem(key) === 'done'
    } catch {}
    if (!seen && !panel.open) panel.showModal()
    return () => replay.removeEventListener('click', open)
  }, [en])

  function remember() {
    try {
      localStorage.setItem(key, 'done')
    } catch {}
  }

  return (
    <dialog
      ref={dialog}
      id="welcome"
      aria-labelledby="tourTitle"
      onClose={remember}
    >
      <div className="row flex items-center gap-2">
        <span id="tourIcon">
          <svg
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d={icons[symbol]} />
          </svg>
        </span>
        <strong id="tourCount">
          {index + 1} / {steps.length}
        </strong>
        <button id="tourSkip" onClick={() => dialog.current.close()}>
          {en ? 'Skip' : '略過'}
        </button>
      </div>
      <div aria-live="polite">
        <h2 id="tourTitle">{title}</h2>
        <p id="tourBody">{body}</p>
      </div>
      <div className="row flex items-center gap-2">
        <button
          id="tourBack"
          disabled={index === 0}
          onClick={() => setIndex(index - 1)}
        >
          {en ? 'Back' : '上一步'}
        </button>
        <button
          id="tourNext"
          autoFocus
          onClick={() => (last ? dialog.current.close() : setIndex(index + 1))}
        >
          {last
            ? en
              ? 'Start exploring'
              : '開始漫步'
            : en
              ? 'Next'
              : '下一步'}
        </button>
      </div>
    </dialog>
  )
}
