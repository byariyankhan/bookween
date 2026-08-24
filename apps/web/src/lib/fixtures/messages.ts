export type MessageAuthor = {
  id: string;
  name: string;
  initials: string;
  color: string;
  online: boolean;
};

export type ChatMessage = {
  id: string;
  from: "me" | "them";
  text: string;
};

export type MessageConversation = MessageAuthor & {
  time: string;
  preview: string;
  unread: boolean;
  // Real message-request flag from the API (0036); fixture rows omit it.
  isRequest?: boolean;
  kind: "person" | "group";
  messages: ChatMessage[];
};

export const messageConversations: MessageConversation[] = [
  {
    id: "sarah-ahmed",
    name: "Sarah Ahmed",
    initials: "SA",
    color: "#8C50A0",
    online: true,
    time: "2m",
    preview: "Your article on empathy was...",
    unread: true,
    kind: "person",
    messages: [
      {
        id: "sarah-1",
        from: "them",
        text: "Hi Rahat! I just finished reading your article on slow reading.",
      },
      {
        id: "sarah-2",
        from: "me",
        text: "Thank you Sarah! That means a lot.",
      },
      {
        id: "sarah-3",
        from: "them",
        text: "The neuroscience section was fascinating - how deep reading activates empathy circuits.",
      },
      {
        id: "sarah-4",
        from: "me",
        text: "I can share the Maryanne Wolf paper that inspired it!",
      },
      {
        id: "sarah-5",
        from: "them",
        text: "Yes please! Would love to cite it in my essay.",
      },
      {
        id: "sarah-6",
        from: "me",
        text: "Sending it now. Happy to brainstorm together!",
      },
    ],
  },
  {
    id: "tanvir-rahman",
    name: "Tanvir Rahman",
    initials: "TR",
    color: "#28648C",
    online: true,
    time: "15m",
    preview: "Thanks for the feedback!",
    unread: true,
    kind: "person",
    messages: [
      {
        id: "tanvir-1",
        from: "them",
        text: "Thanks for the feedback!",
      },
      {
        id: "tanvir-2",
        from: "me",
        text: "Anytime. The draft is getting stronger.",
      },
    ],
  },
  {
    id: "nusrat-jahan",
    name: "Nusrat Jahan",
    initials: "NJ",
    color: "#B43C50",
    online: false,
    time: "1h",
    preview: "Have you read the new Tagore...",
    unread: false,
    kind: "person",
    messages: [
      {
        id: "nusrat-1",
        from: "them",
        text: "Have you read the new Tagore translation?",
      },
    ],
  },
  {
    id: "essay-weekly",
    name: "Essay Weekly",
    initials: "EW",
    color: "#146450",
    online: false,
    time: "3h",
    preview: "We'd like to feature your article",
    unread: false,
    kind: "group",
    messages: [
      {
        id: "essay-1",
        from: "them",
        text: "We'd like to feature your article in next week's issue.",
      },
    ],
  },
  {
    id: "arif-karim",
    name: "Arif Karim",
    initials: "AK",
    color: "#503C8C",
    online: false,
    time: "5h",
    preview: "That bookshelf essay was spot on",
    unread: false,
    kind: "person",
    messages: [
      {
        id: "arif-1",
        from: "them",
        text: "That bookshelf essay was spot on.",
      },
    ],
  },
  {
    id: "lit-journal-bd",
    name: "Lit Journal BD",
    initials: "LJ",
    color: "#A06428",
    online: false,
    time: "1d",
    preview: "Submission received",
    unread: false,
    kind: "group",
    messages: [
      {
        id: "lit-1",
        from: "them",
        text: "Submission received. We'll review it this week.",
      },
    ],
  },
  {
    id: "fahmida-nabi",
    name: "Fahmida Nabi",
    initials: "FN",
    color: "#3C825A",
    online: false,
    time: "2d",
    preview: "Can we collaborate on a piece?",
    unread: false,
    kind: "person",
    messages: [
      {
        id: "fahmida-1",
        from: "them",
        text: "Can we collaborate on a piece?",
      },
    ],
  },
];
