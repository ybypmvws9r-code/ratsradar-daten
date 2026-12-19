let rrInstall
function rrStart() {
  if (self !== top || !/^https?:$/.test(location.protocol)) return
  const tabs = document.getElementById('tabs')
  const bar = document.createElement('div')
  bar.className = 'rrApp'
  bar.innerHTML = '<div><span role="status"></span> <button hidden>Aktualisieren</button></div><details><summary>App installieren</summary><p>iPhone und iPad · In Safari „Teilen“ und „Zum Home-Bildschirm“ wählen.</p><p>Android und Computer · Im Browsermenü „App installieren“ oder „Zum Startbildschirm hinzufügen“ wählen.</p><p>Persönliche Daten bleiben im jeweiligen Browserprofil. Beim Wechsel in die App können sie fehlen.</p><button hidden>Jetzt installieren</button></details>'
  if (tabs) tabs.before(bar)
  else document.querySelector('article').append(bar)
  const [reload, install] = bar.querySelectorAll('button')
  const help = bar.querySelector('details')
  help.hidden = matchMedia('(display-mode: standalone)').matches || !!navigator.standalone
  install.hidden = !rrInstall
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault()
    rrInstall = e
    install.hidden = false
  })
  install.onclick = () => {
    rrInstall?.prompt()
    rrInstall = null
    install.hidden = true
  }
  window.addEventListener('appinstalled', () => {help.hidden = true})
  reload.onclick = () => {
    if (!tabs || confirm('Ungespeicherte Eingaben gehen verloren. RatsRadar neu öffnen?')) location.reload()
  }
  const status = bar.querySelector('span')
  async function check() {
    reload.hidden = true
    if (!navigator.onLine) {
      status.textContent = 'Offline · Gespeicherter Stand, PDFs eingeschränkt'
      return
    }
    status.textContent = 'Stand wird geprüft …'
    try {
      const r = await fetch('./rr-version.json', {cache:'no-store',signal:AbortSignal.timeout(10000)})
      const current = (await r.json()).release === 'RR_RELEASE_ID'
      status.textContent = current ? 'Online · Aktuelle Ausgabe' : 'Neue Ausgabe verfügbar'
      reload.hidden = current
    } catch { status.textContent = 'Offline oder Server nicht erreichbar · Stand ungeprüft' }
  }
  window.addEventListener('online', check)
  window.addEventListener('offline', check)
  document.addEventListener('visibilitychange', () => {if (!document.hidden) check()})
  check()
  if (tabs) {
    const menu = document.createElement('button')
    menu.className = 'rrMenu'
    menu.setAttribute('aria-controls','tabs')
    tabs.before(menu)
    function toggle(open) {
      tabs.classList.toggle('rrClosed', !open)
      menu.setAttribute('aria-expanded', String(open))
      menu.textContent = (open ? '▾ Module schließen' : '▸ Module · ' + (tabs.querySelector('[aria-pressed=true]')?.textContent || 'Mein RatsRadar'))
    }
    menu.onclick = () => toggle(tabs.classList.contains('rrClosed'))
    tabs.addEventListener('click', e => {
      if (e.target.closest('button') && matchMedia('(max-width:600px)').matches) {
        toggle(false)
        if (!e.detail) menu.focus()
      }
    })
    new MutationObserver(() => {
      if (tabs.classList.contains('rrClosed')) toggle(false)
    }).observe(tabs,{subtree:true,attributes:true,attributeFilter:['aria-pressed']})
    toggle(false)
  }
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./rr-sw.js').then(() => navigator.serviceWorker.ready)
      .then(reg => reg.active.postMessage('prepare'))
      .catch(() => {status.textContent = 'Offline-Start nicht verfügbar'})
  }
}
rrStart()
