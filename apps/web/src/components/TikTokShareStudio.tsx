import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Film,
  Play,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';

interface TikTokEpisode {
  id: string;
  episodeLabel: string;
  audience: string;
  duration: string;
  title: string;
  hook: string;
  videoUrl: string;
  downloadName: string;
  posterUrl: string;
  caption: string;
  pinnedComment: string;
  xPost: string;
}

const TIKTOK_EPISODES: TikTokEpisode[] = [
  {
    id: 'ep1-origin',
    episodeLabel: 'EP 01 · NARRATED FILM',
    audience: 'Everyone',
    duration: '1:19',
    title: 'How Ant Colonies Decentralize — And How We Become Queens & Kings',
    hook: 'With studio voiceover: how ant colonies form around one queen, bud into sister colonies, and why every human becomes an Ant Queen or King in the AI age.',
    videoUrl: '/media/antloka-story-tiktok.mp4?v=3',
    downloadName: 'antloka-ep1-queens-and-kings-narrated-9x16.mp4',
    posterUrl: '/media/tiktok-poster-ep1.jpg',
    caption:
      'Every ant colony begins in total centralization—one founding queen, one chamber. Just like Act One of AI today. Yet nature never lets one tower rule forever: colonies bud outward with winged queens and kings. In decentralized AI, every founder, creator, and builder becomes an Ant Queen or King. Take power back at antloka.com #aisovereignty #antcolony #humanfirst #antloka #decentralizedai',
    pinnedComment:
      'Pick 1 free 5-minute AI Sovereignty Playbook for founders, creators & everyday humans -> antloka.com',
    xPost:
      'How ant colonies form -> how they decentralize -> how we all become Ant Queens & Kings of our own AI swarms.\n\nStop watching AI doom. Take the power back:\nhttps://antloka.com',
  },
  {
    id: 'ep2-founders',
    episodeLabel: 'EP 02 · SAAS FOUNDERS',
    audience: 'SaaS Founders',
    duration: '0:18',
    title: 'Everyone Says AI Killed SaaS. They Forgot One Law.',
    hook: 'Big models clone features in 10 minutes—never human trust, workflows, or owned distribution.',
    videoUrl: '/media/tiktok-founders-moat.mp4?v=3',
    downloadName: 'antloka-ep2-saas-founders-moat-9x16.mp4',
    posterUrl: '/media/tiktok-poster-ep2.jpg',
    caption:
      'Founders keep asking chatbots if their SaaS is dead. Wrong question. Foundation models copy code fast—they cannot clone human trust, proprietary workflows, or direct community distribution. Free 5-minute Founder Sovereignty Playbooks at antloka.com #saasfounder #indiehackers #startups #aisovereignty #antloka',
    pinnedComment:
      'Which SaaS moat are you building in 2026? Drop yours or list your playbook at antloka.com',
    xPost:
      'Everyone says AI killed SaaS. They forgot the Ant Colony rule:\n\nCentralized towers copy features in 10 minutes. They cannot clone human trust, workflows, or owned distribution.\n\nFree 5-min Founder Sovereignty Playbooks:\nhttps://antloka.com',
  },
  {
    id: 'ep3-creators',
    episodeLabel: 'EP 03 · CREATORS',
    audience: 'Creators & Influencers',
    duration: '0:18',
    title: 'Feeds Are 90% AI Slop. Why Real Humans 10x Next.',
    hook: 'When synthetic content hits zero cost, verified human voice and owned audiences become luxury goods.',
    videoUrl: '/media/tiktok-creators-slop.mp4?v=3',
    downloadName: 'antloka-ep3-creators-beat-slop-9x16.mp4',
    posterUrl: '/media/tiktok-poster-ep3.jpg',
    caption:
      'Your feed is drowning in AI slop—and that is the biggest gift real creators have ever received. When fake content is free, real human voice, lived stories, and direct owned lists become luxury goods. Creator Sovereignty Playbooks at antloka.com #creatoreconomy #contentcreator #aislop #aisovereignty #antloka',
    pinnedComment:
      'Are you moving your audience off rented feeds yet? Grab the free Creator Playbook at antloka.com',
    xPost:
      'Feeds are 90% AI slop now. That is why real creators are about to 10x.\n\nWhen synthetic content is free, real human voice and owned lists become luxury goods.\n\nFree Creator Sovereignty Playbooks:\nhttps://antloka.com',
  },
  {
    id: 'ep4-protocol',
    episodeLabel: 'EP 04 · 5-MIN PROTOCOL',
    audience: 'Everyday Humans',
    duration: '0:18',
    title: 'How Humans Take Power Back in 5 Minutes',
    hook: 'Stop doomscrolling AI panic. 3 real moves you can finish before tonight.',
    videoUrl: '/media/tiktok-5min-protocol.mp4?v=3',
    downloadName: 'antloka-ep4-5min-sovereignty-9x16.mp4',
    posterUrl: '/media/tiktok-poster-ep4.jpg',
    caption:
      'Stop doomscrolling AI panic. Take power back in 5 minutes tonight: 1) Run 1 open model you control. 2) Own 1 direct human list no algorithm can throttle. 3) Join builders steering AI as a human tool. Claim your Sovereignty Card at antloka.com #aisovereignty #antidoom #techoptimism #humancivilization #antloka',
    pinnedComment:
      'Check off 3 moves and download your 9:16 Human Sovereignty Card free at antloka.com',
    xPost:
      'Stop doomscrolling AI panic. 3 moves to take power back in 5 minutes tonight:\n\n1. Run 1 open model locally\n2. Own 1 direct human list\n3. Join builders steering AI as a human tool\n\nClaim your free Sovereignty Card:\nhttps://antloka.com',
  },
];

interface Props {
  onNotify: (msg: string) => void;
}

