// Local smoke test. Run from server/ after building client/.
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { once } from 'node:events'
import { setTimeout as sleep } from 'node:timers/promises'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
const clientRequire = createRequire(resolve('../client/package.json'))
const { createServer, preview } = await import(
  pathToFileURL(clientRequire.resolve('vite/package.json').replace(/package.json$/, 'dist/node/index.js'))
    .href
)
import { DEMO_ACCOUNTS } from '../../shared/mockData.ts'
process.env.NODE_ENV = 'test'
const { default: app } = await import('../src/index.ts')
const api = app.listen(4000, '127.0.0.1')
await once(api, 'listening')
const root = resolve('../client')
const profile = mkdtempSync(join(tmpdir(), 'mine-smoke-'))
let vite, prod, chrome, ws
try {
  for (const file of readdirSync(join(root, 'dist'), { recursive: true }).filter((p) =>
    /\.(js|html|map|json)$/.test(p),
  )) {
    const asset = readFileSync(join(root, 'dist', file), 'utf8')
    for (const { id, email, password } of DEMO_ACCOUNTS) {
      if ([id, email, password].some((field) => asset.includes(field)))
        throw Error('Demo material in ' + file)
    }
  }
  console.log('Production assets clean')
  vite = await createServer({
    root,
    mode: 'development',
    server: { host: '127.0.0.1', port: 3000, strictPort: true },
  })
  await vite.listen()
  prod = await preview({ root, preview: { host: '127.0.0.1', port: 4173, strictPort: true } })
  chrome = spawn(
    process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    [
      '--headless=new',
      '--no-first-run',
      '--disable-background-networking',
      '--disable-sync',
      '--disable-extensions',
      '--remote-debugging-port=0',
      '--user-data-dir=' + profile,
      'about:blank',
    ],
    { windowsHide: true, stdio: 'ignore' },
  )
  let port
  for (let i = 0; i < 100 && !port; i++) {
    await sleep(100)
    try {
      port = Number(readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0])
    } catch {}
  }
  if (!port) throw Error('Chrome did not start')
  const pages = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()
  ws = new WebSocket(pages.find((p) => p.type === 'page').webSocketDebuggerUrl)
  await once(ws, 'open')
  let seq = 0
  function send(method, params = {}) {
    const id = ++seq
    return new Promise((done, fail) => {
      const timer = setTimeout(() => fail(Error(method)), 5000)
      ws.onmessage = (e) => {
        const msg = JSON.parse(e.data)
        if (msg.id === id) {
          clearTimeout(timer)
          done(msg.result)
        }
      }
      ws.send(JSON.stringify({ id, method, params }))
    })
  }
  async function evaluate(expression) {
    const reply = await send('Runtime.evaluate', { expression, returnByValue: true })
    return reply?.result?.value
  }
  async function wait(expr) {
    for (let i = 0; i < 100; i++) {
      if (await evaluate(expr)) return
      await sleep(80)
    }
    throw Error(expr + ' ' + (await evaluate("location.pathname+' '+document.body.innerText.slice(0,150)")))
  }
  async function go(path, port = 3000) {
    await send('Page.navigate', { url: 'http://127.0.0.1:' + port + path })
    await sleep(200)
  }
  await go('/')
  await wait(
    "document.querySelectorAll('#audience article').length===3 && document.querySelectorAll('#guide li').length===3 && document.querySelectorAll('#faq details').length===4",
  )
  await evaluate('document.querySelector(\'nav a[href="#audience"]\').click()')
  await wait("location.hash==='#audience'")
  await evaluate('document.querySelector(\'nav a[href="#guide"]\').click()')
  await wait("location.hash==='#guide'")
  await wait("document.querySelector('.mn-shop') && document.documentElement.lang==='es'")
  await evaluate(
    "document.querySelector('.mn-language select').value='pt-BR'; document.querySelector('.mn-language select').dispatchEvent(new Event('change',{bubbles:true}))",
  )
  await wait(
    "document.documentElement.lang==='pt-BR' && document.querySelector('h1').innerText.includes('Seu negócio')",
  )
  for (const [width, height] of [
    [1280, 900],
    [1101, 800],
    [390, 844],
    [320, 700],
  ]) {
    await send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 0.72,
      mobile: false,
    })
    await sleep(150)
    await wait('document.documentElement.scrollWidth<=innerWidth')
  }
  await evaluate(
    "document.querySelectorAll('.mn-picker button')[1].click();document.querySelector('.mn-menu').click()",
  )
  await wait(
    "document.querySelectorAll('.mn-picker button')[1].ariaPressed==='true' && !!document.querySelector('nav.is-open')",
  )
  await evaluate(
    "document.querySelector('.mn-nav nav a:last-child').click();document.querySelector('summary').click()",
  )
  await wait("location.hash==='#faq' && !!document.querySelector('details[open]')")
  await send('Emulation.clearDeviceMetricsOverride')
  await evaluate("document.querySelector('#guide .mn-primary').click()")
  await wait("location.pathname==='/login'")
  console.log('Landing page desktop, mobile, language, colors, navigation and FAQ OK')
  await wait("document.querySelectorAll('.btn-demo').length===11")
  await evaluate(
    "document.querySelector('[name=email]').value='admin@minenegocio.com';document.querySelector('[name=password]').value='wrong';document.querySelector('form').requestSubmit()",
  )
  await wait("!!document.querySelector('[role=alert]')")
  console.log('invalid login OK')
  for (const [i, a] of DEMO_ACCOUNTS.entries()) {
    await wait("document.querySelectorAll('.btn-demo').length===11")
    if (i === 0)
      await evaluate(
        "document.querySelector('[name=password]').value='" +
          a.password +
          "';document.querySelector('form').requestSubmit()",
      )
    else await evaluate("document.querySelectorAll('.btn-demo')[" + i + '].click()')
    const home = a.role === 'buyer' ? '/store' : a.role === 'super_admin' ? '/superadmin' : '/dashboard'
    const ready = "location.pathname==='" + home + "' && !!document.querySelector('.btn-logout')"
    await wait(ready)
    if (a.id === 'demo-stock-py' || a.id === 'demo-seller-py' || a.role === 'company_admin') {
      const count = a.role === 'company_admin' ? 4 : a.id === 'demo-stock-py' ? 1 : 3
      await wait("document.querySelectorAll('.dashboard-grid .card').length===" + count)
    }
    if (a.role === 'buyer') {
      await go('/users')
      await wait(ready)
    }
    await go(a.role === 'company_admin' ? '/users' : a.role === 'super_admin' ? '/users' : '/superadmin')
    await wait(a.role === 'company_admin' ? "!!document.querySelector('.users-page tbody tr')" : ready)
    await wait('!!document.querySelector(\'a[href=\\"/users\\"]\')===' + (a.role === 'company_admin'))
    await evaluate("document.querySelector('.btn-logout').click()")
    await wait("location.pathname==='/login'")
    console.log(a.id, 'OK')
  }
  await evaluate("sessionStorage.setItem('minenegocio-token','invalid')")
  await go('/users')
  await wait("location.pathname==='/login'&&!sessionStorage.getItem('minenegocio-token')")
  await go('/login', 4173)
  await wait(
    "location.port==='4173'&&!!document.querySelector('[role=alert]')&&!document.querySelector('form,.btn-demo')",
  )
  console.log('invalid restore and production lock OK')
} finally {
  ws?.close()
  if (chrome?.exitCode === null) {
    chrome.kill()
    await once(chrome, 'exit')
  }
  await vite?.close()
  prod?.httpServer.close()
  api.close()
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 })
}
