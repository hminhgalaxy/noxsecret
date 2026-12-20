Noxeras Beta
Serve the repository root over HTTPS on the authorized domain.
The public client settings in auth.js belong to the Noxeras Firebase app.
Never put service account credentials or server variables in client files.
The account chooser uses three named Firebase apps with separate sessions.
The portal uses the browser to select a game session. The practice scene
is client-side only. Any future private API must verify Firebase ID tokens.
The practice menu is available via the bottom ellipsis. Hold jump to repeat.
