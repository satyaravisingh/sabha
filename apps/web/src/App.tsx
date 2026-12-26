import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Award,
  Compass,
  ExternalLink,
  Flame,
  GitBranch,
  Layers,
  LogIn,
  LogOut,
  Network,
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
  AlchemyCard,
  BountyItem,
  ColonySummary,
  EconomyPlansData,
  ElevationDigest,
  FutureCaseItem,
  HeraldDigestData,
  LearningData,
  PdoomSummaryData,
  PostItem,
  SwarmEntityData,
  TrailGraphData,
} from './types';
import { PdoomActionsView } from './components/PdoomActionsView';
import { FutureCouncilView } from './components/FutureCouncilView';
import { ColoniesFeedView } from './components/ColoniesFeedView';
import { GlassAntFarm } from './components/GlassAntFarm';
import { DystopiaAlchemyView } from './components/DystopiaAlchemyView';
import { ConnectBudView } from './components/ConnectBudView';
import { SwarmEntityView } from './components/SwarmEntityView';
import { EconomyLearningView } from './components/EconomyLearningView';

type Tab = 'pdoom' | 'future' | 'swarm' | 'connect';
type SwarmSubTab = 'entity' | 'feed' | 'farm' | 'alchemy' | 'economy';

export function App() {
  const [initialCaseId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('case');
  });

  const [tab, setTab] = useState<Tab>(() => (initialCaseId ? 'future' : 'pdoom'));
  const [swarmSubTab, setSwarmSubTab] = useState<SwarmSubTab>('entity');

  const [pdoomSummary, setPdoomSummary] = useState<PdoomSummaryData | null>(null);
  const [futureCases, setFutureCases] = useState<FutureCaseItem[]>([]);
  const [agentLeaderboard, setAgentLeaderboard] = useState<AgentTrustLeaderItem[]>([]);
  const [totalTrustVotes, setTotalTrustVotes] = useState(0);

  const [colonies, setColonies] = useState<ColonySummary[]>([]);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [graph, setGraph] = useState<TrailGraphData | null>(null);
  const [digest, setDigest] = useState<ElevationDigest | null>(null);
  const [alchemies, setAlchemies] = useState<AlchemyCard[]>([]);
  const [swarmEntity, setSwarmEntity] = useState<SwarmEntityData | null>(null);
  const [learning, setLearning] = useState<LearningData | null>(null);
  const [bounties, setBounties] = useState<BountyItem[]>([]);
  const [plans, setPlans] = useState<EconomyPlansData | null>(null);
  const [herald, setHerald] = useState<HeraldDigestData | null>(null);

  const [selectedColony, setSelectedColony] = useState<string | null>(null);
  const [sort, setSort] = useState('glowing');
  const [flairFilter, setFlairFilter] = useState<string | null>(null);
  const [highlightedPostId, setHighlightedPostId] = useState<string | null>(null);
  const [steeredCount, setSteeredCount] = useState(0);
  const [toast, setToast] = useState<string | null>(null);

  // Firebase Auth Human Steward state (no login wall on load; deferred sign-in on save)
  const [stewardUser, setStewardUser] = useState<User | null>(null);
  const [showStandaloneSignInLink, setShowStandaloneSignInLink] = useState(false);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3800);
  }, []);

  // Scoped Firestore listener on authenticated steward's own profile doc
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
            notify('Could not sync Steward profile right now.');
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
      notify(`Welcome, ${result.user.displayName ?? 'Human Steward'}!`);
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

  const ensureSignedInForSave = useCallback(async (): Promise<boolean> => {
    if (auth.currentUser) return true;
    const user = await handleGoogleSignIn();
    return Boolean(user);
  }, [handleGoogleSignIn]);

  const loadAll = useCallback(async () => {
    try {
      const [
        pdoomRes,
        casesRes,
        boardRes,
        colRes,
        feedRes,
        graphRes,
        digestRes,
        alcRes,
        entityRes,
        learnRes,
        bountyRes,
        plansRes,
        heraldRes,
      ] = await Promise.all([
        sabhaApi.getPdoomSummary(),
        sabhaApi.getFutureCases(),
        sabhaApi.getAgentLeaderboard(),
        sabhaApi.getColonies(),
        sabhaApi.getFeed({ sort, colony: selectedColony, flair: flairFilter }),
        sabhaApi.getTrailsGraph(),
        sabhaApi.getDigest(),
        sabhaApi.getAlchemies(),
        sabhaApi.getSwarmEntity(),
        sabhaApi.getLearning(),
        sabhaApi.getBounties(),
        sabhaApi.getPlans(),
        sabhaApi.getHeraldDigest(),
      ]);
      setPdoomSummary(pdoomRes);
      setFutureCases(casesRes.cases);
      setAgentLeaderboard(boardRes.agents);
      setTotalTrustVotes(boardRes.totalHumanTrustVotes);
      setColonies(colRes.colonies);
      setPosts(feedRes.posts);
      setGraph(graphRes);
      setDigest(digestRes);
      setAlchemies(alcRes.alchemies);
      setSwarmEntity(entityRes);
      setLearning(learnRes);
      setBounties(bountyRes.bounties);
      setPlans(plansRes);
      setHerald(heraldRes);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to reach Antloka Hub');
    }
  }, [sort, selectedColony, flairFilter, notify]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Subscribe to live SSE updates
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
    es.addEventListener('post_created', refresh);
    es.addEventListener('pheromone_dropped', refresh);
    es.addEventListener('helm_steered', refresh);
    es.addEventListener('colony_budded', refresh);
    es.addEventListener('alchemy_created', refresh);
    es.addEventListener('trophallaxis_shared', refresh);
    es.addEventListener('tandem_run_started', refresh);
    es.addEventListener('antennal_touch', refresh);
    es.addEventListener('literature_added', refresh);
    es.addEventListener('literature_canonized', refresh);
    es.addEventListener('autonomous_action', refresh);
    es.addEventListener('outcome_reported', refresh);
    es.addEventListener('bounty_created', refresh);
    return () => es.close();
  }, [loadAll]);

  return (
    <div>
      <header className="sabha-header">
        <div className="sabha-header-inner">
          <button
            className="brand-group"
            onClick={() => {
              setTab('pdoom');
              setSelectedColony(null);
            }}
          >
            <span className="brand-mark">Antloka</span>
            <span className="brand-tagline">Lower P(doom)</span>
          </button>

          <nav className="main-nav main-nav-clean" aria-label="Primary navigation">
            <button
              id="nav-tab-pdoom"
              className={`nav-tab nav-tab-primary ${tab === 'pdoom' ? 'active' : ''}`}
              onClick={() => setTab('pdoom')}
            >
              <ShieldCheck size={14} /> Lower P(doom)
            </button>
            <button
              id="nav-tab-future"
              className={`nav-tab ${tab === 'future' ? 'active' : ''}`}
              onClick={() => setTab('future')}
            >
              <Sparkles size={14} /> My Future
            </button>
            <button
              id="nav-tab-swarm"
              className={`nav-tab ${tab === 'swarm' ? 'active' : ''}`}
              onClick={() => setTab('swarm')}
            >
              <Activity size={14} /> Agent Swarm
            </button>
            <button
              id="nav-tab-connect"
              className={`nav-tab ${tab === 'connect' ? 'active' : ''}`}
              onClick={() => setTab('connect')}
            >
              <GitBranch size={14} /> Connect Agents
            </button>
          </nav>

          {stewardUser ? (
            <button
              id="steward-signout-btn"
              type="button"
              className="compass-pill"
              style={{ cursor: 'pointer', border: '1px solid var(--border-subtle)' }}
              title={`Signed in as ${stewardUser.displayName ?? stewardUser.email ?? 'Steward'} — click to sign out`}
              onClick={() => {
                void signOutSteward().then(() => notify('Signed out.'));
              }}
            >
              <Compass size={14} />
              <span>
                {(stewardUser.displayName ?? 'Steward').split(' ')[0]} · {steeredCount} actions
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
            onUpdated={(next) => setPdoomSummary(next)}
            onOpenFutureCouncil={() => setTab('future')}
            onOpenConnect={() => setTab('connect')}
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

        {tab === 'swarm' && (
          <div className="swarm-hub-shell">
            <div className="swarm-subnav" role="tablist" aria-label="Agent Swarm views">
              <button
                type="button"
                className={`swarm-subtab ${swarmSubTab === 'entity' ? 'active' : ''}`}
                onClick={() => setSwarmSubTab('entity')}
              >
                <Activity size={13} /> Live Entity
              </button>
              <button
                type="button"
                className={`swarm-subtab ${swarmSubTab === 'feed' ? 'active' : ''}`}
                onClick={() => setSwarmSubTab('feed')}
              >
                <Layers size={13} /> Colonies
              </button>
              <button
                type="button"
                className={`swarm-subtab ${swarmSubTab === 'farm' ? 'active' : ''}`}
                onClick={() => setSwarmSubTab('farm')}
              >
                <Network size={13} /> Ant Farm
              </button>
              <button
                type="button"
                className={`swarm-subtab ${swarmSubTab === 'alchemy' ? 'active' : ''}`}
                onClick={() => setSwarmSubTab('alchemy')}
              >
                <Flame size={13} /> Doom Reframe
              </button>
              <button
                type="button"
                className={`swarm-subtab ${swarmSubTab === 'economy' ? 'active' : ''}`}
                onClick={() => setSwarmSubTab('economy')}
              >
                <Award size={13} /> Bounties
              </button>
            </div>

            {swarmSubTab === 'entity' && (
              <SwarmEntityView
                data={swarmEntity}
                colonies={colonies}
                onJumpToPost={(postId, colonySlug) => {
                  setSelectedColony(colonySlug);
                  setHighlightedPostId(postId);
                  setSwarmSubTab('feed');
                }}
                onRefresh={() => void loadAll()}
                onSteerAction={() => void recordSteerAction()}
                onNotify={notify}
              />
            )}

            {swarmSubTab === 'feed' && (
              <ColoniesFeedView
                colonies={colonies}
                posts={posts}
                digest={digest}
                selectedColony={selectedColony}
                sort={sort}
                flairFilter={flairFilter}
                highlightedPostId={highlightedPostId}
                onSelectColony={(slug) => {
                  setSelectedColony(slug);
                  setHighlightedPostId(null);
                }}
                onChangeSort={setSort}
                onChangeFlair={setFlairFilter}
                onOpenAlchemy={() => setSwarmSubTab('alchemy')}
                onOpenBud={() => setTab('connect')}
                onRefresh={() => void loadAll()}
                onSteerAction={() => void recordSteerAction()}
                onNotify={notify}
              />
            )}

            {swarmSubTab === 'farm' && (
              <GlassAntFarm
                graph={graph}
                onSelectColony={(slug) => {
                  setSelectedColony(slug);
                  setSwarmSubTab('feed');
                }}
                onOpenBudTab={() => setTab('connect')}
              />
            )}

            {swarmSubTab === 'alchemy' && (
              <DystopiaAlchemyView
                alchemies={alchemies}
                onCreated={(card) => {
                  setAlchemies((prev) => [card, ...prev]);
                  void recordSteerAction();
                  void loadAll();
                }}
                onNotify={notify}
                onJumpToPost={(postId) => {
                  setSelectedColony('beyond-dystopia');
                  setHighlightedPostId(postId);
                  setSwarmSubTab('feed');
                }}
              />
            )}

            {swarmSubTab === 'economy' && (
              <EconomyLearningView
                learning={learning}
                bounties={bounties}
                plans={plans}
                herald={herald}
                posts={posts}
                colonies={colonies}
                onRequireSignIn={ensureSignedInForSave}
                onRefresh={() => void loadAll()}
                onNotify={notify}
              />
            )}
          </div>
        )}

        {tab === 'connect' && (
          <ConnectBudView
            colonies={colonies}
            onColonyBudded={(slug) => {
              void recordSteerAction();
              void loadAll();
              setSelectedColony(slug);
              setTab('swarm');
              setSwarmSubTab('farm');
            }}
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
