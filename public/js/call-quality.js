/* Call quality: measures a live call from this side (time to connect, direct or relayed path,
   delay, lost audio, jitter, whether sound is actually arriving) and calls onFail when the audio
   can't get through, so the call can fall back cleanly instead of sitting in silence. */
(function () {
  window.MJQuality = {
    watch: function (pc, opt) {
      opt = opt || {};
      var t0 = Date.now(), connectedAt = 0, heardAt = 0, failed = '', stopped = false, last = {}, prevLost = 0, prevRecv = 0;
      var CONNECT_MS = opt.connectMs || 10000, AUDIO_MS = opt.audioMs || 6000;
      function summary() {
        return { connect_ms: connectedAt ? connectedAt - t0 : null, audio_ms: heardAt ? heardAt - t0 : null, audio_ok: !!heardAt, path: last.path || '',
          rtt_ms: last.rtt == null ? null : last.rtt, loss_pct: last.loss == null ? null : last.loss, jitter_ms: last.jitter == null ? null : last.jitter, failed: failed || null };
      }
      function stop() { stopped = true; clearInterval(timer); clearTimeout(wd1); clearTimeout(wd2); }
      function fail(reason) { if (failed || stopped) return; failed = reason; var s = summary(); stop(); if (opt.onFail) opt.onFail(reason, s); }
      function up() { if (!connectedAt) { connectedAt = Date.now(); wd2 = setTimeout(function () { if (!heardAt) fail('no-audio'); }, AUDIO_MS); } }
      pc.addEventListener('connectionstatechange', function () { var s = pc.connectionState; if (s === 'connected') up(); else if (s === 'failed') fail('network'); });
      pc.addEventListener('iceconnectionstatechange', function () { var s = pc.iceConnectionState; if (s === 'connected' || s === 'completed') up(); else if (s === 'failed') fail('network'); });
      var wd2, wd1 = setTimeout(function () { if (!connectedAt) fail('network'); }, CONNECT_MS);
      var timer = setInterval(function () {
        if (stopped) return;
        pc.getStats().then(function (st) {
          var pair = null, inb = null;
          st.forEach(function (r) {
            if (r.type === 'candidate-pair' && r.state === 'succeeded' && (r.nominated || r.selected)) pair = r;
            if (r.type === 'inbound-rtp' && (r.kind === 'audio' || r.mediaType === 'audio')) inb = r;
          });
          if (pair) {
            var lc = st.get(pair.localCandidateId), rc = st.get(pair.remoteCandidateId);
            last.path = (lc && lc.candidateType === 'relay') || (rc && rc.candidateType === 'relay') ? 'relay' : 'direct';
            if (pair.currentRoundTripTime != null) last.rtt = Math.round(pair.currentRoundTripTime * 1000);
          }
          if (inb) {
            var lost = Math.max(0, inb.packetsLost || 0), recv = inb.packetsReceived || 0, dl = lost - prevLost, dr = recv - prevRecv;
            prevLost = lost; prevRecv = recv;
            if (dr + dl > 0) last.loss = Math.round(Math.max(0, dl) / (dr + Math.max(0, dl)) * 1000) / 10;
            if (inb.jitter != null) last.jitter = Math.round(inb.jitter * 1000);
            if (recv > 25 && !heardAt) heardAt = Date.now(); // about half a second of sound has arrived
          }
          if (opt.onReport) opt.onReport(summary());
        }).catch(function () {});
      }, 2000);
      return { stop: function () { var s = summary(); stop(); return s; }, summary: summary };
    }
  };
})();
