export type ArticleContentBlock =
  | {
      type: "paragraph";
      text: string;
    }
  | {
      type: "heading";
      text: string;
    }
  | {
      type: "quote";
      text: string;
    }
  | {
      type: "list";
      items: string[];
    };

export type ArticleReadingData = {
  id: string;
  category: string;
  title: string;
  subtitle: string;
  author: {
    name: string;
    initials: string;
  };
  publishedAt: string;
  readTime: string;
  imageCaption: string;
  content: ArticleContentBlock[];
  engagement: {
    likes: string;
    comments: string;
  };
};

export type RelatedArticle = {
  id: string;
  title: string;
  subtitle: string;
};

export const articleReadingData: ArticleReadingData = {
  id: "on-slow-reading",
  category: "Technology & Literature",
  title:
    "The Art of Slow Reading: Why Deep Engagement with Text Matters More Than Ever",
  subtitle:
    "In a world of infinite scrolling and skimming, the practice of slow, deliberate reading offers a path back to understanding, empathy, and genuine intellectual growth.",
  author: {
    name: "Rahat Hossain",
    initials: "RH",
  },
  publishedAt: "Aug 18, 2026",
  readTime: "12 min read",
  imageCaption: "Image: Unsplash / A quiet reading corner",
  engagement: {
    likes: "2.4K",
    comments: "128",
  },
  content: [
    {
      type: "paragraph",
      text: "There is a particular kind of silence that descends when you truly lose yourself in a book. It is not the absence of sound - it is the presence of attention, so complete that the world beyond the page ceases to matter. This is the experience of slow reading, and it is becoming increasingly rare.",
    },
    {
      type: "paragraph",
      text: "In our current information landscape, we consume words at an unprecedented rate. Social media feeds, news aggregators, and algorithmic recommendations deliver an endless stream of text optimized for speed - headlines designed to be scanned, articles structured for skimming, threads meant to be scrolled through in seconds.",
    },
    {
      type: "heading",
      text: "The Neuroscience of Deep Reading",
    },
    {
      type: "paragraph",
      text: "Research from cognitive neuroscientists has revealed something remarkable: the brain processes text differently depending on how we read. When we skim - jumping from keyword to keyword, extracting the gist - we activate a specific set of neural pathways. But when we read slowly and attentively, something fundamentally different happens.",
    },
    {
      type: "quote",
      text: "Deep reading activates the same brain regions involved in experiencing events firsthand - we don't just understand a character's pain, we neurologically feel it.",
    },
    {
      type: "paragraph",
      text: "The regions responsible for empathy, spatial reasoning, and emotional processing light up during deep reading. We don't merely decode symbols on a page - we simulate entire worlds. This is why a great novel can leave us feeling as though we've lived another life.",
    },
    {
      type: "heading",
      text: "Reclaiming the Practice",
    },
    {
      type: "paragraph",
      text: "Slow reading is not about reading fewer words per minute. It is about reading with intention - allowing yourself to pause at a beautiful sentence, to sit with an idea that challenges your assumptions, to follow a metaphor into unexpected territory.",
    },
    {
      type: "list",
      items: [
        "Set aside dedicated reading time - even 20 minutes daily without distractions",
        "Choose long-form writing that rewards sustained attention",
        "Read physical books or use distraction-free digital readers",
        "Keep a reading journal to reflect on what you've read",
        "Discuss what you're reading with others - conversation deepens comprehension",
      ],
    },
    {
      type: "paragraph",
      text: "The world will not slow down for us. But within the pages of a book - within the careful architecture of a well-crafted essay - we can find a different kind of time. A time measured not in seconds scrolled, but in ideas understood, emotions felt, and perspectives gained.",
    },
  ],
};

export const relatedArticles: RelatedArticle[] = [
  { id: "related-1", title: "Title here", subtitle: "Subtitle here" },
  { id: "related-2", title: "Title here", subtitle: "Subtitle here" },
  { id: "related-3", title: "Title here", subtitle: "Subtitle here" },
  { id: "related-4", title: "Title here", subtitle: "Subtitle here" },
  { id: "related-5", title: "Title here", subtitle: "Subtitle here" },
];
