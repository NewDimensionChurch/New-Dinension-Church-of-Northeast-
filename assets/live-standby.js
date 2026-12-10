(() => {
  const poster = document.getElementById('live-poster');
  const host = document.getElementById('live-player-host');
  const status = document.getElementById('live-status');
  const liveLink = document.getElementById('live-youtube-link');
  const replay = document.getElementById('latest-service-video');
  const replayLink = document.getElementById('latest-service-link');
  const channelLive = liveLink.href;
  const standby = status.textContent;
  const videoIdPattern = /^[A-Za-z0-9_-]{11}$/;
  const watchUrl = id => 'https://www.youtube.com/watch?v=' + id;
  const embedUrl = id => 'https://www.youtube.com/embed/' + id;
  let player;
  let playerApi;
  let liveId = null;
  let failedId = null;
  let checking = false;
  let replayUpdated = false;
  let playerTimeout;

  function showStandby(message, id = null) {
    liveId = null;
    clearTimeout(playerTimeout);
    host.hidden = true;
    poster.hidden = false;
    if (player) player.destroy();
    player = null;
    host.replaceChildren();
    poster.href = liveLink.href = id ? watchUrl(id) : channelLive;
    if (status.textContent !== message) status.textContent = message;
  }

  function loadPlayerApi() {
    if (window.YT?.Player) return Promise.resolve(window.YT);
    if (playerApi) return playerApi;
    playerApi = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const fail = () => {
        clearTimeout(timeout);
        script.remove();
        playerApi = null;
        reject(new Error('YouTube player unavailable'));
      };
      const timeout = setTimeout(fail, 8000);
      window.onYouTubeIframeAPIReady = () => {
        clearTimeout(timeout);
        resolve(window.YT);
      };
      script.onerror = fail;
      script.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(script);
    });
    return playerApi;
  }

  async function showLive(id) {
    showStandby('The live broadcast is starting. You can also open it on YouTube.', id);
    liveId = id;
    const unavailable = () => {
      if (liveId !== id) return;
      failedId = id;
      showStandby('The broadcast is live, but the player couldn’t load here. Open it on YouTube to watch.', id);
    };
    try {
      const api = await loadPlayerApi();
      if (liveId !== id) return;
      const frame = document.createElement('iframe');
      frame.title = 'New Dimension Church of Northeast live worship';
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      frame.allowFullscreen = true;
      frame.src = embedUrl(id) + '?enablejsapi=1&playsinline=1&origin=' + encodeURIComponent(location.origin);
      host.replaceChildren(frame);
      playerTimeout = setTimeout(unavailable, 10000);
      player = new api.Player(frame, {
        events: {
          onReady() {
            if (liveId !== id) return;
            clearTimeout(playerTimeout);
            poster.hidden = true;
            host.hidden = false;
            status.textContent = 'We’re live! Press play to worship with us.';
          },
          onStateChange(event) {
            if (liveId === id && event.data === api.PlayerState.ENDED) {
              failedId = id;
              showStandby(standby);
            }
          },
          onError: unavailable
        }
      });
    } catch {
      unavailable();
    }
  }

  async function checkStream() {
    if (document.hidden || checking) return;
    checking = true;
    try {
      const response = await fetch('/.netlify/functions/latest-service', { signal: AbortSignal.timeout(8000) });
      if (!response.ok) return;
      const data = await response.json();
      if (!replayUpdated && videoIdPattern.test(data.videoId)) {
        replayUpdated = true;
        replayLink.href = watchUrl(data.videoId);
        const src = embedUrl(data.videoId);
        if (replay.getAttribute('src') !== src) replay.src = src;
      }
      if (videoIdPattern.test(data.liveVideoId)) {
        if (data.liveVideoId !== liveId && data.liveVideoId !== failedId) await showLive(data.liveVideoId);
      } else {
        failedId = null;
        showStandby(standby);
      }
    } catch {
      return;
    } finally {
      checking = false;
    }
  }

  checkStream();
  setInterval(checkStream, 30000);
  document.addEventListener('visibilitychange', checkStream);
})();
