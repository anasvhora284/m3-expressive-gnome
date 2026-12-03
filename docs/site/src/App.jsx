import { useEffect, useRef, useState } from 'react'
import quickSettings from './assets/quick-settings.webp'
import calendar from './assets/calendar.webp'
import appsDark from './assets/apps-dark.webp'
import appsLight from './assets/apps-light.webp'
import preferences from './assets/preferences.webp'
import overview from './assets/overview.webp'

const GH = 'https://github.com/anasvhora284/m3-expressive-gnome'
const CMD = `git clone ${GH}\ncd m3-expressive-gnome\n./install.sh`

// Adds .in once the element is visible. The .js class is only set after mount,
// so without JS (or without IntersectionObserver) everything stays visible.
function useReveal() {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (!el || !('IntersectionObserver' in window)) return
    el.classList.add('rv')
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { el.classList.add('in'); io.disconnect() }
    }, { threshold: 0.12 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return ref
}

const Reveal = ({ as: T = 'div', className = '', delay = 0, ...p }) => {
  const ref = useReveal()
  return <T ref={ref} className={className} style={{ '--d': `${delay}ms` }} {...p} />
}

const features = [
  ['Material You colors', "A source color is picked from your wallpaper (or set by hand) and turned into a full M3 scheme with Google's color library, 2025 spec. Seven styles: tonal spot, expressive, vibrant, neutral, content, fidelity, monochrome. Change the wallpaper and everything re-colors."],
  ['The Shell, M3 Expressive', 'See-through top bar with pill chips, a heavy wide clock (Google Sans Flex), Quick Settings with pill tiles, split buttons and the thick M3E slider, plus calendar, menus, notifications, pop-ups, overview, search, dialogs, switches, a grouped system-tray pill and the lock screen.'],
  ['Spring motion', "Menus, Quick Settings, notifications, pop-ups and windows move on M3 Expressive springs (Expressive bounces, Standard doesn't). Turned off by GNOME's Reduce animation."],
  ['Apps that match', "GTK4/libadwaita apps get the same colors and M3 shapes: pill buttons, M3 switches and sliders, segmented list cards and rounder popovers. GTK3 apps get the colors. Light and dark follow GNOME's style setting."],
  ['Shapes', 'App-grid icons on squircle, circle, rounded, square, or cut shapes (cookie, sunny, flower, clover); Quick Settings tiles morph when toggled; slider thickness is adjustable; the screenshot tool becomes a floating toolbar.'],
  ['Icons', 'Pick any installed icon theme from the same settings window.'],
]

const links = <><a href="#features">Features</a><a href="#apps">Apps</a><a href="#install">Install</a><a href="#credits">Credits</a></>

const Shot = ({ src, w, h, alt, cap, delay, className }) => (
  <Reveal as="figure" className={className} delay={delay}>
    <div className="frame"><img loading="lazy" src={src} width={w} height={h} alt={alt} /></div>
    <figcaption>{cap}</figcaption>
  </Reveal>
)

function Install() {
  const [done, setDone] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(CMD)
      setDone(true)
      setTimeout(() => setDone(false), 1800)
    } catch { /* degrade silently */ }
  }
  return (
    <div className="codebox">
      <pre><code>{CMD}</code></pre>
      {navigator.clipboard && <button type="button" className="pill copy" onClick={copy}>{done ? 'Copied' : 'Copy'}</button>}
    </div>
  )
}

export default function App() {
  return (
    <>
      <header className="top"><div className="wrap bar">
        <a className="brand" href="#top">M3 Expressive for GNOME</a>
        <nav className="links" aria-label="Main">{links}</nav>
        <details className="menu">
          <summary>Menu</summary>
          <nav aria-label="Main (menu)" onClick={(e) => { if (e.target.closest('a')) e.currentTarget.closest('details').removeAttribute('open') }}>{links}</nav>
        </details>
        <a className="pill tonal" href={GH} target="_blank" rel="noopener">GitHub</a>
      </div></header>
      <main id="top">
        <div className="wrap hero">
          <h1>Material 3 Expressive for GNOME</h1>
          <p className="lead">Material 3 Expressive for the GNOME desktop: Material You colors from your wallpaper, Android 16-style Quick Settings, a big expressive clock, spring motion, and matching GTK apps. One extension, no sudo, and it steps aside cleanly when you turn it off.</p>
          <div className="btns"><a className="pill fill" href={GH} target="_blank" rel="noopener">Get the code</a><a className="pill" href="#install">Install steps</a></div>
          <div className="shot"><img src={quickSettings} width="1600" height="900" alt="GNOME desktop with the extension enabled, showing Quick Settings with pill tiles, a thick slider and the large expressive clock" /></div>
        </div>

        <section id="features"><div className="wrap">
          <h2>What you get</h2>
          <p className="sub">One extension that re-colors and reshapes the Shell and your apps.</p>
          <div className="grid">
            {features.map(([t, d], i) => (
              <Reveal key={t} className="card" delay={(i % 3) * 80}><h3>{t}</h3><p>{d}</p></Reveal>
            ))}
          </div>
        </div></section>

        <section id="apps"><div className="wrap">
          <h2>Apps</h2>
          <p className="sub">Screenshots from the extension running on GNOME 46.</p>
          <div className="gallery">
            <Shot className="feat" src={overview} w="1600" h="900" alt="GNOME overview with the app grid and search in the Expressive style" cap="Overview" />
            <Shot className="side" src={preferences} w="680" h="820" alt="The extension's settings window with the tabs Colors, Shapes, Motion, Apps and About" cap="Preferences: colors, shapes, motion and apps" delay={80} />
            <Shot className="main" src={calendar} w="900" h="640" alt="Calendar and notifications panel in the Material 3 Expressive style" cap="Calendar and notifications" delay={160} />
            <Shot className="half" src={appsDark} w="719" h="860" alt="GTK4 apps in dark mode with pill buttons, M3 switches and segmented list cards" cap="Apps (dark)" delay={240} />
            <Shot className="half" src={appsLight} w="719" h="860" alt="The same GTK4 apps in light mode with matching Material You colors" cap="Apps (light)" delay={320} />
          </div>
        </div></section>

        <section id="install"><div className="wrap">
          <h2>Install</h2>
          <p className="sub">No sudo. The installer downloads Google Sans Flex (SIL Open Font License, checksum-verified), installs the extension for your user and enables it.</p>
          <Install />
          <p>On X11, press Alt+F2, type <code>r</code> and press Enter if GNOME asks to reload; on Wayland, log out and back in once.</p>
          <h3>Uninstall</h3>
          <pre><code>./uninstall.sh</code></pre>
          <p className="note"><strong>Compatibility.</strong> Built and tested on GNOME 46 (Ubuntu 24.04). GNOME 45, 47 and 48 are declared and expected to work, but haven't been tested yet: reports welcome.</p>
        </div></section>

        <section id="credits"><div className="wrap">
          <h2>Credits and licence</h2>
          <ul className="cred">
            <li>material-color-utilities by Google, Apache-2.0 (vendored).</li>
            <li>Google Sans Flex, SIL Open Font License 1.1 (downloaded at install).</li>
            <li>Screenshot wallpaper: <em>Fuji san</em> by amaral, from Ubuntu's wallpaper collection.</li>
          </ul>
          <p>Extension by Anas Vhora. Licence: GPL-3.0-or-later.</p>
        </div></section>
      </main>
      <footer><div className="wrap"><p>Sample site for the M3 Expressive for GNOME extension. <a href={GH} target="_blank" rel="noopener">GitHub</a></p></div></footer>
    </>
  )
}
