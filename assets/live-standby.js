(() => {
  const poster = document.getElementById('live-poster');
  const host = document.getElementById('live-player-host');
  const status = document.getElementById('live-status');
  const liveLink = document.getElementById('live-youtube-link');
  const replay = document.getElementById('latest-service-video');
  const replayLink = document.getElementById('latest-service-link');
  const replayNotice = document.getElementById('latest-service-status');
  const channelLive = liveLink.href;
  const standby = status.textContent;
  const videoIdPattern = /^[A-Za-z0-9_-]{11}$/;
  const isVideoId = id => typeof id === 'string' && videoIdPattern.test(id);
  const watchUrl = id => 'https://www.youtube.com/watch?v=' + id;
  const embedUrl = id => 'https://www.youtube.com/embed/' + id;
  let player;
  let playerApi;
  let liveId = null;
  let failedId = null;
  let checking = false;
  // Track the newest recording separately from the one in the embedded player.
  let embeddedReplayId = new URL(replay.src).pathname.split('/').pop();
  let latestReplayId = embeddedReplayId;
  let replayPlayer;
  let replayApi;
  let replayReady = false;
  let replayInitializing = false;
  let replayPlayerError = false;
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

  function showReplayNotice() {
    const pending = latestReplayId !== embeddedReplayId;
    const message = pending
      ? 'A newer recording is available. Open it on YouTube without interrupting the current replay.'
      : replayPlayerError
        ? 'If the replay player is unavailable, use the YouTube link below.'
        : '';
    // Also tolerate a cached watch.html from before the notice was added.
    if (replayNotice) {
      if (replayNotice.textContent !== message) replayNotice.textContent = message;
      replayNotice.hidden = !message;
    }
    const label = pending ? 'Open Newest Replay on YouTube' : 'Open Replay on YouTube';
    if (replayLink.textContent !== label) replayLink.textContent = label;
  }

  function cueLatestReplay() {
    if (document.hidden || !replayReady || latestReplayId === embeddedReplayId) return;
    try {
      // A paused or buffering video may be in the middle of a service.
      // Only cue (never autoplay) when the API confirms it is untouched or finished.
      const state = replayPlayer.getPlayerState();
      const states = replayApi.PlayerState;
      const safe = state === states.ENDED ||
        ((state === states.UNSTARTED || state === states.CUED) &&
          replayPlayer.getCurrentTime() === 0);
      if (!safe) return;
      replayPlayer.cueVideoById(latestReplayId);
      embeddedReplayId = latestReplayId;
      replayPlayerError = false;
      showReplayNotice();
    } catch {
      // Unknown state or an unavailable API: keep the frame and latest YouTube link.
      replayPlayerError = true;
      showReplayNotice();
    }
  }

  async function initializeReplayPlayer() {
    if (replayPlayer || replayInitializing ||
      new URL(replay.src).searchParams.get('enablejsapi') !== '1') return;
    replayInitializing = true;
    try {
      replayApi = await loadPlayerApi();
      replayPlayer = new replayApi.Player(replay, {
        events: {
          onReady(event) {
            replayPlayer = event.target;
            replayReady = true;
            replayPlayerError = false;
            cueLatestReplay();
            showReplayNotice();
          },
          onStateChange(event) {
            // Apply a pending recording when the viewer actually finishes playback.
            if (event.data === replayApi.PlayerState.ENDED) cueLatestReplay();
          },
          onError() {
            replayReady = false;
            replayPlayerError = true;
            showReplayNotice();
          }
        }
      });
    } catch {
      // The native iframe and direct YouTube link remain usable without the API.
      replayPlayerError = true;
      showReplayNotice();
    } finally {
      replayInitializing = false;
    }
  }

  function updateReplay(id) {
    latestReplayId = id;
    const href = watchUrl(id);
    if (replayLink.href !== href) replayLink.href = href;
    if (latestReplayId !== embeddedReplayId) {
      cueLatestReplay();
      // Don't await this: a slow replay API must not delay live detection.
      if (!replayReady) void initializeReplayPlayer();
    }
    showReplayNotice();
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
      // The service endpoint should never list the active broadcast as a replay.
      if (isVideoId(data.videoId) && data.videoId !== data.liveVideoId) updateReplay(data.videoId);
      if (isVideoId(data.liveVideoId)) {
        if (data.liveVideoId !== liveId && data.liveVideoId !== failedId) await showLive(data.liveVideoId);
      } else if (data.liveVideoId === null) {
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
