// Temporary New Year maintenance. Original implementation remains in Git history.
// No login, session, status, listing, download or write is reachable here.
module.exports = function(req, res) {
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  return res.status(423).json({message:'Noxeras will return on 20 January 2027.'});
};
