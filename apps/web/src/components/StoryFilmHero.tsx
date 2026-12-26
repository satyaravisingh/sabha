import { useRef, useState } from 'react';
import {
  ArrowDown,
  Download,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface StoryBeat {
  start: number;
  end: number;
  actIndex: number;
  actLabel: string;
  headline: string;
  subline: string;
  accent?: 'amber' | 'rose' | 'emerald';
}

const STORY_ACTS = [
  { label: 'I. Centralization', time: 0.1 },
  { label: 'II. The Panic', time: 9.1 },
  { label: 'III. Decentralization', time: 18.1 },
  { label: 'IV. Human Sovereignty', time: 27.1 },
];

const STORY_BEATS: StoryBeat[] = [
  {
    start: 0,
    end: 4.5,
    actIndex: 0,
    actLabel: 'ACT I · THE FIRST QUEEN',
    headline: 'Every AI revolution begins the way an ant colony does.',
    subline: 'A few centralized giants pull all the compute, models, and power into one tower.',
    accent: 'amber',
  },
  {
    start: 4.5,
    end: 9.0,
    actIndex: 0,
    actLabel: 'ACT I · THE FIRST QUEEN',
    headline: 'Centralized empires rise fast. Everyone calls it doom.',
    subline: 'From the ground, it looks like one monolith will own the future forever.',
    accent: 'amber',
  },
  {
    start: 9.0,
    end: 13.5,
    actIndex: 1,
    actLabel: 'ACT II · THE PANIC',
    headline: 'Founders panic. Creators freeze. Feeds drown in AI slop.',
    subline: 'Asking the monolith if you will survive only makes humans feel smaller.',
    accent: 'rose',
  },
  {
    start: 13.5,
    end: 18.0,
    actIndex: 1,
    actLabel: 'ACT II · BENEATH THE SURFACE',
    headline: 'Yet beneath the shadow, a million tunnels quietly awaken.',
    subline: 'Open models, indie builders, and real human communities start branching outward.',
    accent: 'emerald',
  },
  {
    start: 18.0,
    end: 22.5,
    actIndex: 2,
    actLabel: 'ACT III · THE BUDDING',
    headline: 'Nature never lets one Ant Queen rule the earth forever.',
    subline: 'In every living supercolony, new queens lift off and bud outward across the hills.',
    accent: 'amber',
  },
  {
    start: 22.5,
    end: 27.0,
    actIndex: 2,
    actLabel: 'ACT III · DECENTRALIZATION',
    headline: 'Models open. Tools scatter. Everything decentralizes.',
    subline: 'What begins as one centralized tower always breaks back out to the edge.',
    accent: 'emerald',
  },
  {
    start: 27.0,
    end: 31.5,
    actIndex: 3,
    actLabel: 'ACT IV · HUMAN SOVEREIGNTY',
    headline: 'In the end, power returns to human civilization.',
    subline: 'Founders, creators, families, and builders holding the reins—with AI as our tool.',
    accent: 'emerald',
  },
  {
    start: 31.5,
    end: 37.0,
    actIndex: 3,
    actLabel: 'ANTLOKA · TAKE THE POWER BACK',
    headline: 'Stop watching AI doom. Take the power back.',
    subline: 'Pick a real 5-minute Sovereignty Playbook below and join the human comeback.',
    accent: 'emerald',
  },
];

export function StoryFilmHero() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(36);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(true);

  const activeBeat =
    STORY_BEATS.find((b) => currentTime >= b.start && currentTime < b.end) ?? STORY_BEATS[0];

  function togglePlay() {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      void v.play();
      setPlaying(true);
    } else {
      v.pause();
      setPlaying(false);
    }
  }

  function toggleMute() {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
    if (v.paused) {
      void v.play();
      setPlaying(true);
    }
  }

  function jumpToAct(seconds: number) {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = seconds;
    setCurrentTime(seconds);
    if (v.paused) {
      void v.play();
      setPlaying(true);
    }
  }

  const progressPct = Math.min(100, Math.max(0, (currentTime / Math.max(1, duration)) * 100));

  return (
    <section className="story-film-section" aria-label="The Antloka Origin Story">
      <div className="story-stage">
        <video
          ref={videoRef}
          className="story-video"
          src="/media/antloka-story.mp4"
          poster="/media/antloka-story-poster.jpg"
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => {
            if (e.currentTarget.duration > 0) setDuration(e.currentTarget.duration);
          }}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onClick={togglePlay}
        />

        {/* Subtle cinema vignette for legible typography on every screen */}
        <div className="story-scrim" />

        {/* Top Bar inside Cinema Frame */}
        <div className="story-top-bar">
          <span className={`story-act-pill accent-${activeBeat.accent ?? 'amber'}`}>
            {activeBeat.actLabel}
          </span>

          <div className="story-top-controls">
            <button
              type="button"
              className="story-icon-btn"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute ambient score' : 'Mute ambient score'}
            >
              {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
              <span>{muted ? 'Sound On' : 'Sound Playing'}</span>
            </button>
            <button
              type="button"
              className="story-icon-btn"
              onClick={togglePlay}
              aria-label={playing ? 'Pause story video' : 'Play story video'}
            >
              {playing ? <Pause size={14} /> : <Play size={14} />}
            </button>
            <button
              type="button"
              className="story-icon-btn"
              onClick={() => jumpToAct(0)}
              aria-label="Replay story from Act I"
            >
              <RotateCcw size={14} />
            </button>
          </div>
        </div>

        {/* Kinetic Synced Editorial Subtitles */}
        <div className="story-caption-overlay">
          <h2 key={activeBeat.headline} className="story-caption-headline">
            {activeBeat.headline}
          </h2>
          <p key={activeBeat.subline} className="story-caption-subline">
            {activeBeat.subline}
          </p>
        </div>

        {/* Continuous Cinema Progress Bar */}
        <div className="story-progress-rail">
          <div className="story-progress-bar" style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      {/* Chapter Scrub + Shareable TikTok Download Bar */}
      <div className="story-footer-bar">
        <div className="story-chapters" role="tablist" aria-label="Story chapters">
          {STORY_ACTS.map((act, idx) => (
            <button
              key={act.label}
              type="button"
              role="tab"
              aria-selected={activeBeat.actIndex === idx}
              className={`story-chapter-btn ${activeBeat.actIndex === idx ? 'active' : ''}`}
              onClick={() => jumpToAct(act.time)}
            >
              {act.label}
            </button>
          ))}
        </div>

        <div className="story-footer-actions">
          <a
            href="/media/antloka-story-tiktok.mp4"
            download="antloka-human-sovereignty-9x16.mp4"
            className="btn btn-outline btn-sm"
          >
            <Download size={13} /> Download 9:16 TikTok Video
          </a>
          <a href="#pdoom-actions-board" className="btn btn-saffron btn-sm" style={{ textDecoration: 'none' }}>
            <ArrowDown size={13} /> Take Power Back
          </a>
        </div>
      </div>
    </section>
  );
}