export function TikTokShareStudio({ onNotify }: Props) {
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sharingId, setSharingId] = useState<string | null>(null);

  async function copyCaption(ep: TikTokEpisode) {
    const fullText = `${ep.caption}\n\nPinned comment: ${ep.pinnedComment}`;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopiedId(ep.id);
      onNotify(`Copied TikTok caption, hashtags & pinned comment for ${ep.episodeLabel}.`);
      setTimeout(() => {
        setCopiedId((curr) => (curr === ep.id ? null : curr));
      }, 2500);
    } catch {
      onNotify('Could not access clipboard — copy manually or download the MP4.');
    }
  }

  async function shareVideo(ep: TikTokEpisode) {
    setSharingId(ep.id);
    try {
      // Copy caption first so user can paste immediately inside TikTok
      try {
        await navigator.clipboard.writeText(ep.caption);
      } catch {
        // Clipboard permission optional
      }

      const res = await fetch(ep.videoUrl);
      const blob = await res.blob();
      const file = new File([blob], ep.downloadName, { type: 'video/mp4' });

      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          files: [file],
          title: ep.title,
          text: ep.caption,
        });
        onNotify('Shared! Your TikTok caption is also copied to clipboard—paste & post.');
        return;
      }

      // Desktop fallback: download MP4 + caption already copied
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = ep.downloadName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      onNotify('MP4 downloaded & TikTok caption copied! Drop it into TikTok Upload Studio.');
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      onNotify('Download started — drop the MP4 into TikTok Studio to publish.');
    } finally {
      setSharingId(null);
    }
  }

  return (
    <section
      id="tiktok-share-studio"
      className="tiktok-studio-section"
      aria-label="Share the Human Sovereignty Video Pack"
    >
      <div className="tiktok-studio-header">
        <div>
          <span className="eyebrow-tag">
            <Film size={12} /> SHARE THE MOVEMENT · 9:16 TIKTOK &amp; REELS PACK
          </span>
          <h2 className="tiktok-studio-title">
            Post Human Sovereignty — Not AI Doom.
          </h2>
          <p className="tiktok-studio-sub">
            Ready-to-post vertical 9:16 videos with kinetic hooks, ambient audio, and pre-written
            captions. Tap <strong>Share to TikTok</strong> on mobile (opens your native Share Sheet
            with the MP4 attached) or download and drop straight into TikTok Upload Studio.
          </p>
        </div>

        <div className="tiktok-studio-links">
          <a
            href="/media/antloka-logo-avatar.jpg"
            download="antloka-channel-avatar.jpg"
            className="btn btn-outline btn-sm"
          >
            <Download size={13} /> Channel Avatar
          </a>
          <a
            href="https://www.tiktok.com/tiktokstudio/upload"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary btn-sm"
            style={{ textDecoration: 'none' }}
          >
            <ExternalLink size={13} /> Open TikTok Studio
          </a>
        </div>
      </div>

      <div className="tiktok-grid">
        {TIKTOK_EPISODES.map((ep) => {
          const isPlaying = playingId === ep.id;
          const isCopied = copiedId === ep.id;
          const isSharing = sharingId === ep.id;
          const xIntent = `https://twitter.com/intent/tweet?text=${encodeURIComponent(ep.xPost)}`;

          return (
            <article key={ep.id} className="tiktok-card">
              <div className="tiktok-media-frame">
                {isPlaying ? (
                  <>
                    <video
                      src={ep.videoUrl}
                      poster={ep.posterUrl}
                      controls
                      autoPlay
                      playsInline
                      className="tiktok-video-el"
                    />
                    <button
                      type="button"
                      className="tiktok-close-preview"
                      onClick={() => setPlayingId(null)}
                      aria-label={`Close preview for ${ep.title}`}
                    >
                      <X size={14} />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className="tiktok-poster-trigger"
                    onClick={() => setPlayingId(ep.id)}
                    aria-label={`Preview ${ep.title}`}
                  >
                    <img
                      src={ep.posterUrl}
                      alt={ep.title}
                      loading="lazy"
                      className="tiktok-poster-img"
                    />
                    <div className="tiktok-poster-scrim" />
                    <span className="tiktok-ep-badge">{ep.episodeLabel}</span>
                    <span className="tiktok-duration-badge">{ep.duration}</span>
                    <span className="tiktok-play-circle" aria-hidden="true">
                      <Play size={20} fill="currentColor" />
                    </span>
                    <div className="tiktok-poster-bottom">
                      <span className="tiktok-audience-chip">{ep.audience}</span>
                      <strong className="tiktok-poster-title">{ep.title}</strong>
                    </div>
                  </button>
                )}
              </div>

              <div className="tiktok-card-body">
                <p className="tiktok-card-hook">{ep.hook}</p>

                <div className="tiktok-card-actions">
                  <button
                    type="button"
                    className="btn btn-saffron btn-sm tiktok-share-main"
                    disabled={isSharing}
                    onClick={() => void shareVideo(ep)}
                  >
                    <Share2 size={13} />
                    {isSharing ? 'Preparing MP4…' : 'Share to TikTok'}
                  </button>

                  <div className="tiktok-card-secondary">
                    <a
                      href={ep.videoUrl}
                      download={ep.downloadName}
                      className="btn btn-outline btn-sm"
                      title="Download 9:16 MP4"
                    >
                      <Download size={13} /> MP4
                    </a>
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => void copyCaption(ep)}
                    >
                      {isCopied ? <Check size={13} /> : <Copy size={13} />}
                      {isCopied ? 'Copied' : 'Caption'}
                    </button>
                    <a
                      href={xIntent}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-outline btn-sm"
                      title="Share hook on X"
                    >
                      <Sparkles size={13} /> X
                    </a>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
