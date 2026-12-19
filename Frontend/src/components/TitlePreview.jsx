import { useLayoutEffect, useRef, useState } from 'react'
import TitledName from './TitledName.jsx'
import './TitlePreview.css'

export default function TitlePreview({ title }) {
  const boxRef = useRef(null)
  const textRef = useRef(null)
  const [fit, setFit] = useState(1)

  useLayoutEffect(() => {
    const box = boxRef.current
    const text = textRef.current
    if (!box || !text || typeof ResizeObserver === 'undefined') return undefined

    function measure() {
      const style = getComputedStyle(box)
      const room = box.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
      const width = text.offsetWidth
      if (room <= 0 || width <= 0) return
      setFit((current) => Math.min(1, (current * room) / width))
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    return () => observer.disconnect()
  }, [title])

  return (
    <span className="title-preview" ref={boxRef}>
      <span className="title-preview-text" ref={textRef} style={{ '--fit': fit }}>
        <TitledName name={title} title={title} />
      </span>
    </span>
  )
}
