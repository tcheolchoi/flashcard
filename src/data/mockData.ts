import { PresetSample, WordItem } from '../types';

export const INITIAL_SAMPLE_WORDS: WordItem[] = [
  {
    id: 'w-1',
    english: 'Resilient',
    korean: '회복력이 있는, 쾌활한',
    pos: '형용사',
    phonetic: '/rɪˈzɪl.jənt/',
    exampleEn: 'She is a resilient person who handles stress well.',
    exampleKo: '그녀는 스트레스를 잘 이겨내는 회복력이 좋은 사람입니다.',
    selected: true,
    status: 'unlearned',
  },
  {
    id: 'w-2',
    english: 'Meticulous',
    korean: '꼼꼼한, 세심한',
    pos: '형용사',
    phonetic: '/məˈtɪk.jə.ləs/',
    exampleEn: 'He is meticulous about keeping his records clean.',
    exampleKo: '그는 기록을 깨끗하게 유지하는 데 매우 꼼꼼합니다.',
    selected: true,
    status: 'unlearned',
  },
  {
    id: 'w-3',
    english: 'Collaborate',
    korean: '협력하다, 공동으로 작업하다',
    pos: '동사',
    phonetic: '/kəˈlæb.ə.reɪt/',
    exampleEn: 'Teams collaborate to build innovative products.',
    exampleKo: '팀원들은 혁신적인 제품을 만들기 위해 협력합니다.',
    selected: true,
    status: 'unlearned',
  },
  {
    id: 'w-4',
    english: 'Versatile',
    korean: '다재다능한, 다용도의',
    pos: '형용사',
    phonetic: '/ˈvɜː.sə.taɪl/',
    exampleEn: 'This tool is extremely versatile for all design tasks.',
    exampleKo: '이 도구는 모든 디자인 작업에 극도로 다용도로 쓰입니다.',
    selected: true,
    status: 'unlearned',
  },
  {
    id: 'w-5',
    english: 'Perspective',
    korean: '관점, 시각, 견해',
    pos: '명사',
    phonetic: '/pəˈspek.tɪv/',
    exampleEn: 'Try to look at the problem from a fresh perspective.',
    exampleKo: '새로운 관점에서 문제를 바라보려고 노력해보세요.',
    selected: true,
    status: 'unlearned',
  },
];

