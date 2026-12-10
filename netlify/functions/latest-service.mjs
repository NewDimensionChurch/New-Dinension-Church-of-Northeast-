const STREAMS_URL = 'https://www.youtube.com/@newdimensionne/streams?hl=en';
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

function durationSeconds(label) {
  if (!/^\d+(?::\d{2}){1,2}$/.test(label)) return 0;
  return label.split(':').reduce((total, part) => total * 60 + Number(part), 0);
}

export function readStreams(html) {
  const match = html.match(/\bytInitialData\s*=\s*(\{.*?\});\s*<\/script>/s);
  const tabs = match && JSON.parse(match[1]).contents?.twoColumnBrowseResultsRenderer?.tabs;
  const entries = tabs?.find(({ tabRenderer }) => tabRenderer?.selected && tabRenderer.title === 'Live')
    ?.tabRenderer.content?.richGridRenderer?.contents;
  if (!Array.isArray(entries)) throw new Error('YouTube broadcasts unavailable');

  let liveVideoId = null;
  let videoId = null;
  for (const entry of entries) {
    const item = entry.richItemRenderer?.content;
    const lockup = item?.lockupViewModel;
    const classic = item?.videoRenderer;
    const id = lockup?.contentId ?? classic?.videoId;
    if (!VIDEO_ID.test(id) || (lockup && lockup.contentType !== 'LOCKUP_CONTENT_TYPE_VIDEO')) continue;

    const badges = lockup?.contentImage?.thumbnailViewModel?.overlays?.flatMap(
      overlay => overlay.thumbnailBottomOverlayViewModel?.badges ?? []
    ).map(badge => badge.thumbnailBadgeViewModel) ?? [];
    const classicOverlays = classic?.thumbnailOverlays?.map(overlay => overlay.thumbnailOverlayTimeStatusRenderer) ?? [];
    if (badges.some(badge => badge?.badgeStyle === 'THUMBNAIL_OVERLAY_BADGE_STYLE_LIVE') ||
        classicOverlays.some(overlay => overlay?.style === 'LIVE') ||
        classic?.badges?.some(badge => badge.metadataBadgeRenderer?.style === 'BADGE_STYLE_TYPE_LIVE_NOW')) {
      liveVideoId ??= id;
      continue;
    }

    const metadata = lockup?.metadata?.lockupMetadataViewModel?.metadata?.contentMetadataViewModel?.metadataRows;
    const streamed = metadata?.some(row => row.metadataParts?.some(part => part.text?.content?.startsWith('Streamed '))) ||
      classic?.publishedTimeText?.simpleText?.startsWith('Streamed ');
    const durations = badges.map(badge => badge?.text ?? '');
    durations.push(classic?.lengthText?.simpleText ?? '');
    if (streamed && durations.some(label => durationSeconds(label) >= 20 * 60)) videoId ??= id;
  }

  return { liveVideoId, videoId };
}

export default async () => {
  try {
    const upstream = await fetch(STREAMS_URL, { signal: AbortSignal.timeout(6000), headers: { 'Accept-Language': 'en-US' } });
    if (!upstream.ok) throw new Error('YouTube broadcasts unavailable');
    return Response.json(readStreams(await upstream.text()), {
      headers: { 'Cache-Control': 'public, max-age=15', 'Netlify-CDN-Cache-Control': 'public, s-maxage=30' }
    });
  } catch {
    return Response.json({ error: 'YouTube broadcasts unavailable' }, {
      status: 503, headers: { 'Cache-Control': 'no-store' }
    });
  }
};
