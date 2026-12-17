import { createServer } from 'node:http'
import { pathToFileURL } from 'node:url'
import { execFile } from 'node:child_process'
import serve from 'serve-handler'

export async function preview(directory = 'app/out', port = 0) {
  const server = createServer((req, res) => {
    if (req.url.split('?')[0] === '/')
      req.url = '/index.html' + req.url.slice(1)
    return serve(req, res, {
      public: directory,
      directoryListing: false,
      cleanUrls: false,
    })
  })
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(port, '127.0.0.1', resolve)
  })
  return { server, url: 'http://127.0.0.1:' + server.address().port + '/' }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const { url } = await preview('app/out', 4173)
  console.log(url)
  if (process.argv.includes('--open') && process.platform === 'win32')
    execFile('explorer.exe', [url])
}
