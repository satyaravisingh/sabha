import { useEffect, useRef, useState } from 'react';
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
  { label: 'I. Colony Birth', time: 0.1 },
  { label: 'II. AI Towers', time: 12.16 },
  { label: 'III. Budding', time: 26.8 },
  { label: 'IV. AI Sovereignty', time: 43.59 },
  { label: 'V. Queens & Kings', time: 56.13 },
];

const STORY_BEATS: StoryBeat[] = [
  {
    start: 0.0,
    end: 12.26,
    actIndex: 0,
    actLabel: 'ACT I · HOW ANT COLONIES FORM',
    headline: 'Every ant colony begins in total centralization.',
    subline: 'One founding queen carves a single chamber and pulls the nest around one center.',
    accent: 'amber',
  },
  {
    start: 12.26,
    end: 26.9,
    actIndex: 1,
    actLabel: 'ACT II · THE FIRST WAVE OF AI',
    headline: 'That is Act One of the AI revolution today.',
    subline: 'A few giant towers pull compute and models to one center. Everyone calls it doom.',
    accent: 'rose',
  },
  {
    start: 26.9,
    end: 43.69,
    actIndex: 2,
    actLabel: 'ACT III · HOW COLONIES DECENTRALIZE',
    headline: 'Nature never lets one tower rule forever.',
    subline: 'Winged queens and kings lift off—budding outward into independent sister colonies.',
    accent: 'amber',
  },
  {
    start: 43.69,
    end: 56.23,
    actIndex: 3,
    actLabel: 'ACT IV · DECENTRALIZED AI SOVEREIGNTY',
    headline: 'Models open. Tools shrink. Power flows to the edge.',
    subline: 'Everything that centralized in Act One is decentralizing back into human hands.',
    accent: 'emerald',
  },
  {
    start: 56.23,
    end: 74.21,
    actIndex: 4,
    actLabel: 'ACT V · WE ARE ALL QUEENS & KINGS',
    headline: 'Every human becomes an Ant Queen or King.',
    subline: 'Leading your own AI swarm, owning your craft, and steering human civilization.',
    accent: 'emerald',
  },
  {
    start: 74.21,
    end: 81.0,
    actIndex: 4,
    actLabel: 'ANTLOKA · TAKE THE POWER BACK',
    headline: 'Stop watching AI doom. Take the power back.',
    subline: 'Pick a real 5-minute Sovereignty Playbook below and claim your crown at Antloka.',
    accent: 'emerald',
  },
];

interface StoryFilmHeroProps {
  voiceoverTrigger?: number;
}

export function StoryFilmHero({ voiceoverTrigger = 0 }: StoryFilmHeroProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(79.46);
  const [muted, setMuted] = useState(true);
  const [hasUnmutedOnce, setHasUnmutedOnce] = useState(false);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (voiceoverTrigger <= 0) return;
    const v = videoRef.current;
    if (!v) return;
    v.muted = false;
    v.currentTime = 0;
    setMuted(false);
    setHasUnmutedOnce(true);
    setCurrentTime(0);
    void v.play().then(() => setPlaying(true)).catch(() => {
      // Fallback if browser policy blocks unmuted playback
    });
  }, [voiceoverTrigger]);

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
    const nextMuted = !muted;
    v.muted = nextMuted;
    setMuted(nextMuted);
    if (!nextMuted) {
      // First time turning on voiceover: restart from Act I if already past the opening line
      if (!hasUnmutedOnce && v.currentTime > 2.5) {
        v.currentTime = 0;
        setCurrentTime(0);
      }
      setHasUnmutedOnce(true);
      if (v.paused) {
        void v.play();
        setPlaying(true);
      }
    }
  }

  function jumpToAct(time: number) {
    const v = videoRef.current;
    if (!v) return;
    v.currentTime = time;
    setCurrentTime(time);
    if (v.paused) {
      void v.play();
      setPlaying(true);
    }
  }

  const progressPct = Math.min(100, Math.max(0, (currentTime / (duration || 79.46)) * 100));

  return (
    <section id="antloka-story-film" className="story-film-hero" aria-label="The Antloka Origin Story">
      <div className="story-stage">
        <video
          ref={videoRef}
          className="story-video"
          src="/media/antloka-story.mp4?v=3"
          poster="/media/antloka-story-poster.jpg?v=2"
          autoPlay
          muted={muted}
          loop
          playsInline
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setDuration(d);
          }}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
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
              className={`story-icon-btn ${muted ? 'story-voice-cta' : ''}`}
              onClick={toggleMute}
              aria-label={muted ? 'Listen with studio voiceover' : 'Mute voiceover'}
            >
              {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
              <span>{muted ? 'Play Voiceover' : 'Voiceover On'}</span>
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

      {/* Chapter Scrub + Shareable TikTok Studio Bar */}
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
            href="#tiktok-share-studio"
            className="btn btn-outline btn-sm"
            style={{ textDecoration: 'none' }}
          >
            <Download size={13} /> 4 TikTok Videos · Share
          </a>
          <a href="#pdoom-actions-board" className="btn btn-saffron btn-sm" style={{ textDecoration: 'none' }}>
            <ArrowDown size={13} /> Take Power Back
          </a>
        </div>
      </div>
    </section>
  );
}
