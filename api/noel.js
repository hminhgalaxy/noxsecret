// Redeploy to load updated production environment configuration.
module.exports = async (req,res) => {
  res.setHeader('Cache-Control','no-store')
  const env=process.env
  if (!env.INVENTORY_KEY || !env.FIREBASE_ADMIN_JSON || !env.APP_URL || !env.TURNSTILE_SECRET_KEY) {
    if(req.method==='POST' && req.query?.op==='catalog' && req.url.split('?')[0]==='/api/noel'){
      const {initial,view}=await import('../noel/core.js')
      return res.status(200).json({...view(initial()),offline:true})
    }
    return res.status(503).json({error:'Dịch vụ đang tạm đóng.'})
  }
  try {
    const {handle}=await import('../noel/server.js')
    return await handle(req,res)
  } catch(e) {
    console.error("Noel service unavailable",e.name)
    if(!res.headersSent) return res.status(503).json({error:'Dịch vụ tạm thời không khả dụng.'})
    res.end()
  }
}
