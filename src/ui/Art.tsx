import { useId } from 'react'
import type { GameId } from '../config'

const artColors = { overdrive: ['#06131e', '#0a3147', '#5be9ff'], parry: ['#101020', '#251643', '#bf9bff'], clutch: ['#140f1a', '#372034', '#ffa189'] }

export function GameArt({ game }: { game: GameId }) {
  const id = useId()
  const [base, middle, accent] = artColors[game]
  return <svg className={`game-art art-${game}`} viewBox="0 0 400 186" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <defs>
      <radialGradient id={`${id}-ambient`} cx="50%" cy="56%" r="75%"><stop stopColor={middle}/><stop offset=".8" stopColor={base}/></radialGradient>
      <linearGradient id={`${id}-metal`} x2=".95" y2="1"><stop stopColor={accent}/><stop offset=".31" stopColor={middle}/><stop offset=".66" stopColor={base}/><stop offset="1" stopColor={accent}/></linearGradient>
      <linearGradient id={`${id}-light`}><stop stopColor={accent} stopOpacity="0"/><stop offset=".55" stopColor={accent} stopOpacity=".36"/><stop offset="1" stopColor="#f8feff"/></linearGradient>
      <pattern id={`${id}-grid`} width="19" height="19" patternUnits="userSpaceOnUse"><path d="M19 0H0v19" stroke={accent} strokeOpacity=".12" fill="none" strokeWidth=".75"/></pattern>
      <filter id={`${id}-glow`} x="-50%" y="-80%" width="200%" height="260%"><feGaussianBlur stdDeviation="4"/></filter>
    </defs>
    <path d="M0 0h400v186H0z" fill={`url(#${id}-ambient)`} />
    <path d="M0 0h400v186H0z" fill={`url(#${id}-grid)`}/>
    <path d="M0 160 140 55m-92 131L198 52m153 134L243 54m149 103L265 58M0 127h400M0 102h400M0 147h400M0 177h400" fill="none" stroke={accent} strokeOpacity=".09"/>
    <g fill={accent} opacity=".55" className="art-sparks">
      <circle cx="58" cy="45" r="1.5"/><circle cx="333" cy="37" r="1"/><circle cx="346" cy="135" r="2"/>
      <circle cx="63" cy="130" r="1.2"/><circle cx="303" cy="147" r="1"/><circle cx="107" cy="52" r="1.3"/>
      <path d="M95 124h13v1H95zm199-82h11v1h-11zm25 31h5v1h-5zm-185 82h13v1h-13z"/>
    </g>
    {game === 'overdrive' ? <>
      <g transform="translate(212 93) rotate(-24)">
        <ellipse cx="-16" cy="5" rx="125" ry="47" fill="none" stroke={accent} strokeOpacity=".18" strokeDasharray="13 5 2 6"/>
        <path className="jet-wake" d="M-142-7-49-13-23-3l-8 14-126 10 83-17Z" fill={accent} opacity=".55" filter={`url(#${id}-glow)`}/>
        <path d="M-153-15-33-11-21-3-43 2-134 1l70-7Zm13 41 91-23 17 6-30 11Z" fill={`url(#${id}-light)`}/>
        <g className="ship-preview">
          <path d="m97 0-61 23-18 0-57 33 6-29 15-18-34-9 34-9-15-18-6-29 57 33h18Z" fill={`url(#${id}-metal)`} stroke="#69ecff" strokeWidth="1.35"/>
          <path d="m90 0-71-13-37 6L-39 0l21 7 37 6Z" fill="#c2faff" fillOpacity=".52"/>
          <path d="m54 0-30-7-31 4-11 3L-7 3l31 4Z" fill="#edffff"/>
          <path d="m-35-52 27 18 16 14-22-7-14-10Zm0 104 27-18 16-14-22 7-14 10Z" fill="#53e7ff" fillOpacity=".68"/>
          <path d="m-13-17 15 2m-15 32 15-2M43-13l18 4m-18 22 18-4" stroke="#a3f6ff" strokeWidth="1.4"/>
          <path d="m-31-7 14 3m-14 11 14-3" stroke="#e0ffff" strokeWidth="2.5"/>
        </g>
      </g>
      <g className="crystal-preview" fill="#ffc66d" stroke="#fff3b7" strokeWidth=".8">
        <path d="m91 52 7 10-7 11-7-11zM307 108l9 13-9 14-9-14zM353 54l4 7-4 7-4-7z"/>
        <path d="m90 52 1 21m216 35v27" stroke="#fffbe3"/>
      </g>
    </> : game === 'parry' ? <>
      <g className="parry-radar" transform="translate(200 96)" fill="none" stroke={accent}>
        <circle r="81" strokeOpacity=".41" strokeDasharray="13 4 2 6"/><circle r="66" strokeOpacity=".45"/>
        <circle r="54" strokeOpacity=".24" strokeWidth="2"/><circle r="87" strokeOpacity=".11"/>
        <path d="M-113 0h226M0-86V86M-65-65 65 65m0-130L-65 65" strokeOpacity=".17"/>
        <path d="M-75-36a83 83 0 0 1 45-42m106 113a83 83 0 0 1-45 42" strokeWidth="3"/>
      </g>
      <circle className="parry-preview-pulse" cx="200" cy="96" r="73" fill="none" stroke="#d6baff" strokeWidth="2"/>
      <g className="parry-arrows" fill="#d4baff" fillOpacity=".7" stroke="#e7daff" strokeWidth="1.2">
        <path d="m91 96 14-10v6h14v8h-14v6Z"/><path d="m309 96-14-10v6h-14v8h14v6Z"/>
        <path d="m200 26 8 11h-5v9h-6v-9h-5Z"/><path d="m200 166 8-11h-5v-9h-6v9h-5Z"/>
      </g>
      <g transform="translate(200 91)">
        <path d="m-62 72 11-36 29-13h44l29 13 11 36-30 11h-64Z" fill={`url(#${id}-metal)`} stroke="#9574d8"/>
        <path d="m-52 46 28-15 12 12-12 20-36 9Zm104 0L24 31 12 43l12 20 36 9Z" fill="#60418f" stroke="#b291eb"/>
        <path d="m-31-22 11-21h40l11 21v29L20 25 0 34-20 25-31 7Z" fill={`url(#${id}-metal)`} stroke="#c49eff" strokeWidth="1.6"/>
        <path d="M-37-11h10v27h-9l-5-9V-5Zm74 0H27v27h9l5-9V-5Z" fill="#8157be" stroke="#bb9aff"/>
        <path d="m-24-16 9-17h30l9 17-24-7Z" fill="#ad83ee" fillOpacity=".63"/>
        <path d="m-26-11 26 7 26-7-8 15-18 5-18-5Z" fill="#cb9fff" filter={`url(#${id}-glow)`}/>
        <path d="m-26-11 26 7 26-7-6 9-20 5-20-5Z" fill="#efe5ff"/>
        <path d="m-22 12 12 8h20l12-8-7 12L0 30l-15-6Z" fill="#8963ce"/>
      </g>
    </> : <>
      <g transform="translate(201 100)" stroke={accent} fill="none">
        <circle r="73" opacity=".24"/><circle r="88" opacity=".28" strokeDasharray="20 6 2 5"/>
        <circle r="58" opacity=".14"/><path d="M-122 0h244M0-86V86" opacity=".22"/>
      </g>
      <g className="combat-bolts" stroke="#ff9f81" strokeWidth="1.5" opacity=".85">
        <path d="M248 71h89m-55 14h101m-120 13h59m-62-39h64"/><path d="m349 72 29-11m-65 95 48-16m-218-83-71-16" opacity=".46"/>
      </g>
      <g transform="translate(178 96) rotate(-9)">
        <path d="m-62 74 7-45 22-14 17-12h39l10 19 20 9 2 44-37 13-45-2Z" fill={`url(#${id}-metal)`} stroke="#e58f84" strokeWidth="1.5"/>
        <path d="m-31 24 21 28h25l10-28 17 10-8 42-27 7-34-6-17-35Z" fill="#512c3d" stroke="#bf685d"/>
        <path d="m-31-28 14-13h30l15 15 5 26-15 18h-31L-32 4Z" fill={`url(#${id}-metal)`} stroke="#ffa58f" strokeWidth="1.5"/>
        <path d="m-23-18 12-9 19-2 14 13-15 3-11 7-17-2Z" fill="#ffaf96" fillOpacity=".33"/>
        <path d="m-21-3 19 0 12-8 16-2-1 11L7 7-17 5Z" fill="#ffc4a9"/>
        <path d="M-46 44-9 30 32 14l32 21-26 29-53 2Z" fill="#713d48" stroke="#ff9d87"/>
        <path d="m-16 35 32-17 17-18 68 6 5 8 39 3-1 15-41 2-11 8-57-9-16 12-8 15-16-4-1-13Z" fill={`url(#${id}-metal)`} stroke="#ffb29d" strokeWidth="1.5"/>
        <path d="m35 8 62 5 11 10 34 0M31 22l56 5" fill="none" stroke="#ffd1be" strokeWidth="2"/>
        <path d="m44 13 29 3-3 6-29-3Z" fill="#ffb390"/>
        <path d="M144 17 173 25 144 33 152 25Z" fill="#ffe4c8" opacity=".73"/>
      </g>
    </>}
    <path d="M12 24V12h17m342 0h17v12M12 161v13h17m342 0h17v-13" fill="none" stroke={accent} strokeOpacity=".43"/>
  </svg>
}

