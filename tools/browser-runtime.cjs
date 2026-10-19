// Prefer a normal local Playwright installation; the Codex desktop runtime is
// an optional fallback. No machine-specific user name is required.
const path=require('node:path'),os=require('node:os'),fs=require('node:fs');
const deps=process.env.CODEX_RUNTIME_DEPS??path.join(os.homedir(),'.cache','codex-runtimes','codex-primary-runtime','dependencies');
let playwright;
try{playwright=require('playwright')}catch{
 try{playwright=require(path.join(deps,'node','node_modules','playwright'))}
 catch{throw Error('Install Playwright locally (npm install --no-save playwright) or set CODEX_RUNTIME_DEPS to the desktop dependencies folder.')}
}
const bundled=path.join(deps,'python',process.platform==='win32'?'python.exe':'bin/python3');
module.exports={chromium:playwright.chromium,python:process.env.PYTHON??(fs.existsSync(bundled)?bundled:'python')};
