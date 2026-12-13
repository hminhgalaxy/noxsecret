module.exports = async (req,res) => (await import('../noel/server.js')).handle(req,res)
