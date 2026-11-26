import type { SVGProps } from 'react'

const paths = {
  arcade: <><path d="M7 7h10a4 4 0 0 1 4 3.5l1 5a2.5 2.5 0 0 1-4 2.4l-3-2.4H9l-3 2.4a2.5 2.5 0 0 1-4-2.4l1-5A4 4 0 0 1 7 7Z"/><path d="M7 10v5m-2.5-2.5h5m6-1.5h.01m3 3h.01"/></>,
  trophy: <><path d="M8 21h8m-4-5v5M7 4h10v6a5 5 0 0 1-10 0V4Zm0 2H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4"/></>,
  audio: <><path d="M4 9v6h4l5 4V5L8 9H4Zm12 1a3 3 0 0 1 0 4m2-6a6 6 0 0 1 0 8"/></>,
  mute: <><path d="M4 9v6h4l5 4V5L8 9H4Zm12 1 5 5m0-5-5 5"/></>,
  fullscreen: <path d="M9 4H4v5m11-5h5v5m0 6v5h-5m-6 0H4v-5"/>,
  window: <path d="M4 9h5V4m11 5h-5V4m0 16v-5h5m-16 0h5v5"/>,
  person: <><circle cx="12" cy="8" r="3"/><path d="M5 20v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2"/></>,
  edit: <><path d="m13 6 5 5M4 20l5-1L20 8a2 2 0 0 0 0-3l-1-1a2 2 0 0 0-3 0L5 15l-1 5Z"/></>,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6"/>,
  back: <path d="M20 12H5m6-6-6 6 6 6"/>,
  down: <path d="m6 9 6 6 6-6"/>,
  play: <path d="m9 5 11 7-11 7V5Z" fill="currentColor" strokeWidth="1"/>,
  pause: <><path d="M9 5v14m6-14v14" strokeWidth="3"/></>,
  clock: <><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  bolt: <path d="m13 2-8 12h6l-1 8 9-13h-6l1-7Z"/>,
  shield: <path d="m12 3 7 3v5c0 4-3 7-7 10-4-3-7-6-7-10V6l7-3Z"/>,
  target: <><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v4m0 14v4M1 12h4m14 0h4"/></>,
  check: <path d="m5 12 4 4L19 6"/>,
  retry: <><path d="M20 11a8 8 0 1 1-4-6.9L20 7m0-5v5h-5"/></>,
  settings: <><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="currentColor"/><circle cx="15" cy="12" r="2" fill="currentColor"/><circle cx="10" cy="18" r="2" fill="currentColor"/></>,
}

export type IconName = keyof typeof paths
export function Icon({ name, ...props }: SVGProps<SVGSVGElement> & { name: IconName }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{paths[name]}</svg>
}

export function Mark() {
  return <svg className="brand-mark" viewBox="0 0 40 40" aria-hidden="true">
    <path d="M11 3h21l6 7v19l-9 8H8l-6-7V12Z" fill="#102832" stroke="#4be7ff" strokeWidth="1.4"/>
    <path d="M17 10h13l3 5H19l-6 6 1 5h8l4-4h-6l4-4h10l-2 8-7 6H11l-4-9Z" fill="#6cecfd"/>
    <path d="M2 29v-6m33-13 3 4v6" stroke="#c8fcff" strokeWidth="2"/>
  </svg>
}
