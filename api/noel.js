// Redeploy to load updated production environment configuration.
module.exports = async (req,res) => {
  res.setHeader('Cache-Control','no-store')
  const env=process.env
  if(req.method === 'GET' && req.query?.op === 'health') {
    const info = { runtime: process.versions.node, stage: 'configuration' }
    const reply = () => res.status(info.ready ? 200 : 503).json(info)
    try {
      const required = ['INVENTORY_KEY','FIREBASE_ADMIN_JSON','APP_URL','TURNSTILE_SECRET_KEY','PAYOS_CLIENT_ID','PAYOS_API_KEY','PAYOS_CHECKSUM_KEY','PAYOS_ACCOUNT_NUMBER','PAYOS_BIN']
      if(required.some(k=>!env[k])) { info.status = 'CONFIG_MISSING'; return reply() }
      if(!/^[A-Za-z0-9+/]{43}=$/.test(env.INVENTORY_KEY.trim()) || Buffer.from(env.INVENTORY_KEY,'base64').length !== 32) { info.status = 'INVENTORY_KEY_INVALID'; return reply() }
      let credentials
      try { credentials = JSON.parse(env.FIREBASE_ADMIN_JSON) } catch { info.status = 'FIREBASE_JSON_INVALID'; return reply() }
      if(!credentials?.project_id || !credentials?.client_email || !credentials?.private_key) { info.status = 'FIREBASE_JSON_INVALID'; return reply() }
      if(credentials.project_id !== 'noxgalaxy-2cd71') { info.status = 'FIREBASE_PROJECT_MISMATCH'; return reply() }
      info.stage='firebase-initialization'
      const {auth} = require('../noel/auth.cjs')
      info.stage='payments-initialization'
      const {receiver} = require('../noel/payos.cjs')
      info.stage='server-initialization'
      require('../noel/server.cjs')
      info.stage='database-read'
      const {cloud} = require('../noel/cloud.cjs')
      const {vault} = require('../noel/store.cjs')
      await cloud(vault(Buffer.from(env.INVENTORY_KEY,'base64')),receiver).get()
      info.ready=true; info.status='READY'; return reply()
    } catch(e) {
      info.status = ['ERR_REQUIRE_ESM','MODULE_NOT_FOUND','ERR_MODULE_NOT_FOUND','ERR_DLOPEN_FAILED','app/invalid-credential','app/duplicate-app','ERR_INVALID_URL'].includes(e.code) ? e.code : 'INITIALIZATION_FAILED'
      return reply()
    }
  }
  if (!env.INVENTORY_KEY || !env.FIREBASE_ADMIN_JSON || !env.APP_URL || !env.TURNSTILE_SECRET_KEY) {
    if(req.method==='POST' && req.query?.op==='catalog' && req.url.split('?')[0]==='/api/noel'){
      const {initial,view}=require('../noel/core.cjs')
      return res.status(200).json({...view(initial()),offline:true})
    }
    return res.status(503).json({error:'Dịch vụ đang tạm đóng.'})
  }
  try {
    const {handle}=require('../noel/server.cjs')
    return await handle(req,res)
  } catch(e) {
    console.error("Noel service unavailable", e.name, {
      code: /^[a-zA-Z0-9_/-]{1,80}$/.test(String(e.code || "")) ? e.code : "unknown",
      inventoryKeyValid: Buffer.from(env.INVENTORY_KEY || "", "base64").length === 32,
      firebaseJsonValid: (() => { try { const j = JSON.parse(env.FIREBASE_ADMIN_JSON); return !!(j.project_id && j.client_email && j.private_key); } catch { return false; } })(),
      stackFrames: String(e.stack || "").split("\n").slice(1,5).map(line => line.match(/(?:[a-zA-Z0-9_.-]+\.(?:js|cjs|mjs|ts):\d+:\d+)/)?.[0] || "unknown")
    })
    if(!res.headersSent) return res.status(503).json({error:'Dịch vụ tạm thời không khả dụng.'})
    res.end()
  }
}
