/* Optimum Dungeon: loads the pictures, then starts the game. Part of Optimum Dungeon, GPL-3. */
'use strict';
(async function (G) {
  const J = G.J, bar = document.getElementById('load-bar'), msg = document.getElementById('load-msg');
  G.onGameError = (e) => { G.__errs = (G.__errs || []).concat([(e && e.stack) || String(e)]).slice(-20); console.error(e); G.__firstErr = G.__firstErr || (e && e.stack) || String(e); if (!G.__errShown) { G.__errShown = true; const box = document.getElementById('error'); if (box) { box.textContent = 'Something went wrong: ' + (e && e.message || e); box.style.display = 'block'; } } };
  try {
    const list = await (await fetch((G.BUILD_BASE || 'build/') + 'assets.json')).json();
    for (const n of list.own || []) J.ownAssets.add(n);
    let done = 0; const total = list.images.length;
    // pictures are decoded up front, because the game reads them straight away when it needs them
    await Promise.all(list.images.map(name => new Promise((ok, fail) => {
      const img = new Image(); img.onload = () => { J.assets.set(name, new J.rt.Bitmap(img.naturalWidth, img.naturalHeight, img)); done++; if (bar) bar.style.width = Math.round(done / total * 100) + '%'; ok(); };
      img.onerror = () => fail(new Error('Couldn\'t load ' + name)); img.src = J.assetUrl(name);
    })));
    if (msg) msg.textContent = 'Starting…';
    const app = new $K.PixelDungeon(); G.game = app;
    app.onCreate(null);
    document.getElementById('loading').remove();
  } catch (e) { G.onGameError(e); }
})(window);
