import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'

const types = {'.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.json':'application/json', '.webp':'image/webp', '.svg':'image/svg+xml'}
createServer(async (req,res) => {
  const path = new URL(req.url,'http://localhost').pathname
  const file = path.slice('/photo-guide/'.length) || 'index.html'
  if (path.startsWith('/photo-guide/') && /^(index\.html|manifest\.json|sw\.js|(?:assets|content)\/[\w./-]+)$/.test(file)) {
    try {
      const content = await readFile(file)
      res.writeHead(200, {'Content-Type': types[extname(file)] + '; charset=utf-8'})
      return res.end(content)
    } catch {}
  }
  res.writeHead(404).end()
}).listen(4187, '127.0.0.1')
