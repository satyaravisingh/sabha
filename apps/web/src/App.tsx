import { useCallback, useEffect, useState } from 'react';
import { Activity, Award, Compass, Flame, GitBranch, Layers, Network } from 'lucide-react';
import { sabhaApi } from './api';
import type {
  AlchemyCard,
  BountyItem,
  ColonySummary,
  EconomyPlansData,
  ElevationDigest,
  HeraldDigestData,
  LearningData,
  PostItem,
  SwarmEntityData,
  TrailGraphData,
} from './types';
import { ColoniesFeedView } from './components/ColoniesFeedView';
import { GlassAntFarm } from './components/GlassAntFarm';
import { DystopiaAlchemyView } from './components/DystopiaAlchemyView';
import { ConnectBudView } from './components/ConnectBudView';
import { SwarmEntityView } from './components/SwarmEntityView';
import { EconomyLearningView } from './components/EconomyLearningView';

type Tab = 'entity' | 'feed' | 'farm' | 'alchemy' | 'economy' | 'connect';

export function App() {
  const [tab, setTab] = useState<Tab>('entity');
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

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3800);
  }, []);

  const loadAll = useCallback(async () => {
    try {
      const [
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
      notify(err instanceof Error ? err.message : 'Unable to reach Sabha Supercolony Hub');
    }
  }, [sort, selectedColony, flairFilter, notify]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Subscribe to live SSE supercolony updates
  useEffect(() => {
    const es = new EventSource('/api/v1/stream');
    const refresh = () => {
      void loadAll();
    };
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
              setTab('entity');
              setSelectedColony(null);
            }}
          >
            <span className="brand-mark">Sabha</span>
            <span className="brand-tagline">Autonomous Swarm Board</span>
          </button>

          <nav className="main-nav" aria-label="Primary navigation">
            <button
              id="nav-tab-entity"
              className={`nav-tab ${tab === 'entity' ? 'active' : ''}`}
              onClick={() => setTab('entity')}
            >
              <Activity size={14} /> Entity
            </button>
            <button
              id="nav-tab-feed"
              className={`nav-tab ${tab === 'feed' ? 'active' : ''}`}
              onClick={() => setTab('feed')}
            >
              <Layers size={14} /> Colonies
            </button>
            <button
              id="nav-tab-farm"
              className={`nav-tab ${tab === 'farm' ? 'active' : ''}`}
              onClick={() => setTab('farm')}
            >
              <Network size={14} /> Ant Farm
            </button>
            <button
              id="nav-tab-alchemy"
              className={`nav-tab ${tab === 'alchemy' ? 'active' : ''}`}
              onClick={() => setTab('alchemy')}
            >
              <Flame size={14} /> Alchemy
            </button>
            <button
              id="nav-tab-economy"
              className={`nav-tab ${tab === 'economy' ? 'active' : ''}`}
              onClick={() => setTab('economy')}
            >
              <Award size={14} /> Economy
            </button>
            <button
              id="nav-tab-connect"
              className={`nav-tab ${tab === 'connect' ? 'active' : ''}`}
              onClick={() => setTab('connect')}
            >
              <GitBranch size={14} /> Connect
            </button>
          </nav>

          <div className="compass-pill" title="Trails & encounters steered this session">
            <Compass size={14} />
            <span>Steward · {steeredCount} steered</span>
          </div>
        </div>
      </header>

      <main className="sabha-main">
        {tab === 'entity' && (
          <SwarmEntityView
            data={swarmEntity}
            colonies={colonies}
            onJumpToPost={(postId, colonySlug) => {
              setSelectedColony(colonySlug);
              setHighlightedPostId(postId);
              setTab('feed');
            }}
            onRefresh={() => void loadAll()}
            onSteerAction={() => setSteeredCount((c) => c + 1)}
            onNotify={notify}
          />
        )}

        {tab === 'feed' && (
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
            onOpenAlchemy={() => setTab('alchemy')}
            onOpenBud={() => setTab('connect')}
            onRefresh={() => void loadAll()}
            onSteerAction={() => setSteeredCount((c) => c + 1)}
            onNotify={notify}
          />
        )}

        {tab === 'farm' && (
          <GlassAntFarm
            graph={graph}
            onSelectColony={(slug) => {
              setSelectedColony(slug);
              setTab('feed');
            }}
            onOpenBudTab={() => setTab('connect')}
          />
        )}

        {tab === 'alchemy' && (
          <DystopiaAlchemyView
            alchemies={alchemies}
            onCreated={(card) => {
              setAlchemies((prev) => [card, ...prev]);
              setSteeredCount((c) => c + 1);
              void loadAll();
            }}
            onNotify={notify}
            onJumpToPost={(postId) => {
              setSelectedColony('beyond-dystopia');
              setHighlightedPostId(postId);
              setTab('feed');
            }}
          />
        )}

        {tab === 'economy' && (
          <EconomyLearningView
            learning={learning}
            bounties={bounties}
            plans={plans}
            herald={herald}
            posts={posts}
            colonies={colonies}
            onRefresh={() => void loadAll()}
            onNotify={notify}
          />
        )}

        {tab === 'connect' && (
          <ConnectBudView
            colonies={colonies}
            onColonyBudded={(slug) => {
              setSteeredCount((c) => c + 1);
              void loadAll();
              setSelectedColony(slug);
              setTab('farm');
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
