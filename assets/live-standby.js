(() => {
  const host = document.getElementById('live-player-host');
  const poster = document.getElementById('live-poster');
  const status = document.getElementById('live-status');
  if (!host || !poster || !status) return;
  const welcome = status.textContent;
  let player;
  let available = false;
  let generation = 0;
  function showPoster() {
    available = false;
    host.style.visibility = 'hidden';
    host.setAttribute('aria-hidden', 'true');
    poster.hidden = false;
    status.textContent = welcome;
  }
  function showVideo() {
    available = true;
    poster.hidden = true;
    host.style.visibility = 'visible';
    host.removeAttribute('aria-hidden');
    status.textContent = 'Our live broadcast is ready. Press play to worship with us.';
  }
  function checkStream() {
    if (document.hidden || available || !window.YT?.Player) return;
    const current = ++generation;
    if (player) player.destroy();
    const frame = document.createElement('iframe');
    frame.id = 'live-youtube-player';
    frame.title = 'New Dimension Church of Northeast live worship';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
    frame.allowFullscreen = true;
    frame.src = 'https://www.youtube.com/embed/live_stream?channel=UCB6chkiLb0LJebqn5b_tViA&enablejsapi=1&playsinline=1&origin=' + encodeURIComponent(location.origin);
    host.replaceChildren(frame);
    player = new YT.Player(frame.id, {
      events: {
        onReady(event) {
          if (current === generation && event.target.getPlayerState() === 5) showVideo();
        },
        onStateChange(event) {
          if (current !== generation) return;
          if ([1, 2, 5].includes(event.data)) showVideo();
          else if (event.data === 0) showPoster();
        },
        onError() { if (current === generation) showPoster(); }
      }
    });
  }
  // Keep the graphic unless YouTube reports that its live player is ready.
  // Retry while offline, but never reload a broadcast a visitor is watching.
  window.onYouTubeIframeAPIReady = checkStream;
  if (window.YT?.Player) checkStream();
  else {
    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(script);
  }
  setInterval(checkStream, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkStream(); });
})();
