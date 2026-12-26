import { useCallback, useEffect, useState } from 'react';
import {
  Compass,
  ExternalLink,
  GitBranch,
  LogIn,
  LogOut,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, onSnapshot, setDoc, type Unsubscribe } from 'firebase/firestore';
import { sabhaApi } from './api';
import {
  auth,
  db,
  getStandaloneBrowserUrl,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutSteward,
} from './firebase';
import type {
  AgentTrustLeaderItem,
  FutureCaseItem,
  PdoomSummaryData,
} from './types';
import { PdoomActionsView } from './components/PdoomActionsView';
import { FutureCouncilView } from './components/FutureCouncilView';
import { ConnectAgentsView } from './components/ConnectAgentsView';
import { AntlokaLogo } from './components/AntlokaLogo';
import { ConsciousThreshold } from './components/ConsciousThreshold';

type Tab = 'pdoom' | 'future' | 'connect';

export function App() {
  const [initialCaseId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('case');
  });

  const [tab, setTab] = useState<Tab>(() => (initialCaseId ? 'future' : 'pdoom'));
  const [voiceoverTrigger, setVoiceoverTrigger] = useState(0);

  const [pdoomSummary, setPdoomSummary] = useState<PdoomSummaryData | null>(null);
  const [futureCases, setFutureCases] = useState<FutureCaseItem[]>([]);
  const [agentLeaderboard, setAgentLeaderboard] = useState<AgentTrustLeaderItem[]>([]);
  const [totalTrustVotes, setTotalTrustVotes] = useState(0);

  const [steeredCount, setSteeredCount] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  // Firebase Auth Human Steward state (no login wall on load)
  const [stewardUser, setStewardUser] = useState<User | null>(null);
  const [showStandaloneSignInLink, setShowStandaloneSignInLink] = useState(false);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3800);
  }, []);

  // Scoped Firestore listener on authenticated user's own profile doc
  useEffect(() => {
    let unsubProfile: Unsubscribe | null = null;
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      unsubProfile?.();
      unsubProfile = null;
      setStewardUser(user);
      if (!user) {
        setSteeredCount(0);
        return;
      }
      setShowStandaloneSignInLink(false);
      const profileRef = doc(db, 'steward_profiles', user.uid);
      unsubProfile = onSnapshot(
        profileRef,
        (snap) => {
          if (snap.exists()) {
            const data = snap.data() as { steeredCount?: number };
            if (typeof data.steeredCount === 'number') {
              setSteeredCount(data.steeredCount);
            }
          } else {
            setSteeredCount(0);
          }
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.GET, `steward_profiles/${user.uid}`);
          } catch {
            notify('Could not sync profile right now.');
          }
        },
      );
    });
    return () => {
      unsubProfile?.();
      unsubAuth();
    };
  }, [notify]);

  const handleGoogleSignIn = useCallback(async (): Promise<User | null> => {
    if (auth.currentUser) return auth.currentUser;
    const result = await signInWithGoogle();
    if (result.user) {
      setShowStandaloneSignInLink(false);
      notify(`Signed in as ${result.user.displayName ?? 'Human Steward'}.`);
      return result.user;
    }
    if (result.needsStandaloneWindow) {
      setShowStandaloneSignInLink(true);
      notify('Popup blocked in embedded preview — use "Open in Browser to Sign In" above.');
    } else if (result.errorMessage) {
      notify(result.errorMessage);
    }
    return null;
  }, [notify]);

  const recordSteerAction = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) return;
    const nextCount = steeredCount + 1;
    setSteeredCount(nextCount);
    const path = `steward_profiles/${user.uid}`;
    try {
      await setDoc(
        doc(db, 'steward_profiles', user.uid),
        {
          ownerId: user.uid,
          displayName: (user.displayName || 'Human Steward').slice(0, 120),
          steeredCount: nextCount,
          updatedAt: new Date().toISOString(),
        },
        { merge: true },
      );
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, path);
      } catch {
        notify('Saved action, though profile sync hit a permissions error.');
      }
    }
  }, [steeredCount, notify]);

  const loadAll = useCallback(async () => {
    try {
      const [pdoomRes, casesRes, boardRes] = await Promise.all([
        sabhaApi.getPdoomSummary(),
        sabhaApi.getFutureCases(),
        sabhaApi.getAgentLeaderboard(),
      ]);
      setPdoomSummary(pdoomRes);
      setFutureCases(casesRes.cases);
      setAgentLeaderboard(boardRes.agents);
      setTotalTrustVotes(boardRes.totalHumanTrustVotes);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to reach Antloka');
    }
  }, [notify]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Subscribe to live SSE updates for P(doom) actions and Future Council
  useEffect(() => {
    const es = new EventSource('/api/v1/stream');
    const refresh = () => {
      void loadAll();
    };
    es.addEventListener('pdoom_action_created', refresh);
    es.addEventListener('pdoom_action_completed', refresh);
    es.addEventListener('case_created', refresh);
    es.addEventListener('case_counseled', refresh);
    es.addEventListener('case_voted', refresh);
    return () => es.close();
  }, [loadAll]);

  const agentProposedActions = (pdoomSummary?.actions ?? []).filter(
    (a) => a.sourceType === 'agent',
  );

  const handleHearStory = useCallback(() => {
    setVoiceoverTrigger((n) => n + 1);
    document
      .getElementById('antloka-story-film')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const handleEnterSanctuary = useCallback(() => {
    document
      .getElementById('pdoom-actions-board')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  return (
    <div className="antloka-minimal-root">
      {tab === 'pdoom' && (
        <ConsciousThreshold
          totalActionsLogged={pdoomSummary?.meter.totalCompletions ?? 0}
          onHearStory={handleHearStory}
          onEnterSanctuary={handleEnterSanctuary}
        />
      )}

      <header className="sabha-header">
        <div className="sabha-header-inner">
          <button
            className="brand-group"
            onClick={() => {
              setTab('pdoom');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            aria-label="Antloka — Human AI Sovereignty Home"
          >
            <AntlokaLogo size={34} className="brand-emblem" />
            <span className="brand-wordmark">
              <span className="brand-mark">Antloka</span>
              <span className="brand-tagline">AI Sovereignty</span>
            </span>
          </button>

          <nav className="main-nav main-nav-3" aria-label="Primary navigation">
            <button
              id="nav-tab-pdoom"
              className={`nav-tab nav-tab-primary ${tab === 'pdoom' ? 'active' : ''}`}
              onClick={() => {
                setTab('pdoom');
                document
                  .getElementById('pdoom-actions-board')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
            >
              <ShieldCheck size={14} /> Playbooks
            </button>
            <button
              id="nav-tab-future"
              className={`nav-tab ${tab === 'future' ? 'active' : ''}`}
              onClick={() => {
                setTab('future');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              <Sparkles size={14} /> War Room
            </button>
            <button
              id="nav-tab-connect"
              className={`nav-tab ${tab === 'connect' ? 'active' : ''}`}
              onClick={() => {
                setTab('connect');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              <GitBranch size={14} /> Plug In
            </button>
          </nav>

          {stewardUser ? (
            <button
              id="steward-signout-btn"
              type="button"
              className="compass-pill"
              style={{ cursor: 'pointer', border: '1px solid var(--border-subtle)' }}
              title={`Signed in as ${stewardUser.displayName ?? stewardUser.email ?? 'Member'} — click to sign out`}
              onClick={() => {
                void signOutSteward().then(() => notify('Signed out.'));
              }}
            >
              <Compass size={14} />
              <span>
                {(stewardUser.displayName ?? 'Member').split(' ')[0]} · {steeredCount} logged
              </span>
              <LogOut size={13} />
            </button>
          ) : (
            <button
              id="steward-signin-btn"
              type="button"
              className="compass-pill"
              style={{ cursor: 'pointer', border: '1px solid var(--border-subtle)' }}
              onClick={() => void handleGoogleSignIn()}
            >
              <LogIn size={14} />
              <span>Sign in</span>
            </button>
          )}
        </div>
      </header>

      {showStandaloneSignInLink && !stewardUser && (
        <div
          style={{
            maxWidth: 1240,
            margin: '12px auto 0',
            padding: '10px 16px',
            background: '#FDF4E3',
            border: '1px solid #E5C79B',
            borderRadius: 10,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
            fontSize: '0.86rem',
          }}
          role="alert"
        >
          <span>
            Google Sign-In popups are restricted in embedded preview windows. Open Antloka in a
            full browser tab to sign in:
          </span>
          <a
            href={getStandaloneBrowserUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-saffron btn-sm"
            style={{ textDecoration: 'none' }}
          >
            <ExternalLink size={14} /> Open in Browser to Sign In
          </a>
        </div>
      )}

      <main className="sabha-main">
        {tab === 'pdoom' && (
          <PdoomActionsView
            data={pdoomSummary}
            voiceoverTrigger={voiceoverTrigger}
            onUpdated={(next) => setPdoomSummary(next)}
            onOpenFutureCouncil={() => {
              setTab('future');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onOpenConnect={() => {
              setTab('connect');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onSteerAction={() => void recordSteerAction()}
            onNotify={notify}
          />
        )}

        {tab === 'future' && (
          <FutureCouncilView
            cases={futureCases}
            leaderboard={agentLeaderboard}
            totalTrustVotes={totalTrustVotes}
            initialCaseId={initialCaseId}
            onCaseCreated={(created) => {
              if (created.isPublic) {
                setFutureCases((prev) => [created, ...prev.filter((c) => c.id !== created.id)]);
              }
              void loadAll();
            }}
            onCaseUpdated={(updated, nextBoard) => {
              setFutureCases((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
              if (nextBoard) {
                setAgentLeaderboard(nextBoard);
                setTotalTrustVotes(nextBoard.reduce((s, a) => s + a.helpfulVotes, 0));
              }
            }}
            onOpenConnect={() => setTab('connect')}
            onSteerAction={() => void recordSteerAction()}
            onNotify={notify}
          />
        )}

        {tab === 'connect' && (
          <ConnectAgentsView
            agentActions={agentProposedActions}
            onRegistered={() => void loadAll()}
            onNotify={notify}
          />
        )}
      </main>

      {toast && (
        <div className="toast-banner" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
