// Tiny static file server for running the scene in a normal browser (ES modules need http://).
// usage: node server.js [port]
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = fs.realpathSync(__dirname);
const port = Number(process.argv[2]) || 8645;
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg':'image/svg+xml',
};

http.createServer((req, res) => {
  let url;
  try { url = decodeURIComponent(req.url.split('?')[0]); } catch { res.writeHead(400); res.end(); return; }
  if (url === '/health') {
    res.writeHead(200, {'Content-Type':'application/json','Cache-Control':'no-store'});
    res.end(JSON.stringify({app:'bismarck-atlantic',version:3,root})); return;
  }
  // Saved free-camera views. Written next to index.html, and mirrored into the sibling copy
  // (BismarckAtlantic <-> bismarck_ocean) so Wallpaper Engine sees views saved in the browser.
  if (url === '/api/views' && req.method === 'POST') {
    let body = '';
    req.on('data', (c) => { body += c; if (body.length > 262144) req.destroy(); });
    req.on('end', () => {
      let views;
      try { views = JSON.parse(body); } catch { res.writeHead(400); res.end(); return; }
      const ok = Array.isArray(views) && views.length <= 200 && views.every((v) => v && typeof v.name === 'string' && v.name.length <= 80
        && Array.isArray(v.pivot) && v.pivot.length === 3 && v.pivot.every(Number.isFinite) && ['yaw', 'pitch', 'dist'].every((k) => Number.isFinite(v[k])));
      if (!ok) { res.writeHead(422); res.end(); return; }
      const text = JSON.stringify(views, null, 1);
      const targets = [path.join(root, 'views.json')];
      const sibling = path.join(path.dirname(root), path.basename(root) === 'BismarckAtlantic' ? 'bismarck_ocean' : 'BismarckAtlantic');
      if (fs.existsSync(path.join(sibling, 'index.html'))) targets.push(path.join(sibling, 'views.json'));
      for (const t of targets) fs.writeFileSync(t, text);
      res.writeHead(200, {'Content-Type':'application/json'}); res.end(JSON.stringify({saved: views.length, files: targets.length}));
    });
    return;
  }
  const file = path.normalize(path.join(root, url === '/' ? 'index.html' : url));
  if (!file.toLowerCase().startsWith((root + path.sep).toLowerCase())) { res.writeHead(403); res.end(); return; }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-cache' });
    fs.createReadStream(file).pipe(res);
  });
}).listen(port, '127.0.0.1', () => console.log(`Bismarck: http://localhost:${port}/?mode=game`));
