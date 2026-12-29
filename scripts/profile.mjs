// Local-only diagnostic server. Keep all instrumentation out of dist.
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { resolve, extname, sep } from 'node:path'
const root = resolve('dist')
const profiler = `
 let startedTest=false,sample=[],recording=false,historyLog=[]
 const profile=document.createElement('output')
 profile.id='timing'
 profile.style.cssText='position:fixed;bottom:0;left:0;right:0;background:white;color:black;font:14px monospace;padding:2px;pointer-events:none;z-index:99'
 document.body.prepend(profile)
 function record(now){
  if(!renderer)return
  if(!startedTest&&url.searchParams.has('benchmark')){
   startedTest=true
   setTimeout(()=>navigate(1),900)
  }
  if(!recording&&cursor!==target){sample=[];recording=true}
  const mode=drawCPU?'Canvas':'WebGL'
  if(!recording){
   if(!sample.length)profile.textContent=mode+' ready'
   return
  }
  sample.push([now,cursor])
  if(cursor!==target)return
  recording=false
  const intervals=sample.slice(1).map(([time],i)=>time-sample[i][0]).sort((a,b)=>a-b)
  const ms=p=>Math.round(intervals[Math.ceil(intervals.length*p)-1]||0)
  const count=new Set(sample.map(s=>s[1])).size
  const report=mode+' / '+count+' poses / '+Math.round(now-sample[0][0])+' ms / p50 '+ms(.5)+' ms / p95 '+ms(.95)+' ms'
  historyLog.push(report+' / '+sample[0][1].toFixed(3)+' → '+cursor.toFixed(3))
  profile.textContent=historyLog.slice(-3).join(' | ')
 }
`
const mime = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.html': 'text/html',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
}
createServer((req, res) => {
  const { pathname } = new URL(req.url, 'http://localhost')
  const file = resolve(root, '.' + pathname + (pathname.endsWith('/') ? 'index.html' : ''))
  try {
    if (!file.startsWith(root + sep) || !mime[extname(file)]) throw Error()
    let content = readFileSync(file)
    if (file === resolve(root, 'scene.js')) {
      content = content
        .toString()
        .replace(' function frame(now) {', profiler + ' function frame(now) {')
        .replace('   paint(p, now)\n', '   paint(p, now)\n   record(now)\n')
        .replace(
          'const gl = canvas.getContext',
          'const gl=!url.searchParams.has("software")&&canvas.getContext',
        )
    }
    res.writeHead(200, { 'Content-Type': mime[extname(file)], 'Cache-Control': 'no-store' })
    res.end(content)
  } catch {
    res.writeHead(404)
    res.end()
  }
}).listen(5197, '127.0.0.1', () =>
  console.log('http://127.0.0.1:5197/keyboards/k75/experience/?motion=smooth&software'),
)