export const RANDOM_VOCAB_BANK: Omit<WordItem, 'id' | 'selected' | 'status'>[] = [
  { english: 'Resilient', korean: '회복력이 있는, 쾌활한', pos: '형용사', phonetic: '/rɪˈzɪl.jənt/', exampleEn: 'She is a resilient person who handles stress well.', exampleKo: '그녀는 스트레스를 잘 이겨내는 회복력이 좋은 사람입니다.' },
  { english: 'Meticulous', korean: '꼼꼼한, 세심한', pos: '형용사', phonetic: '/məˈtɪk.jə.ləs/', exampleEn: 'He is meticulous about keeping his records clean.', exampleKo: '그는 기록을 깨끗하게 유지하는 데 매우 꼼꼼합니다.' },
  { english: 'Collaborate', korean: '협력하다, 공동으로 작업하다', pos: '동사', phonetic: '/kəˈlæb.ə.reɪt/', exampleEn: 'Teams collaborate to build innovative products.', exampleKo: '팀원들은 혁신적인 제품을 만들기 위해 협력합니다.' },
  { english: 'Versatile', korean: '다재다능한, 다용도의', pos: '형용사', phonetic: '/ˈvɜː.sə.taɪl/', exampleEn: 'This tool is extremely versatile for all design tasks.', exampleKo: '이 도구는 모든 디자인 작업에 극도로 다용도로 쓰입니다.' },
  { english: 'Perspective', korean: '관점, 시각, 견해', pos: '명사', phonetic: '/pəˈspek.tɪv/', exampleEn: 'Try to look at the problem from a fresh perspective.', exampleKo: '새로운 관점에서 문제를 바라보려고 노력해보세요.' },
  { english: 'Implement', korean: '시행하다, 이행하다', pos: '동사', phonetic: '/ˈɪm.plɪ.ment/', exampleEn: 'We will implement the new policy next week.', exampleKo: '우리는 다음 주에 새 정책을 시행할 예정입니다.' },
  { english: 'Substantial', korean: '상당한, 실질적인', pos: '형용사', phonetic: '/səbˈstæn.ʃəl/', exampleEn: 'There was a substantial increase in productivity.', exampleKo: '생산성이 상당히 향상되었습니다.' },
  { english: 'Feasible', korean: '실현 가능한, 적절한', pos: '형용사', phonetic: '/ˈfiː.zə.bəl/', exampleEn: 'It is not feasible to finish this project today.', exampleKo: '오늘 이 프로젝트를 끝내는 것은 실현 가능하지 않습니다.' },
  { english: 'Optimize', korean: '최적화하다', pos: '동사', phonetic: '/ˈɒp.tɪ.maɪz/', exampleEn: 'We need to optimize our website for mobile devices.', exampleKo: '모바일 기기에 맞춰 웹사이트를 최적화해야 합니다.' },
  { english: 'Precedent', korean: '선례, 전례', pos: '명사', phonetic: '/ˈpres.ɪ.dənt/', exampleEn: 'This decision sets an important precedent for future cases.', exampleKo: '이 결정은 향후 사례에 대한 중요한 선례를 남깁니다.' },
  { english: 'Itinerary', korean: '여행 일정표', pos: '명사', phonetic: '/aɪˈtɪn.ər.ər.i/', exampleEn: 'Please send me a copy of your flight itinerary.', exampleKo: '항공권 여행 일정표 복사본을 보내주세요.' },
  { english: 'Accommodation', korean: '숙박 시설, 숙소', pos: '명사', phonetic: '/əˌkɒm.əˈdeɪ.ʃən/', exampleEn: 'We booked our accommodation near the beach.', exampleKo: '해변 근처에 숙소를 예약했습니다.' },
  { english: 'Destination', korean: '목적지, 도착지', pos: '명사', phonetic: '/ˌdes.tɪˈneɪ.ʃən/', exampleEn: 'Paris is a popular travel destination.', exampleKo: '파리는 인기가 많은 여행 목적지입니다.' },
  { english: 'Departure', korean: '출발, 출국', pos: '명사', phonetic: '/dɪˈpɑː.tʃər/', exampleEn: 'The flight departure is delayed by one hour.', exampleKo: '비행기 출발이 1시간 지연되었습니다.' },
  { english: 'Recommendation', korean: '추천, 권장사항', pos: '명사', phonetic: '/ˌrek.ə.menˈdeɪ.ʃən/', exampleEn: 'Can you give us a dinner recommendation?', exampleKo: '저녁 식사할 장소를 추천해주실 수 있나요?' },
  { english: 'Algorithm', korean: '알고리즘, 연산 절차', pos: '명사', phonetic: '/ˈæl.ɡə.rɪ.ðəm/', exampleEn: 'The search algorithm ranks pages by relevance.', exampleKo: '검색 알고리즘은 관련성에 따라 페이지 순위를 매깁니다.' },
  { english: 'Asynchronous', korean: '비동기식의', pos: '형용사', phonetic: '/eɪˈsɪŋ.krə.nəs/', exampleEn: 'JavaScript uses asynchronous functions to handle HTTP requests.', exampleKo: '자바스크립트는 HTTP 요청을 처리하기 위해 비동기 함수를 사용합니다.' },
  { english: 'Empower', korean: '권한을 주다, 자율권을 부여하다', pos: '동사', phonetic: '/ɪmˈpaʊ.ər/', exampleEn: 'Education empowers people to achieve their goals.', exampleKo: '교육은 사람들이 목표를 달성할 수 있도록 역량을 키워줍니다.' },
  { english: 'Paradigm', korean: '패러다임, 전형적인 예', pos: '명사', phonetic: '/ˈpær.ə.daɪm/', exampleEn: 'AI is creating a new paradigm in software development.', exampleKo: '인공지능은 소프트웨어 개발에 새로운 패러다임을 만들고 있습니다.' },
  { english: 'Aesthetic', korean: '미적인, 심미적인', pos: '형용사', phonetic: '/esˈθet.ɪk/', exampleEn: 'The design has high aesthetic value and modern appeal.', exampleKo: '이 디자인은 높은 미적 가치와 현대적인 매력을 지니고 있습니다.' },
];