export function HeroArt() {
  return <svg className="hero-art" viewBox="0 0 665 315" aria-hidden="true">
    <defs>
      <radialGradient id="hero-aura"><stop stopColor="#119eb8" stopOpacity=".43"/><stop offset="1" stopColor="#071421" stopOpacity="0"/></radialGradient>
      <linearGradient id="hero-metal" x2="1" y2="1"><stop stopColor="#d4fdff"/><stop offset=".32" stopColor="#60eeff"/><stop offset=".8" stopColor="#12a9cf"/><stop offset="1" stopColor="#0b6888"/></linearGradient>
      <linearGradient id="hero-depth" x2=".6" y2="1"><stop stopColor="#237e9e"/><stop offset="1" stopColor="#0a293f"/></linearGradient>
      <filter id="hero-blur" x="-25%" y="-60%" width="150%" height="220%"><feGaussianBlur stdDeviation="10"/></filter>
    </defs>
    <ellipse cx="358" cy="153" rx="306" ry="157" fill="url(#hero-aura)"/>
    <g className="hero-grid" stroke="#64dffa" strokeWidth=".85" fill="none" opacity=".19">
      <path d="M366 88-7 298m373-210L96 315M366 88 202 315M366 88l-67 227m67-227 36 227M366 88l140 227M366 88l243 227M366 88l350 227M0 282h665M15 257h650M55 237h610M95 219h568M129 204h524M162 190h461M204 173h374M251 151h293M280 132h226"/>
    </g>
    <g transform="translate(354 224)">
      <ellipse rx="195" ry="46" stroke="#16708b" strokeWidth="1" fill="#081a27" fillOpacity=".59"/>
      <ellipse rx="173" ry="39" stroke="#39d8f4" strokeWidth="1.2" fill="none" strokeDasharray="45 10 4 13" className="hero-dash"/>
      <ellipse rx="147" ry="31" stroke="#3988a5" fill="none" strokeWidth="1.2"/>
      <ellipse rx="115" ry="23" stroke="#43e1fb" fill="#19cbff" fillOpacity=".07"/>
      <ellipse rx="86" ry="15" fill="#36ddff" opacity=".38" filter="url(#hero-blur)"/>
      <path d="M-224 0H-185m370 0h39M0 54v14m0-136v14" stroke="#43d9f7" opacity=".6"/>
    </g>
    <g className="hero-emblem" transform="translate(347 126) rotate(-9)">
      <path d="M-63-81h91l32 30V24l-23 42H-52l-30-30 22-26 19 11h57l9-21h-76l-32-29v-29Z" fill="#24cfff" opacity=".29" filter="url(#hero-blur)"/>
      <path d="M-54-73h89l37 31v73L47 74H-39L-80 43l21-25 27 14h54l10-22h-73l-43-34v-33Z" fill="url(#hero-depth)" stroke="#49b9db" strokeWidth="1.3"/>
      <path d="M-64-83h89l36 32v73L37 65h-89l-32-28 21-25 18 9h59l13-23h-79l-32-30v-30Zm15 26-9 11 13 14h72v-12L13-57Z" fill="url(#hero-metal)" fillRule="evenodd" stroke="#a5f8ff" strokeWidth="1.7" strokeLinejoin="round"/>
      <path d="M-62-77h84l33 28M54 22 33 59h-83m-27-92 26 24h85M-43-51h52l11 10" fill="none" stroke="#e1fdff" strokeWidth="1" strokeOpacity=".64"/>
      <path d="m-52 65 13 9m76-9 10 9m14-52 11 9m-72-5h14" stroke="#64e4ff" strokeOpacity=".68"/>
    </g>
    <g stroke="#4ae4fb" strokeWidth="1.3" fill="none" opacity=".57">
      <path d="M153 114h16l12-12h36m276-17h28l14-13h24m-70 77h19l18 18h34m-401 16h21l17-13h22"/>
      <path d="M151 110v8m413-50v8m6 88v8M85 105h10m-5-5v10m458 90h11m-5-5v10m48-64h8m-4-4v8"/>
      <circle cx="222" cy="102" r="2"/><circle cx="484" cy="149" r="2"/><circle cx="224" cy="170" r="2"/>
    </g>
    <g className="hero-sparks" fill="#7deeFF">
      <circle cx="244" cy="56" r="1.4"/><circle cx="502" cy="116" r="1.1"/><circle cx="160" cy="147" r="1.6"/><circle cx="472" cy="43" r="1.2"/>
      <circle cx="448" cy="198" r="1.55"/><circle cx="254" cy="206" r="1.55"/><circle cx="557" cy="131" r="1.1"/><circle cx="314" cy="23" r="1"/>
    </g>
  </svg>
}
