// Taustamuusika. Laetakse alles pärast mängu algust, lood ükshaaval. Lugude nimekiri on failis nimekiri.json.
(function () {
  var AC = window.AudioContext || window.webkitAudioContext; if (!AC || !window.fetch) return;
  var KAUST = "Muusika/", versioon = (document.currentScript.src.split("v=")[1] || "0"), TASA = 0.08;
  // olek: 0 vait, 1 mängib, 2 vaikselt lugemise ajal, 3 proov seadetes. taust: 0 ei ole, 2 ritsikad (öö)
  var m = window.linnakMuusika = { olek: 0, tugevus: 0, taust: 0, heli: 0, linnud: 0, seis: "ootab", siht: 0, maht: 0 };
  var ctx, el, gM, gT, n, lugu, url, urlNr = -1, laeb = false, proovi = 0, valmis = false, mangib = false, algus = Date.now() + 8000, vaitAeg = 0, eelmine = -1, tHeli = {}, tKaib = 0, tSrc;
  fetch(KAUST + "nimekiri.json?v=" + versioon).then(function (r) { return r.json(); }).then(function (j) { n = j; }).catch(function () { });

  // Heli lubab brauser alles pärast esimest puudutust. Üks ja sama mängija jääb kogu mänguks.
  function puudutus() {
    if (!ctx) {
      try {
        ctx = new AC(); gM = ctx.createGain(); gT = ctx.createGain(); gM.gain.value = gT.gain.value = 0; gM.connect(ctx.destination); gT.connect(ctx.destination);
        el = new Audio(); el.preload = "auto"; ctx.createMediaElementSource(el).connect(gM);
        el.src = vaikus(); var p = el.play(); if (p) p.catch(function () { });
        el.addEventListener("ended", lopp); el.addEventListener("error", function () { if (mangib) lopp(); });
      } catch (e) { ctx = null; return; }
    }
    if (ctx.state !== "running" && !document.hidden) ctx.resume();
  }
  ["pointerup", "touchend", "keydown"].forEach(function (t) { window.addEventListener(t, puudutus, true); });
  document.addEventListener("visibilitychange", function () { if (!ctx) return; if (document.hidden) { el.pause(); ctx.suspend(); } else ctx.resume(); });

  function vaikus() { // sekundi kümnendik vaikust
    var b = new Uint8Array(44 + 800), d = new DataView(b.buffer); function s(k, t) { for (var i = 0; i < 4; i++) b[k + i] = t.charCodeAt(i); }
    s(0, "RIFF"); d.setUint32(4, 836, true); s(8, "WAVE"); s(12, "fmt "); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); s(36, "data"); d.setUint32(40, 800, true); b.fill(128, 44);
    return URL.createObjectURL(new Blob([b], { type: "audio/wav" }));
  }
  function lopp() { if (!mangib) return; mangib = valmis = false; eelmine = urlNr; var v = n.vahe || [60, 120]; algus = Date.now() + 1000 * (v[0] + Math.random() * (v[1] - v[0])); m.linnud = 0; }

  function lae() {
    var c = navigator.connection; if (c && (c.saveData || /2g/.test(c.effectiveType || ""))) { proovi = Date.now() + 180000; return; }
    var k = 0, l = n.lood; if (eelmine >= 0 && l.length > 1) do k = Math.floor(Math.random() * l.length); while (k === eelmine);
    if (k === urlNr && url) { valmis = true; return; } // ainus lugu on juba käes
    laeb = true; var a = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (a) a.abort(); }, 60000);
    fetch(KAUST + l[k].fail, a ? { signal: a.signal } : {}).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) {
      if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(b); urlNr = k; lugu = l[k]; valmis = true; m.maht = b.size;
    }).catch(function () { proovi = Date.now() + 180000; }).then(function () { laeb = false; clearTimeout(t); });
  }

  function taust() {
    var soov = ctx.state === "running" && m.heli > 0 ? m.taust : 0;
    if (soov !== tKaib) {
      gT.gain.setTargetAtTime(0, ctx.currentTime, .4); var vana = tSrc; if (vana) setTimeout(function () { try { vana.stop(); } catch (e) { } vana.disconnect(); }, 2000); tSrc = null; tKaib = soov;
      if (soov) heli(soov, function (b) {
        if (tKaib !== soov) return; if (gT) gT = (function (g) { g.gain.value = 0; g.connect(ctx.destination); return g; })(ctx.createGain());
        tSrc = ctx.createBufferSource(); tSrc.buffer = b; tSrc.loop = true; tSrc.connect(gT); tSrc.start(); m.tSiht = -1;
      });
    }
    if (tSrc) { var s = m.heli * .5; if (s !== m.tSiht) { m.tSiht = s; gT.gain.setTargetAtTime(s, ctx.currentTime, .6); } }
  }
  function heli(nr, valmis) {
    // Ainult päris salvestus. Kui faili nimekirjas ei ole, on vaikus.
    if (tHeli[nr]) return valmis(tHeli[nr]); var f = n && n.taustad && n.taustad.oo; if (!f) return;
    fetch(KAUST + f).then(function (r) { return r.arrayBuffer(); }).then(function (a) { ctx.decodeAudioData(a, function (b) { valmis(tHeli[nr] = b); }, function () { }); }).catch(function () { });
  }
  setInterval(function () {
    if (!ctx || !n) return; taust(); var nyyd = Date.now(), kuulda = m.olek > 0 && m.tugevus > 0;
    if (!mangib && !valmis && kuulda && !laeb && nyyd > proovi) lae();
    if (m.olek === 3) algus = Math.min(algus, nyyd);
    if (ctx.state !== "running" || document.hidden) return;
    if (!mangib) {
      m.seis = laeb ? "laeb" : valmis ? "vahe" : "ootab"; if (!valmis || nyyd < algus || (m.olek !== 1 && m.olek !== 3) || !kuulda) return;
      mangib = true; m.siht = -1; gM.gain.cancelScheduledValues(0); gM.gain.value = 0; el.src = url; var p = el.play(); if (p) p.catch(function () { mangib = false; algus = Date.now() + 5000; });
    }
    var raagib = false; try { raagib = speechSynthesis.speaking; } catch (e) { }
    // Kaar: tõuseb pikkamööda, loo lõpus vaibub ja kaob. Seadete lehel on kohe täies tugevuses, et laps kuuleks, mida ta muudab.
    var jaab = (el.duration || 999) - el.currentTime, kaar = m.olek === 3 ? Math.min(1, jaab / 3) : Math.min(1, el.currentTime / (n.tous || 20), jaab / (n.langus || 30)); kaar = Math.max(0, kaar) * Math.max(0, kaar);
    var s = !kuulda ? 0 : m.tugevus * (n.yldtugevus || 1) * (lugu.kordaja || 1) * kaar * (m.olek === 2 || raagib ? TASA : 1);
    if (Math.abs(s - m.siht) > .002 || (s === 0 && m.siht !== 0)) { gM.gain.setTargetAtTime(s, ctx.currentTime, s < m.siht ? .3 : .6); m.siht = s; }
    // Vihma ajal või väljas muusikaga jääb lugu seisma ja jätkub hiljem samast kohast
    if (kuulda) { vaitAeg = 0; if (el.paused && !el.ended) { var q = el.play(); if (q) q.catch(function () { }); } } else if (!vaitAeg) vaitAeg = nyyd; else if (nyyd - vaitAeg > 2000 && !el.paused) el.pause();
    m.linnud = lugu.linnud && !el.paused && kuulda ? 1 : 0; m.seis = el.paused ? "seisab" : "mangib"; m.koht = el.currentTime; m.valjus = gM.gain.value;
  }, 250);
})();