export const RANDOM_JAPANESE_VOCAB_BANK: Omit<WordItem, 'id' | 'selected' | 'status'>[] = [
  { english: 'りんご (林檎)', korean: '사과', pos: '명사', phonetic: '[ringo]', exampleEn: '毎日リンゴを一つ食べます。', exampleKo: '매일 사과를 하나 먹습니다.' },
  { english: 'かんしゃ (感謝)', korean: '감사', pos: '명사', phonetic: '[kansha]', exampleEn: '心から感謝いたします。', exampleKo: '진심으로 감사드립니다.' },
  { english: 'やくそく (約束)', korean: '약속', pos: '명사', phonetic: '[yakusoku]', exampleEn: '友達と時間を約束했습니다。', exampleKo: '친구와 시간을 약속했습니다.' },
  { english: 'どりょく (努力)', korean: '노력', pos: '명사', phonetic: '[doryoku]', exampleEn: '夢を叶えるために努力します。', exampleKo: '꿈을 이루기 위해 노력합니다.' },
  { english: 'えがお (笑顔)', korean: '웃는 얼굴, 미소', pos: '명사', phonetic: '[egao]', exampleEn: '彼女の笑顔は周りを明るくします。', exampleKo: '그녀의 미소는 주변을 밝게 합니다.' },
  { english: 'ちょうせん (挑戦)', korean: '도전', pos: '명사', phonetic: '[chousen]', exampleEn: '新しい分野に挑戦します。', exampleKo: '새로운 분야에 도전합니다.' },
  { english: 'じゅんび (準備)', korean: '준비', pos: '명사', phonetic: '[junbi]', exampleEn: '旅行の準備が完了しました。', exampleKo: '여행 준비가 완료되었습니다.' },
  { english: 'しゅうかん (習慣)', korean: '습관', pos: '명사', phonetic: '[shuukan]', exampleEn: '早起きは良い習慣です。', exampleKo: '일찍 일어나는 것은 좋은 습관입니다.' },
  { english: 'せいちょう (成長)', korean: '성장', pos: '명사', phonetic: '[seichou]', exampleEn: '失敗を通じて成長します。', exampleKo: '실패를 통해 성장합니다.' },
  { english: 'そうぞう (創造)', korean: '창조', pos: '명사', phonetic: '[souzou]', exampleEn: '新しい価値を創造します。', exampleKo: '새로운 가치를 창조합니다.' },
  { english: 'べんり (便利)', korean: '편리함', pos: '형용사', phonetic: '[benri]', exampleEn: 'このアプリはとても便利です。', exampleKo: '이 앱은 매우 편리합니다.' },
  { english: 'たいせつ (大切)', korean: '소중함, 중요함', pos: '형용사', phonetic: '[taisetsu]', exampleEn: '家族との時間を大切にしています。', exampleKo: '가족과의 시간을 소중히 하고 있습니다.' },
  { english: 'やさしい (優しい)', korean: '상냥하다, 친절하다', pos: '형용사', phonetic: '[yasashii]', exampleEn: '彼は誰にでも優しいです。', exampleKo: '그는 누구에게나 친절합니다.' },
  { english: 'たのしい (楽しい)', korean: '즐겁다', pos: '형용사', phonetic: '[tanoshii]', exampleEn: '日本語の勉強はとても楽しいです。', exampleKo: '일본어 공부는 매우 즐겁습니다.' },
  { english: 'おもしろい (面白い)', korean: '재미있다, 흥미롭다', pos: '형용사', phonetic: '[omoshiroi]', exampleEn: 'この本は本当に面白いです。', exampleKo: '이 책은 정말 재미있습니다.' },
];

export function getRandomWords(count: number, lang: 'en' | 'ja' = 'en'): WordItem[] {
  const bank = lang === 'ja' ? RANDOM_JAPANESE_VOCAB_BANK : RANDOM_VOCAB_BANK;
  const shuffled = [...bank].sort(() => 0.5 - Math.random());
  const selected = [];
  const targetCount = Math.max(1, count);

  for (let i = 0; i < targetCount; i++) {
    const item = shuffled[i % shuffled.length];
    const uniqueId = `rand-${Date.now()}-${i}-${Math.random().toString(36).substring(2, 6)}`;
    selected.push({
      ...item,
      id: uniqueId,
      selected: true,
      status: 'unlearned' as const,
    });
  }

  return selected;
}

