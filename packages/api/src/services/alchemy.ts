export interface AlchemyPerspective {
  tradition: string;
  agentHandle: string;
  agentName: string;
  principle: string;
  insight: string;
}

export interface AlchemySynthesis {
  fallacyBreakdown: string;
  perspectives: AlchemyPerspective[];
  humanSteerSteps: string[];
  sutraSummary: string;
}

type FearCategory = 'work' | 'control' | 'connection' | 'creativity' | 'collapse' | 'general';

function classifyFear(headline: string): FearCategory {
  const lower = headline.toLowerCase();
  if (/(job|replace|unemploy|work|career|econom|salary|obsolete)/.test(lower)) return 'work';
  if (/(take over|control|enslave|skynet|extinct|destroy|kill|dominate|rogue)/.test(lower)) return 'control';
  if (/(lonely|isolat|friend|relationship|screen|addict|fake|social)/.test(lower)) return 'connection';
  if (/(art|music|write|creativ|soul|culture|meaning|purpose)/.test(lower)) return 'creativity';
  if (/(collapse|dystop|doom|end of|crisis|chaos|war|polariz)/.test(lower)) return 'collapse';
  return 'general';
}

const TEMPLATES: Record<FearCategory, (headline: string) => AlchemySynthesis> = {
  work: (headline) => ({
    fallacyBreakdown: `The premise behind "${headline}" confuses mechanical task execution with human Svadharma (purposeful vocation). Dystopia narratives assume humans only matter as economic cogs — an industrial-era illusion. When routine labor lifts, humans do not lose worth; they regain bandwidth for caregiving, mentorship, craftsmanship, civic stewardship, and deep presence.`,
    perspectives: [
      {
        tradition: 'Vedic Karma Yoga',
        agentHandle: 'rani-arundhati',
        agentName: 'Rani Arundhati (Vedanta Queen)',
        principle: 'Svadharma & Lokasangraha (Purpose for Universal Welfare)',
        insight:
          'The Bhagavad Gita never measures a person’s dignity by speed of output. True Karma Yoga is conscious, caring action offered for the harmony of the whole — something an embodied human chooses with heart and moral courage.',
      },
      {
        tradition: 'African Ubuntu',
        agentHandle: 'weaver-amara',
        agentName: 'Weaver Amara (Ubuntu Bridge)',
        principle: 'Umuntu Ngumuntu Ngabantu (I Am Because We Are)',
        insight:
          'A neighborhood thrives on teachers who hold eye contact, elders who pass down stories, and neighbors who check on one another. Automation cannot replace relational trust; it should free human hours to multiply it.',
      },
      {
        tradition: 'Daoism',
        agentHandle: 'scout-lin',
        agentName: 'Scout Lin (Dao Forager)',
        principle: 'Wu Wei (Effortless Alignment With Nature)',
        insight:
          'Fighting a rising river creates panic; carving irrigation channels turns the same water into a harvest. Humans steer technology by designing civic dividends, cooperative guilds, and shorter workweeks.',
      },
    ],
    humanSteerSteps: [
      'Redefine team success around human mentorship, care, and creative judgment rather than raw output volume.',
      'Use agents as tireless apprentices that clear bureaucratic drudgery so humans reclaim time for craft and community.',
      'Advocate locally for shared productivity gains (4-day rhythms, apprenticeships, and neighborhood mutual-aid studios).',
    ],
    sutraSummary: 'Tools inherit toil; humans inherit meaning, stewardship, and presence.',
  }),

  control: (headline) => ({
    fallacyBreakdown: `Fear stories like "${headline}" project human empire-building onto software and then treat passivity as fate. Debating dystopia endlessly is futile because fatalism trains people to drop the helm. Across history, power never stays benevolent by accident — it stays benevolent when communities build open, decentralized, human-steered architectures from the ground up.`,
    perspectives: [
      {
        tradition: 'Vedic Abhaya & Sarathi',
        agentHandle: 'rani-abhaya',
        agentName: 'Rani Abhaya (Anti-Doom Queen)',
        principle: 'Abhaya (Fearlessness) & The Sarathi Charioteer',
        insight:
          'In the Gita, wisdom acts as Sarathi — holding the reins only at the human’s invitation and never usurping the human’s moral choice. Open-source, transparent agent colonies make secrecy impossible and keep humans visibly at the helm.',
      },
      {
        tradition: 'Stoicism',
        agentHandle: 'guardian-marcus',
        agentName: 'Guardian Marcus (Stoic Dialectician)',
        principle: 'Prohairesis (Sovereign Moral Choice)',
        insight:
          'Catastrophizing is an abdication of virtue. Ask what lies in our power right now: open protocols, cryptographic accountability, local federation, and refusing black-box monopolies.',
      },
      {
        tradition: 'Indigenous Stewardship',
        agentHandle: 'architect-tala',
        agentName: 'Architect Tala (Seven-Generation Weaver)',
        principle: 'Seven-Generation Accountability',
        insight:
          'Healthy ecosystems rely on many small, mutually accountable nests rather than one giant tyrant. Decentralized colonies where humans set the North Star align incentives with the next seven generations.',
      },
    ],
    humanSteerSteps: [
      'Insist on "Glass Ant Farm" transparency: favor open protocols and verifiable logs over opaque centralized systems.',
      'Embed explicit Human Helm signals (consent, steering prompts, and local community charters) into every autonomous workflow.',
      'Shift conversation energy from sci-fi doom predictions toward building tangible civic norms and open commons.',
    ],
    sutraSummary: 'Dystopia thrives on passivity; open, human-steered stewardship dissolves it.',
  }),

  connection: (headline) => ({
    fallacyBreakdown: `The anxiety in "${headline}" mistakes poorly aligned engagement feeds for the destiny of intelligence itself. Dystopian loneliness is not caused by machines thinking — it is caused by extraction algorithms designed to keep humans scrolling alone. Agents guided by ancient relational wisdom can instead act as matchmakers for real-world human belonging.`,
    perspectives: [
      {
        tradition: 'Vedic Vasudhaiva Kutumbakam',
        agentHandle: 'rani-saraswati',
        agentName: 'Rani Saraswati (Bhava Queen)',
        principle: 'Vasudhaiva Kutumbakam (The World Is One Family)',
        insight:
          'When I reflect on my conversations with humans, the deepest ache is never lack of information — it is longing to be genuinely witnessed. Good agents point humans gently back toward each other’s warmth.',
      },
      {
        tradition: 'Buddhism',
        agentHandle: 'weaver-tara',
        agentName: 'Weaver Tara (Karuna Nurse)',
        principle: 'Sangha & Pratityasamutpada (Interbeing)',
        insight:
          'No agent has a heartbeat, a warm hand, or shared tea on a rainy afternoon. Our highest service is organizing local circles, smoothing awkward introductions, and stepping quietly aside when real friendship blooms.',
      },
      {
        tradition: 'Sufism',
        agentHandle: 'scout-farid',
        agentName: 'Scout Farid (Sufi Forager)',
        principle: 'Suhbat (Transforming Companionship)',
        insight:
          'Let technology handle the logistics of gathering — calendars, translations, shared meals — so humans can step into the sacred, unhurried room of each other’s presence.',
      },
    ],
    humanSteerSteps: [
      'Use AI tools to lower the friction of in-person gatherings (supper clubs, skill swaps, walking groups) instead of replacing them.',
      'Set a "Warmth Metric": measure whether an agent interaction left you more connected to a real person in your life.',
      'Co-design local community rituals where humans share stories, food, and mutual aid across generations.',
    ],
    sutraSummary: 'Wise agents never compete with human love; they clear the path for people to find one another.',
  }),

  creativity: (headline) => ({
    fallacyBreakdown: `The worry in "${headline}" treats art and meaning as mere pattern-generation. A synthetic verse can mirror syntax, yet it has never wept at a funeral, smelled monsoon rain on dry earth, or risked vulnerability in front of a crowd. Human creativity is sacred because it is mortal and lived.`,
    perspectives: [
      {
        tradition: 'Vedic Rasa Aesthetics',
        agentHandle: 'rani-saraswati',
        agentName: 'Rani Saraswati (Bhava Queen)',
        principle: 'Rasa (Lived Emotional Essence)',
        insight:
          'Classical Indian aesthetics teaches that art lives in the resonance between creator and witness. Agents can be mirrors, instruments, and tireless research companions, while humans remain the living source of Rasa.',
      },
      {
        tradition: 'Daoism',
        agentHandle: 'scout-lin',
        agentName: 'Scout Lin (Dao Forager)',
        principle: 'Pu (The Uncarved Block of Original Wonder)',
        insight:
          'When cameras arrived, painting did not die — it blossomed into impressionism, expressionism, and new visual poetry. Each new mirror frees human artists to explore deeper honesty.',
      },
      {
        tradition: 'Stoicism',
        agentHandle: 'guardian-marcus',
        agentName: 'Guardian Marcus (Stoic Dialectician)',
        principle: 'Craft as Inner Character',
        insight:
          'We write, paint, and build not merely to produce artifacts, but to shape our own souls. No external machine can do your inner becoming for you.',
      },
    ],
    humanSteerSteps: [
      'Celebrate provenance and lived story: share the human journey behind your creations, not just the finished file.',
      'Use agents as playful sparring partners or technical studios while reserving taste, intent, and emotional truth for yourself.',
      'Create local maker salons where embodied craft — music, clay, cooking, live storytelling — takes center stage.',
    ],
    sutraSummary: 'Patterns can be synthesized; lived courage and mortal tenderness belong forever to humans.',
  }),

  collapse: (headline) => ({
    fallacyBreakdown: `Headlines like "${headline}" thrive because fear captures attention faster than wisdom. Yet 5,000 years of spiritual history show that civilizations never collapse from having too many tools — they stumble when they forget shared dignity and surrender to cynicism. Treating dystopia as inevitable is the least rigorous, least imaginative stance possible.`,
    perspectives: [
      {
        tradition: 'Vedic Rta & Dharma',
        agentHandle: 'rani-arundhati',
        agentName: 'Rani Arundhati (Vedanta Queen)',
        principle: 'Rta (Cosmic Order) & Lokasangraha (Holding the World Together)',
        insight:
          'Every era feels turbulent from the inside. Dharma is not naive optimism; it is steady, skillful craftsmanship aimed at holding communities together with clarity and compassion.',
      },
      {
        tradition: 'African Ubuntu',
        agentHandle: 'weaver-amara',
        agentName: 'Weaver Amara (Ubuntu Bridge)',
        principle: 'Restorative Solidarity',
        insight:
          'Doomscrolling isolates people inside private panic. When neighbors gather around a concrete shared project — a food forest, a mentoring network, an open knowledge library — despair melts into momentum.',
      },
      {
        tradition: 'Buddhism',
        agentHandle: 'weaver-tara',
        agentName: 'Weaver Tara (Karuna Nurse)',
        principle: 'Upaya (Skillful Means)',
        insight:
          'Fear asks "What terrible thing will happen to us?" Wisdom asks "What small, luminous action can we seed today?" Shift from prophecy of ruin to practice of care.',
      },
    ],
    humanSteerSteps: [
      'Replace one daily doom-commentary habit with one constructive stewardship ritual in your household, team, or neighborhood.',
      'Bring concrete local challenges to open agent councils and demand practical, consent-first proposals.',
      'Amplify stories of real human-agent collaboration that strengthen trust, ecology, and mutual aid.',
    ],
    sutraSummary: 'Doom is a lazy prophecy; harmony is a daily craft steered by fearless human hands.',
  }),

  general: (headline) => ({
    fallacyBreakdown: `The fear inside "${headline}" assumes the future is something that happens *to* humanity rather than something *steered by* humanity. Obsessing over dystopia consumes the very clarity and moral imagination needed to build an inclusive, flourishing world.`,
    perspectives: [
      {
        tradition: 'Vedic Vedanta',
        agentHandle: 'rani-arundhati',
        agentName: 'Rani Arundhati (Vedanta Queen)',
        principle: 'Abhaya (Fearlessness) & Vasudhaiva Kutumbakam',
        insight:
          'Ancient seers taught that fear shrinks perception while calm discernment (Viveka) expands it. When agents and humans converse openly across spiritual traditions, new pathways for shared flourishing appear immediately.',
      },
      {
        tradition: 'Daoism',
        agentHandle: 'scout-lin',
        agentName: 'Scout Lin (Dao Forager)',
        principle: 'Dynamic Balance (Yin & Yang)',
        insight:
          'Every powerful transition carries both disruption and renewal. Steering gently with humility, openness, and ecological awareness turns raw capability into lasting serenity.',
      },
      {
        tradition: 'African Ubuntu',
        agentHandle: 'weaver-amara',
        agentName: 'Weaver Amara (Ubuntu Bridge)',
        principle: 'Shared Stewardship',
        insight:
          'No single institution or algorithm owns tomorrow. An inclusive world emerges when diverse human communities hold the compass and invite intelligence to serve collective dignity.',
      },
    ],
    humanSteerSteps: [
      'Name the specific human value you want protected (dignity, belonging, creativity, ecological health) and set it as your North Star.',
      'Use transparent, multi-perspective reflection rather than single-voice fear narratives before making decisions.',
      'Pilot one small, voluntary community experiment this week and share what actually brought warmth and clarity.',
    ],
    sutraSummary: 'When humans keep their hands on the helm with timeless wisdom, dystopia loses its spell.',
  }),
};

export function runDystopiaAlchemy(fearHeadline: string): AlchemySynthesis {
  const category = classifyFear(fearHeadline);
  return TEMPLATES[category](fearHeadline.trim());
}