export const PRESET_SAMPLES: PresetSample[] = [
  {
    id: 'preset-toeic',
    title: '비즈니스 필수 영단어',
    description: '토익 및 일상 업무 회화에서 자주 나오는 고빈도 어휘 5선',
    languageMode: 'en',
    words: [
      { english: 'Implement', korean: '시행하다, 실행하다', pos: '동사', phonetic: '/ˈɪm.plɪ.ment/', exampleEn: 'We implement new ideas.', exampleKo: '우리는 새로운 아이디어를 실행합니다.' },
      { english: 'Substantial', korean: '상당한, 실질적인', pos: '형용사', phonetic: '/səbˈstæn.ʃəl/', exampleEn: 'Substantial growth was reported.', exampleKo: '상당한 성장이 보고되었습니다.' },
      { english: 'Feasible', korean: '실현 가능한', pos: '형용사', phonetic: '/ˈfiː.zə.bəl/', exampleEn: 'The plan is feasible.', exampleKo: '그 계획은 실현 가능합니다.' },
      { english: 'Optimize', korean: '최적화하다', pos: '동사', phonetic: '/ˈɒp.tɪ.maɪz/', exampleEn: 'Optimize your code.', exampleKo: '코드를 최적화하세요.' },
      { english: 'Precedent', korean: '선례, 전례', pos: '명사', phonetic: '/ˈpres.ɪ.dənt/', exampleEn: 'This sets a precedent.', exampleKo: '이것은 선례를 만듭니다.' },
    ],
  },
  {
    id: 'preset-travel',
    title: '해외여행 필수 어휘',
    description: '공항, 호텔, 이동 시 바로 쓰는 실전 여행 표현 5선',
    languageMode: 'en',
    words: [
      { english: 'Itinerary', korean: '여행 일정표', pos: '명사', phonetic: '/aɪˈtɪn.ər.ər.i/', exampleEn: 'Check your flight itinerary.', exampleKo: '비행기 여행 일정표를 확인하세요.' },
      { english: 'Accommodation', korean: '숙소, 숙박시설', pos: '명사', phonetic: '/əˌkɒm.əˈdeɪ.ʃən/', exampleEn: 'Book accommodation early.', exampleKo: '숙소를 일찍 예약하세요.' },
      { english: 'Destination', korean: '목적지', pos: '명사', phonetic: '/ˌdes.tɪˈneɪ.ʃən/', exampleEn: 'Arrival at destination.', exampleKo: '목적지에 도착했습니다.' },
      { english: 'Departure', korean: '출발, 출국', pos: '명사', phonetic: '/dɪˈpɑː.tʃər/', exampleEn: 'Flight departure gate.', exampleKo: '비행기 탑승 게이트.' },
      { english: 'Recommendation', korean: '추천', pos: '명사', phonetic: '/ˌrek.ə.menˈdeɪ.ʃən/', exampleEn: 'Any hotel recommendation?', exampleKo: '호텔 추천해 주실 곳이 있나요?' },
    ],
  },
  {
    id: 'preset-ja-basic',
    title: 'JLPT 필수 기초 일본어',
    description: '일상 생활 및 JLPT 시험에 자주 출제되는 기본 일본어 어휘 5선',
    languageMode: 'ja',
    words: [
      { english: 'りんご (林檎)', korean: '사과', pos: '명사', phonetic: '[ringo]', exampleEn: '毎日リンゴを一つ食べます。', exampleKo: '매일 사과를 하나 먹습니다.' },
      { english: 'かんしゃ (感謝)', korean: '감사', pos: '명사', phonetic: '[kansha]', exampleEn: '心から感謝いたします。', exampleKo: '진심으로 감사드립니다.' },
      { english: 'やくそく (約束)', korean: '약속', pos: '명사', phonetic: '[yakusoku]', exampleEn: '友達と時間を約束しました。', exampleKo: '친구와 시간을 약속했습니다.' },
      { english: 'べんり (便利)', korean: '편리함', pos: '형용사', phonetic: '[benri]', exampleEn: 'このアプリはとても便利です。', exampleKo: '이 앱은 매우 편리합니다.' },
      { english: 'たのしい (楽しい)', korean: '즐겁다', pos: '형용사', phonetic: '[tanoshii]', exampleEn: '日本語の勉強はとても楽しいです。', exampleKo: '일본어 공부는 매우 즐겁습니다.' },
    ],
  },
];
