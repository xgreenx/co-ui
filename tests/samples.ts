// `npm run samples` writes this file from page/answers/.

import type { Routes } from '../page/answers.js'

/** A sample for each route the page asks, and for those of co that it does not. */
export const samples: Routes & Record<string, unknown> = {
'disk.look': {
  "looked_at": "2026-05-04T10:20:00+00:00",
  "looking": false,
  "failed": null,
  "free": 61203283968,
  "docker_off": false,
  "by_settings": false,
  "freeing": null,
  "run": null,
  "run_failed": null,
  "docker": null,
  "kinds": [
    {
      "kind": "builds",
      "name": "Build folders",
      "ticked": true,
      "up_to": false,
      "bytes": 52000000000,
      "things": 2,
      "mark": "54e688a95e47d1c9f9db9b93ae8828c16a3e7831f514197293dd4cfa3657973e",
      "goes": [
        {
          "name": "work/site/target",
          "bytes": 40000000000
        },
        {
          "name": "work/timetable/target",
          "bytes": 12000000000
        }
      ],
      "stays": [
        {
          "name": "work/calendar/target",
          "why": "a build runs in it"
        }
      ]
    },
    {
      "kind": "caches",
      "name": "Downloaded packages",
      "ticked": true,
      "up_to": false,
      "bytes": 4300000000,
      "things": 1,
      "mark": "91ec3b7fa67517977833040e99d28886f3f2ae0d900edc448814d22200ef3e03",
      "goes": [
        {
          "name": "downloads/npm",
          "bytes": 4300000000
        }
      ],
      "stays": []
    },
    {
      "kind": "packages",
      "name": "Installed packages",
      "ticked": true,
      "up_to": true,
      "bytes": 12400000000,
      "things": 1,
      "mark": "d66c4b74658a3875899d803620d72de25e8844fc3debeadc2ff6fdc531fe5e84",
      "goes": [
        {
          "name": "work/site/node_modules",
          "bytes": 12400000000
        }
      ],
      "stays": []
    },
    {
      "kind": "images",
      "name": "Docker images",
      "ticked": false,
      "up_to": true,
      "bytes": 0,
      "things": 0,
      "mark": "6155c6f758c1b7d1463bc824c821f4e0a5f3a17944efaa2c3a104d72298dd71d",
      "goes": [],
      "stays": []
    }
  ]
},
'msg.traffic': {
  "asks": [
    {
      "id": "M-200014",
      "since": "2026-05-04T10:15:00+00:00",
      "from": "dev-2",
      "to": "dev-1",
      "read": "2026-05-04T10:16:00+00:00",
      "review": false,
      "state": "waiting",
      "task": "T-0004"
    },
    {
      "id": "M-200003",
      "since": "2026-05-02T10:00:00+00:00",
      "from": "rev-1",
      "to": "dev-2",
      "read": null,
      "review": false,
      "state": "old",
      "task": null
    },
    {
      "id": "M-200012",
      "since": "2026-05-04T10:12:00+00:00",
      "from": "dev-1",
      "to": "rev-1",
      "read": null,
      "review": true,
      "state": "waiting",
      "task": "T-0001"
    }
  ],
  "messages": [
    {
      "id": "M-200011",
      "at": "2026-05-04T10:11:00+00:00",
      "from": "rev-1",
      "to": [
        "dev-2"
      ],
      "kind": "answer",
      "re": null,
      "task": null
    },
    {
      "id": "M-200012",
      "at": "2026-05-04T10:12:00+00:00",
      "from": "dev-1",
      "to": [
        "rev-1"
      ],
      "kind": "ask",
      "re": null,
      "task": "T-0001"
    },
    {
      "id": "M-200013",
      "at": "2026-05-04T10:13:00+00:00",
      "from": "rev-1",
      "to": [
        "dev-1"
      ],
      "kind": "answer",
      "re": null,
      "task": "T-0001"
    },
    {
      "id": "M-200014",
      "at": "2026-05-04T10:15:00+00:00",
      "from": "dev-2",
      "to": [
        "dev-1"
      ],
      "kind": "ask",
      "re": null,
      "task": "T-0004"
    }
  ],
  "more": false
},
'page.day': {
  "events": [
    {
      "at": "2026-05-04T07:00:00+00:00",
      "task": "T-0001",
      "by": "dev-1",
      "kind": "linked",
      "pr": "https://github.com/acme/shop/pull/7"
    },
    {
      "at": "2026-05-04T07:10:00+00:00",
      "task": "T-0002",
      "by": "dev-1",
      "kind": "created"
    },
    {
      "at": "2026-05-04T07:15:00+00:00",
      "task": "T-0002",
      "by": null,
      "kind": "moved",
      "to": "next"
    },
    {
      "at": "2026-05-04T07:20:00+00:00",
      "task": "T-0001",
      "by": "dev-1",
      "kind": "settled",
      "pr": "https://github.com/acme/shop/pull/7",
      "state": "merged"
    },
    {
      "at": "2026-05-04T07:30:00+00:00",
      "task": "T-0003",
      "by": "dev-1",
      "kind": "blocked",
      "to": "owner"
    },
    {
      "at": "2026-05-04T07:40:00+00:00",
      "task": "T-0009",
      "by": "dev-1",
      "kind": "taken",
      "row": "Map"
    }
  ],
  "titles": {
    "T-0001": "Garden shop",
    "T-0002": "Bus times",
    "T-0009": "Town map"
  },
  "next": null,
  "unread": 0
},
'page.decisions': {
  "decisions": [
    {
      "id": "P-0002",
      "day": "2026-05-04",
      "task": "T-0001",
      "words": "Leave the search as it is until the summer.",
      "settles": "The search stays as it is until the summer.",
      "replaced_by": null
    },
    {
      "id": "P-0001",
      "day": "2026-05-02",
      "task": null,
      "words": "Leave the search as it is.",
      "settles": "The search stays as it is.",
      "replaced_by": "P-0002"
    }
  ],
  "next": null,
  "unread": 0
},
'page.deploys': {
  "deploys": [
    {
      "run": "https://github.com/acme/site/actions/runs/12",
      "name": "The site",
      "started": "2026-05-04T08:00:00+00:00",
      "stands": {
        "kind": "goes"
      },
      "ends": "2026-05-04T08:21:00+00:00",
      "of": 4,
      "steps": [
        {
          "name": "Build",
          "stands": {
            "kind": "ended",
            "how": "success"
          },
          "started": "2026-05-04T08:00:10+00:00",
          "ended": "2026-05-04T08:06:40+00:00",
          "ends": null
        },
        {
          "name": "Try it",
          "stands": {
            "kind": "ended",
            "how": "success"
          },
          "started": "2026-05-04T08:07:00+00:00",
          "ended": "2026-05-04T08:12:00+00:00",
          "ends": null
        },
        {
          "name": "Roll out",
          "stands": {
            "kind": "goes"
          },
          "started": "2026-05-04T08:14:00+00:00",
          "ended": null,
          "ends": "2026-05-04T08:19:00+00:00"
        }
      ]
    },
    {
      "run": "https://github.com/acme/site/actions/runs/11",
      "name": "The site",
      "started": "2026-05-03T16:00:00+00:00",
      "stands": {
        "kind": "ended",
        "how": "failure",
        "at": "2026-05-03T16:09:00+00:00"
      },
      "ends": null,
      "of": null,
      "steps": []
    }
  ]
},
'page.follow': {
  "started": "2026-05-04T08:00:00+00:00",
  "mail": 1,
  "store": 0,
  "staff": 0,
  "waits": 0,
  "prs": 0,
  "unnamed": 0,
  "quiet": 0,
  "disk": 0,
  "deploys": 0,
  "runs": 0
},
'page.gripes': {
  "gripes": [
    {
      "id": "G-0001",
      "text": "Labels are typed twice, once for the till and once for the shelf",
      "times": 3,
      "by": [
        "dev-1",
        "dev-2",
        "rev-1"
      ],
      "lost": 85,
      "since": "2026-05-01T09:00:00+00:00",
      "stands": {
        "is": "open"
      }
    },
    {
      "id": "G-0002",
      "text": "The label printer stops after ten labels",
      "times": 2,
      "by": [
        "dev-1",
        "dev-2"
      ],
      "lost": 40,
      "since": "2026-05-01T09:00:00+00:00",
      "stands": {
        "is": "mending",
        "task": "T-0001",
        "row": "Printer"
      }
    },
    {
      "id": "G-0003",
      "text": "The paper for the labels ran out on a Saturday",
      "times": 1,
      "by": [
        "dev-2"
      ],
      "lost": 30,
      "since": "2026-05-01T09:00:00+00:00",
      "stands": {
        "is": "mended",
        "task": "T-0001",
        "row": "Paper"
      }
    },
    {
      "id": "G-0004",
      "text": "Two members count the same shelf",
      "times": 1,
      "by": [
        "rev-1"
      ],
      "lost": 15,
      "since": "2026-05-01T09:00:00+00:00",
      "stands": {
        "is": "decided",
        "decision": "P-0002"
      }
    },
    {
      "id": "G-0005",
      "text": "The till is slow in the morning",
      "times": 1,
      "by": [
        "dev-1"
      ],
      "lost": 0,
      "since": "2026-05-01T09:00:00+00:00",
      "stands": {
        "is": "no",
        "reason": "The till is due for a new one in June."
      }
    }
  ]
},
'page.history': {
  "entries": [
    {
      "place": "2026-05-04T07:40:00/https://github.com/acme/site/pull/12",
      "day": "2026-05-04",
      "at": "2026-05-04T07:40:00+00:00",
      "kind": "merged",
      "pr": "https://github.com/acme/site/pull/12"
    },
    {
      "place": "2026-05-04T07:30:00/item-4",
      "day": "2026-05-04",
      "at": "2026-05-04T07:30:00+00:00",
      "kind": "asked",
      "n": 4,
      "text": "Put the new basket on the site?",
      "ended": {
        "how": "approved"
      }
    },
    {
      "place": "2026-05-04T00:00:00/P-0002",
      "day": "2026-05-04",
      "at": null,
      "kind": "decided",
      "id": "P-0002",
      "text": "Seeds are sold by weight.",
      "replaced_by": null
    }
  ],
  "next": null,
  "hidden": 1
},
'page.look': {
  "creatures": {
    "developer": "dart",
    "reviewer": "eye"
  },
  "sigils": {
    "developer": "code",
    "reviewer": "eye"
  },
  "orbits": {
    "now": "Now"
  },
  "names": {}
},
'page.mail': {
  "tasks": [
    {
      "task": "T-0001",
      "unread": 4
    }
  ]
},
'page.members': {
  "members": [
    {
      "name": "dev-1",
      "role": "developer",
      "state": "working",
      "since": "2026-05-04T10:00:00+00:00",
      "stands": null
    },
    {
      "name": "dev-2",
      "role": "developer",
      "state": "idle",
      "since": "2026-05-02T09:00:00+00:00",
      "stands": null
    },
    {
      "name": "dev-3",
      "role": null,
      "state": "off",
      "since": null,
      "stands": {
        "is": "unable",
        "why": "off"
      }
    },
    {
      "name": "rev-1",
      "role": "reviewer",
      "state": "headless",
      "since": null,
      "stands": {
        "is": "waits",
        "for": "run",
        "task": "T-0002",
        "row": null,
        "whom": [],
        "since": "2026-05-04T10:08:00+00:00"
      }
    }
  ]
},
'page.merge_titles': {
  "titles": [
    {
      "pr": {
        "owner": "acme",
        "repo": "site",
        "number": 28
      },
      "title": "Show the opening hours"
    },
    {
      "pr": {
        "owner": "acme",
        "repo": "site",
        "number": 31
      },
      "title": "Print the menu for summer"
    }
  ]
},
'page.merges': {
  "switched": {
    "to": "on",
    "by": {
      "member": "lead-1"
    },
    "at": "2026-05-04T08:40:00+00:00"
  },
  "repos": [
    "site"
  ],
  "holds": [
    {
      "pr": {
        "owner": "acme",
        "repo": "site",
        "number": 31
      },
      "by": "dev-1",
      "since": "2026-05-04T09:12:00+00:00",
      "reason": "The menu shows last year's prices."
    },
    {
      "pr": {
        "owner": "acme",
        "repo": "site",
        "number": 34
      },
      "by": "rev-1",
      "since": "2026-05-04T09:41:00+00:00",
      "reason": "It waits for https://github.com/acme/site/pull/33."
    }
  ],
  "hidden": 0,
  "merged": [
    {
      "pr": {
        "owner": "acme",
        "repo": "site",
        "number": 29
      },
      "at": "2026-05-04T09:30:20+00:00",
      "end": {
        "not_merged": "GitHub asks for one more approval"
      },
      "commit": null,
      "approved": [
        "rev-1",
        "lead-1"
      ]
    },
    {
      "pr": {
        "owner": "acme",
        "repo": "site",
        "number": 28
      },
      "at": "2026-05-04T08:50:20+00:00",
      "end": {
        "merged": "acme-merger"
      },
      "commit": "5555555555555555555555555555555555555555",
      "approved": [
        "rev-1",
        "lead-1"
      ]
    }
  ],
  "merged_days": 7,
  "merged_more": 0,
  "merged_hidden": 0
},
'page.notes': {
  "notes": [
    {
      "id": "N-0001",
      "text": "Unlock the label printer with its own key: https://github.com/acme/site/pull/12 has the steps.",
      "by": "dev-1",
      "since": "2026-05-01T15:00:00+00:00",
      "repositories": [
        "acme/site"
      ],
      "roles": [
        "developer"
      ],
      "event": {
        "on": "answer",
        "words": [
          [
            "label printer is locked",
            "label printer was locked"
          ]
        ],
        "lacks": [],
        "command": [
          [
            "till open"
          ]
        ]
      },
      "question": {
        "topic": "Label printer",
        "question": "What opens the label printer?"
      },
      "program": "Unlocks the printer first.",
      "learned_in": "acme/site",
      "source": "https://github.com/acme/site/blob/HEAD@%7B2026-05-01T09:00:00Z%7D/docs/printer.md",
      "shown": {
        "times": 3,
        "members": 2,
        "last": "2026-05-04T10:00:00+00:00"
      }
    },
    {
      "id": "N-0002",
      "text": "A `new price` holds from the next morning on.",
      "by": "dev-1",
      "since": "2026-05-02T15:00:00+00:00",
      "repositories": [],
      "roles": [],
      "event": {
        "on": "message",
        "words": [
          [
            "new price"
          ]
        ],
        "lacks": [],
        "command": []
      },
      "question": null,
      "program": null,
      "learned_in": null,
      "source": null,
      "shown": {
        "times": 0,
        "members": 0,
        "last": null
      }
    },
    {
      "id": "N-0003",
      "text": "Seeds keep for two years in a dry room.",
      "by": "dev-1",
      "since": "2026-05-01T15:00:00+00:00",
      "repositories": [],
      "roles": [],
      "event": null,
      "question": {
        "topic": "Seeds",
        "question": "How are seeds kept and sold?"
      },
      "program": null,
      "learned_in": null,
      "source": "D-001",
      "shown": {
        "times": 0,
        "members": 0,
        "last": null
      }
    },
    {
      "id": "N-0004",
      "text": "The app rounds a weight up to ten grams.",
      "by": "dev-1",
      "since": "2026-05-03T15:00:00+00:00",
      "repositories": [
        "acme/app"
      ],
      "roles": [],
      "event": null,
      "question": {
        "topic": "Seeds",
        "question": "How are seeds kept and sold?"
      },
      "program": null,
      "learned_in": null,
      "source": "D-001",
      "shown": {
        "times": 0,
        "members": 0,
        "last": null
      }
    }
  ],
  "waiting": 1,
  "unread": 0
},
'page.roles': {
  "roles": [
    {
      "id": "developer",
      "title": "Developer",
      "description": "Builds what the plan names, with a test for each change.",
      "model": "opus",
      "effort": "medium",
      "tools": [
        "Read",
        "Edit",
        "Bash"
      ],
      "skills": [
        "plain-words"
      ],
      "opens": [
        {
          "when": "before a change of the shop",
          "what": "docs/shop.md"
        }
      ],
      "prompt": [
        {
          "depth": 0,
          "title": null,
          "text": "You build the shop."
        },
        {
          "depth": 1,
          "title": "How you work",
          "text": "Write the test first.\n\n- One change at a time.\n- <b>No markup</b> of yours is drawn."
        },
        {
          "depth": 2,
          "title": null,
          "text": null
        },
        {
          "depth": 2,
          "title": "When you are done",
          "text": "Say what you did not check. Load `plain-words` for it."
        }
      ],
      "members": [
        {
          "name": "dev-1",
          "current": true
        },
        {
          "name": "dev-2",
          "current": false
        },
        {
          "name": "dev-3",
          "current": null
        }
      ],
      "reviews": [],
      "changed": {
        "at": "2026-05-03T15:00:00+00:00",
        "subject": "Ask for the test first",
        "pr": {
          "owner": "acme",
          "repo": "site",
          "number": 8
        }
      }
    },
    {
      "id": "reviewer",
      "title": "Reviewer",
      "description": null,
      "model": "opus",
      "effort": "high",
      "tools": [
        "Read"
      ],
      "skills": [],
      "opens": [],
      "prompt": [
        {
          "depth": 1,
          "title": "What you look for",
          "text": "What breaks an order."
        }
      ],
      "members": [
        {
          "name": "rev-1",
          "current": true
        }
      ],
      "reviews": [
        {
          "asked": "always",
          "any_of": [
            "reviewer"
          ],
          "paths": []
        },
        {
          "asked": "security",
          "any_of": [
            "reviewer",
            "auditor"
          ],
          "paths": [
            {
              "repo": "acme/site",
              "globs": [
                "pay/**",
                "login/**"
              ]
            }
          ]
        }
      ],
      "changed": {
        "at": "2026-05-01T06:00:00+00:00",
        "subject": "Write the roles",
        "pr": {
          "owner": "acme",
          "repo": "site",
          "number": 3
        }
      }
    }
  ],
  "unread": 0
},
'page.rows': {
  "rows": [
    {
      "id": "Part1",
      "label": "Part1",
      "text": "Part1",
      "owners": [
        "dev-1"
      ],
      "taken": null,
      "state": "done",
      "points": 2,
      "features": [],
      "orbit": null,
      "after": [],
      "elsewhere": [],
      "words": []
    },
    {
      "id": "Part2",
      "label": "Part2",
      "text": "Part2",
      "owners": [
        "dev-1"
      ],
      "taken": null,
      "state": "done",
      "points": 2,
      "features": [],
      "orbit": null,
      "after": [],
      "elsewhere": [],
      "words": []
    },
    {
      "id": "Part3",
      "label": "Part3",
      "text": "Part3",
      "owners": [
        "dev-1"
      ],
      "taken": null,
      "state": "done",
      "points": 2,
      "features": [],
      "orbit": null,
      "after": [],
      "elsewhere": [],
      "words": []
    },
    {
      "id": "Part4",
      "label": "Part4",
      "text": "Part4",
      "owners": [
        "dev-1"
      ],
      "taken": null,
      "state": "done",
      "points": 2,
      "features": [],
      "orbit": null,
      "after": [],
      "elsewhere": [],
      "words": []
    },
    {
      "id": "Part5",
      "label": "Part5",
      "text": "Part5",
      "owners": [
        "dev-1"
      ],
      "taken": null,
      "state": "done",
      "points": 2,
      "features": [],
      "orbit": null,
      "after": [],
      "elsewhere": [],
      "words": []
    },
    {
      "id": "Part6",
      "label": "Part6",
      "text": "Part6",
      "owners": [
        "dev-1"
      ],
      "taken": null,
      "state": "done",
      "points": 2,
      "features": [],
      "orbit": null,
      "after": [],
      "elsewhere": [],
      "words": []
    },
    {
      "id": "Part7",
      "label": "Part7",
      "text": "Part7",
      "owners": [
        "dev-1"
      ],
      "taken": null,
      "state": "done",
      "points": 2,
      "features": [],
      "orbit": null,
      "after": [],
      "elsewhere": [],
      "words": []
    },
    {
      "id": "Part8",
      "label": "Part8",
      "text": "Part8",
      "owners": [
        "dev-1"
      ],
      "taken": null,
      "state": "done",
      "points": 2,
      "features": [],
      "orbit": null,
      "after": [],
      "elsewhere": [],
      "words": []
    },
    {
      "id": "Part9",
      "label": "Part9",
      "text": "Part9",
      "owners": [
        "dev-1"
      ],
      "taken": null,
      "state": "done",
      "points": 2,
      "features": [],
      "orbit": null,
      "after": [],
      "elsewhere": [],
      "words": []
    },
    {
      "id": "Part10",
      "label": "Part10",
      "text": "Part10",
      "owners": [
        "dev-1"
      ],
      "taken": null,
      "state": "done",
      "points": 2,
      "features": [],
      "orbit": null,
      "after": [],
      "elsewhere": [],
      "words": []
    },
    {
      "id": "Part11",
      "label": "Part11",
      "text": "Part11",
      "owners": [
        "dev-1"
      ],
      "taken": null,
      "state": "done",
      "points": 2,
      "features": [],
      "orbit": null,
      "after": [],
      "elsewhere": [],
      "words": []
    },
    {
      "id": "Part12",
      "label": "Part12",
      "text": "Part12",
      "owners": [
        "dev-1"
      ],
      "taken": null,
      "state": "done",
      "points": 2,
      "features": [],
      "orbit": null,
      "after": [],
      "elsewhere": [],
      "words": []
    },
    {
      "id": "Part13",
      "label": "Part13",
      "text": "Part13",
      "owners": [
        "dev-1"
      ],
      "taken": null,
      "state": "done",
      "points": 2,
      "features": [],
      "orbit": null,
      "after": [],
      "elsewhere": [],
      "words": []
    },
    {
      "id": "Part14",
      "label": "Part14",
      "text": "Part14",
      "owners": [
        "dev-1"
      ],
      "taken": null,
      "state": "done",
      "points": 2,
      "features": [],
      "orbit": null,
      "after": [],
      "elsewhere": [],
      "words": []
    },
    {
      "id": "Part15",
      "label": "Part15",
      "text": "Part15",
      "owners": [
        "dev-1"
      ],
      "taken": null,
      "state": "done",
      "points": 2,
      "features": [],
      "orbit": null,
      "after": [],
      "elsewhere": [],
      "words": []
    },
    {
      "id": "Part16",
      "label": "Part16",
      "text": "Part16",
      "owners": [
        "dev-1"
      ],
      "taken": null,
      "state": "done",
      "points": 2,
      "features": [],
      "orbit": null,
      "after": [],
      "elsewhere": [],
      "words": []
    },
    {
      "id": "Part17",
      "label": "Part17",
      "text": "Part17",
      "owners": [
        "dev-1"
      ],
      "taken": null,
      "state": "done",
      "points": 2,
      "features": [],
      "orbit": null,
      "after": [],
      "elsewhere": [],
      "words": []
    },
    {
      "id": "Part18",
      "label": "Part18",
      "text": "Part18",
      "owners": [
        "dev-1"
      ],
      "taken": null,
      "state": "done",
      "points": 2,
      "features": [],
      "orbit": null,
      "after": [],
      "elsewhere": [],
      "words": []
    },
    {
      "id": "Calendar",
      "label": "Days without delivery",
      "text": "Calendar: days without delivery",
      "owners": [
        "dev-1"
      ],
      "taken": "2026-05-04T09:35:00+00:00",
      "state": "held",
      "points": null,
      "features": [],
      "orbit": null,
      "after": [],
      "elsewhere": [],
      "words": []
    },
    {
      "id": "Basket",
      "label": "Seeds by weight",
      "text": "Basket: seeds by weight",
      "owners": [
        "dev-2",
        "rev-1"
      ],
      "taken": null,
      "state": "waiting",
      "points": null,
      "features": [],
      "orbit": null,
      "after": [],
      "elsewhere": [],
      "words": []
    },
    {
      "id": "Receipt",
      "label": "Receipt",
      "text": "Receipt",
      "owners": [],
      "taken": null,
      "state": "waiting",
      "points": null,
      "features": [],
      "orbit": null,
      "after": [],
      "elsewhere": [],
      "words": []
    },
    {
      "id": "Search",
      "label": "Search",
      "text": "Search",
      "owners": [],
      "taken": null,
      "state": "waiting",
      "points": null,
      "features": [],
      "orbit": null,
      "after": [],
      "elsewhere": [],
      "words": []
    },
    {
      "id": "Labels",
      "label": "Labels",
      "text": "Labels",
      "owners": [],
      "taken": null,
      "state": "waiting",
      "points": null,
      "features": [],
      "orbit": null,
      "after": [],
      "elsewhere": [],
      "words": []
    },
    {
      "id": "Opening",
      "label": "Opening",
      "text": "Opening",
      "owners": [],
      "taken": null,
      "state": "waiting",
      "points": null,
      "features": [],
      "orbit": null,
      "after": [],
      "elsewhere": [],
      "words": []
    },
    {
      "id": "Stock",
      "label": "Stock",
      "text": "Stock",
      "owners": [],
      "taken": null,
      "state": "waiting",
      "points": null,
      "features": [],
      "orbit": null,
      "after": [],
      "elsewhere": [],
      "words": []
    }
  ],
  "spec": null
},
'page.runs': {
  "since": "2026-05-04T07:20:00+00:00",
  "requests": [
    {
      "pr": {
        "owner": "acme",
        "repo": "app",
        "number": 7
      },
      "title": "Show three buses at each stop",
      "owner": "dev-1",
      "task": "T-0002",
      "through": false,
      "checks": [
        {
          "name": "Lints",
          "stands": "passed",
          "since": "2026-05-04T10:14:00+00:00",
          "ended": "2026-05-04T10:15:00+00:00"
        },
        {
          "name": "Tests on Linux",
          "stands": "runs",
          "since": "2026-05-04T10:14:00+00:00",
          "ended": null
        },
        {
          "name": "The shop's pages",
          "stands": "waits",
          "since": "2026-05-04T10:14:00+00:00",
          "ended": null
        }
      ],
      "read": "2026-05-04T10:18:00+00:00"
    },
    {
      "pr": {
        "owner": "acme",
        "repo": "site",
        "number": 34
      },
      "title": "Seeds by weight",
      "owner": null,
      "task": null,
      "through": true,
      "checks": [
        {
          "name": "Lints",
          "stands": "passed",
          "since": "2026-05-04T10:01:00+00:00",
          "ended": "2026-05-04T10:02:00+00:00"
        },
        {
          "name": "Tests on Linux",
          "stands": "passed",
          "since": "2026-05-04T10:01:00+00:00",
          "ended": "2026-05-04T10:06:00+00:00"
        },
        {
          "name": "Tests on a Mac",
          "stands": "waits",
          "since": "2026-05-04T10:01:00+00:00",
          "ended": null
        }
      ],
      "read": "2026-05-04T10:16:00+00:00"
    },
    {
      "pr": {
        "owner": "acme",
        "repo": "site",
        "number": 36
      },
      "title": "A calendar without the days nobody delivers",
      "owner": null,
      "task": null,
      "through": false,
      "checks": [
        {
          "name": "Lints",
          "stands": "passed",
          "since": "2026-05-04T09:45:00+00:00",
          "ended": "2026-05-04T09:46:00+00:00"
        },
        {
          "name": "Tests on Linux",
          "stands": "failed",
          "since": "2026-05-04T09:45:00+00:00",
          "ended": "2026-05-04T09:51:00+00:00"
        },
        {
          "name": "The shop's pages",
          "stands": "passed",
          "since": "2026-05-04T09:45:00+00:00",
          "ended": "2026-05-04T09:48:00+00:00"
        }
      ],
      "read": "2026-05-04T09:52:00+00:00"
    }
  ],
  "here": [
    {
      "id": 40,
      "owner": "dev-1",
      "what": {
        "task": "T-0001",
        "repo": "site",
        "holds": false,
        "command": "npm test",
        "front": null
      },
      "added": "2026-05-04T08:50:00+00:00",
      "started": "2026-05-04T08:51:00+00:00",
      "ended": {
        "at": "2026-05-04T08:58:00+00:00",
        "how": "passed"
      }
    },
    {
      "id": 41,
      "owner": "rev-1",
      "what": {
        "task": "T-0002",
        "repo": "site",
        "holds": false,
        "command": "npm test",
        "front": null
      },
      "added": "2026-05-04T08:55:00+00:00",
      "started": null,
      "ended": {
        "at": "2026-05-04T08:58:00+00:00",
        "how": "answered"
      }
    },
    {
      "id": 42,
      "owner": "dev-1",
      "what": {
        "task": "T-0001",
        "repo": "site",
        "holds": false,
        "command": "npm run lint",
        "front": null
      },
      "added": "2026-05-04T09:10:00+00:00",
      "started": "2026-05-04T09:10:00+00:00",
      "ended": {
        "at": "2026-05-04T09:12:00+00:00",
        "how": "passed"
      }
    },
    {
      "id": 43,
      "owner": "rev-1",
      "what": {
        "task": "T-0002",
        "repo": "site",
        "holds": false,
        "command": "npm run pages",
        "front": null
      },
      "added": "2026-05-04T09:15:00+00:00",
      "started": null,
      "ended": {
        "at": "2026-05-04T09:20:00+00:00",
        "how": "not_run"
      }
    },
    {
      "id": 44,
      "owner": "dev-1",
      "what": {
        "task": "T-0001",
        "repo": "site",
        "holds": false,
        "command": "npm test basket",
        "front": null
      },
      "added": "2026-05-04T09:30:00+00:00",
      "started": "2026-05-04T09:31:00+00:00",
      "ended": {
        "at": "2026-05-04T09:36:00+00:00",
        "how": "failed"
      }
    },
    {
      "id": 45,
      "owner": "rev-1",
      "what": {
        "task": "T-0002",
        "repo": "site",
        "holds": false,
        "command": "npm test menu",
        "front": null
      },
      "added": "2026-05-04T09:40:00+00:00",
      "started": "2026-05-04T09:41:00+00:00",
      "ended": {
        "at": "2026-05-04T09:44:00+00:00",
        "how": "passed"
      }
    },
    {
      "id": 46,
      "owner": "dev-1",
      "what": {
        "task": "T-0001",
        "repo": "site",
        "holds": false,
        "command": "npm test",
        "front": null
      },
      "added": "2026-05-04T10:02:00+00:00",
      "started": "2026-05-04T10:05:00+00:00",
      "ended": null
    },
    {
      "id": 47,
      "owner": "rev-1",
      "what": {
        "task": "T-0002",
        "repo": "site",
        "holds": false,
        "command": "npm run pages",
        "front": null
      },
      "added": "2026-05-04T10:08:00+00:00",
      "started": null,
      "ended": null
    },
    {
      "id": 48,
      "owner": "dev-1",
      "what": {
        "task": "T-0001",
        "repo": "site",
        "holds": false,
        "command": "npm test basket",
        "front": "The shop is down without it."
      },
      "added": "2026-05-04T10:12:00+00:00",
      "started": null,
      "ended": null
    }
  ]
},
'page.steps': {
  "steps": [
    {
      "step": "intake",
      "started": "2026-05-01T07:00:00+00:00",
      "ended": "2026-05-01T07:00:00+00:00",
      "logged_waits": []
    },
    {
      "step": "discovery",
      "started": "2026-05-01T07:00:00+00:00",
      "ended": "2026-05-03T08:00:00+00:00",
      "logged_waits": [
        {
          "started": "2026-05-02T09:00:00+00:00",
          "ended": "2026-05-02T11:00:00+00:00"
        }
      ]
    },
    {
      "step": "planning",
      "started": "2026-05-03T08:00:00+00:00",
      "ended": null,
      "logged_waits": []
    }
  ],
  "ahead": [
    "execution",
    "knowledge",
    "learning"
  ]
},
'page.stream.by_topic': {
  "held": {
    "started": "2026-05-04T08:00:00+00:00",
    "change": 7,
    "topics": [
      "table",
      "staff",
      "runs",
      "merges",
      "mail",
      "waits",
      "disk"
    ]
  },
  "topics": {
    "table": {
      "whole": true,
      "set": [
        {
          "table": {
            "epics": [
              "T-0001",
              "T-0002"
            ],
            "hidden": 0,
            "bases": {
              "board": 1,
              "global": 1
            },
            "unread_in": [],
            "partly_in": [
              "T-0006"
            ]
          }
        },
        {
          "order": [
            "T-0001/Basket",
            "T-0001/Calendar",
            "T-0001/Receipt",
            "T-0001/Search",
            "T-0002/Stops",
            "T-0002/Routes",
            "T-0002/Delays",
            "T-0002/Fares"
          ]
        },
        {
          "epic": {
            "id": "T-0001",
            "title": "Garden shop",
            "new": false,
            "base": 0,
            "step": "execution",
            "paused": null,
            "cancelled": [
              {
                "key": "T-0001/Voucher",
                "id": "Voucher",
                "label": "A voucher as a present",
                "points": 3,
                "plain": {
                  "what": "Customers buy a voucher and give it to somebody.",
                  "why": "Many asked for one before a birthday.",
                  "gives": null
                },
                "at": "2026-05-04T09:30:00+00:00",
                "word": "W-0009"
              }
            ],
            "more": {
              "goal": "Customers can order seeds for a day they choose.",
              "orbit": "now",
              "placed": "2026-05-01T08:00:00+00:00",
              "merges_without_owner": true,
              "filled": {
                "done": 18,
                "all": 25
              },
              "spec": null,
              "blockers": []
            },
            "rows": [
              "T-0001/Calendar",
              "T-0001/Basket",
              "T-0001/Receipt",
              "T-0001/Search"
            ]
          }
        },
        {
          "epic": {
            "id": "T-0002",
            "title": "Bus times",
            "new": false,
            "base": 1,
            "step": "execution",
            "paused": null,
            "cancelled": [],
            "more": {
              "goal": "Each stop shows the next three buses.",
              "orbit": "now",
              "placed": "2026-05-02T08:00:00+00:00",
              "merges_without_owner": true,
              "filled": {
                "done": 9,
                "all": 20
              },
              "spec": null,
              "blockers": [
                {
                  "id": "B1",
                  "by": "dev-2",
                  "what": "Which town comes second?",
                  "to": "owner",
                  "since": "2026-05-04T10:30:00+00:00"
                }
              ]
            },
            "rows": [
              "T-0002/Stops",
              "T-0002/Routes",
              "T-0002/Delays",
              "T-0002/Fares"
            ]
          }
        },
        {
          "row": {
            "key": "T-0001/Basket",
            "id": "Basket",
            "label": "Seeds by weight",
            "new": false,
            "set": true,
            "points": 3,
            "owners": [
              "dev-2",
              "rev-1"
            ],
            "free_for": null,
            "after": [],
            "stage": "working",
            "last_known": false,
            "next": "is being written",
            "waits": null,
            "steps": null,
            "moved": "2026-05-04T09:10:00+00:00",
            "requests": [],
            "plain": {
              "what": "A customer types how many grams of a seed they want.",
              "why": "Until now they could only buy whole bags.",
              "gives": "Small gardens buy too."
            },
            "comments": 0,
            "unseen": 0,
            "more": {
              "says": null,
              "taken": null,
              "written": null,
              "on_hold": null,
              "state": "open"
            }
          }
        },
        {
          "row": {
            "key": "T-0001/Calendar",
            "id": "Calendar",
            "label": "Days without delivery",
            "new": false,
            "set": false,
            "points": 5,
            "owners": [
              "dev-1"
            ],
            "free_for": null,
            "after": [],
            "stage": "in_review",
            "last_known": false,
            "next": "waits for the approval of an architect",
            "waits": null,
            "steps": {
              "done": 3,
              "all": 5
            },
            "moved": "2026-05-04T09:40:00+00:00",
            "requests": [
              {
                "owner": "acme",
                "repo": "site",
                "number": 12,
                "state": "open"
              }
            ],
            "plain": {
              "what": "Customers see which days have no delivery and cannot choose them.",
              "why": "Three orders came for a holiday, and nobody could bring them.",
              "gives": "No more calls about a delivery that never comes."
            },
            "comments": 2,
            "unseen": 1,
            "more": {
              "says": null,
              "taken": "2026-05-04T09:35:00+00:00",
              "written": null,
              "on_hold": null,
              "state": "taken"
            }
          }
        },
        {
          "row": {
            "key": "T-0001/Receipt",
            "id": "Receipt",
            "label": "Receipt",
            "new": false,
            "set": false,
            "points": 2,
            "owners": [
              "dev-1"
            ],
            "free_for": null,
            "after": [],
            "stage": "working",
            "last_known": false,
            "next": "is a draft that its member finishes",
            "waits": null,
            "steps": null,
            "moved": "2026-05-04T08:55:00+00:00",
            "requests": [
              {
                "owner": "acme",
                "repo": "site",
                "number": 14,
                "state": "draft"
              }
            ],
            "plain": null,
            "comments": 0,
            "unseen": 0,
            "more": {
              "says": null,
              "taken": null,
              "written": null,
              "on_hold": null,
              "state": "open"
            }
          }
        },
        {
          "row": {
            "key": "T-0001/Search",
            "id": "Search",
            "label": "Search",
            "new": false,
            "set": false,
            "points": null,
            "owners": [],
            "free_for": "developer",
            "after": [],
            "stage": "not_started",
            "last_known": false,
            "next": "any free developer may begin it",
            "waits": null,
            "steps": null,
            "moved": null,
            "requests": [],
            "plain": null,
            "comments": 0,
            "unseen": 0,
            "more": {
              "says": null,
              "taken": null,
              "written": null,
              "on_hold": null,
              "state": "open"
            }
          }
        },
        {
          "row": {
            "key": "T-0002/Delays",
            "id": "Delays",
            "label": "Delays",
            "new": false,
            "set": false,
            "points": 3,
            "owners": [],
            "free_for": "developer",
            "after": [
              "Routes"
            ],
            "stage": "waiting",
            "last_known": false,
            "next": "waits for",
            "waits": [
              {
                "kind": "piece",
                "key": "T-0002/Routes",
                "name": "Routes",
                "never": false
              }
            ],
            "steps": null,
            "moved": null,
            "requests": [],
            "plain": null,
            "comments": 0,
            "unseen": 0,
            "more": {
              "says": null,
              "taken": null,
              "written": null,
              "on_hold": null,
              "state": "open"
            }
          }
        },
        {
          "row": {
            "key": "T-0002/Fares",
            "id": "Fares",
            "label": "Fares",
            "new": true,
            "set": false,
            "points": 1,
            "owners": [
              "dev-2"
            ],
            "free_for": null,
            "after": [],
            "stage": null,
            "last_known": false,
            "next": null,
            "waits": null,
            "steps": null,
            "moved": null,
            "requests": [],
            "plain": null,
            "comments": 0,
            "unseen": 0,
            "more": null
          }
        },
        {
          "row": {
            "key": "T-0002/Routes",
            "id": "Routes",
            "label": "Routes",
            "new": false,
            "set": false,
            "points": 5,
            "owners": [
              "dev-2"
            ],
            "free_for": null,
            "after": [],
            "stage": "stopped",
            "last_known": false,
            "next": "Stopped by you. Before that it was being written",
            "waits": null,
            "steps": null,
            "moved": null,
            "requests": [],
            "plain": null,
            "comments": 0,
            "unseen": 0,
            "more": {
              "says": null,
              "taken": null,
              "written": null,
              "on_hold": null,
              "state": "open"
            }
          }
        },
        {
          "row": {
            "key": "T-0002/Stops",
            "id": "Stops",
            "label": "The next three buses",
            "new": false,
            "set": false,
            "points": 8,
            "owners": [
              "rev-1"
            ],
            "free_for": null,
            "after": [],
            "stage": "ready_to_merge",
            "last_known": false,
            "next": "is approved, is merged next",
            "waits": null,
            "steps": null,
            "moved": "2026-05-03T16:00:00+00:00",
            "requests": [
              {
                "owner": "acme",
                "repo": "app",
                "number": 3,
                "state": "open"
              }
            ],
            "plain": {
              "what": "Each stop shows when the next three buses come.",
              "why": "People waited without knowing how long.",
              "gives": null
            },
            "comments": 0,
            "unseen": 0,
            "more": {
              "says": null,
              "taken": null,
              "written": null,
              "on_hold": null,
              "state": "open"
            }
          }
        },
        {
          "last": {
            "task": "T-0001",
            "last": "2026-05-04T09:40:00+00:00"
          }
        },
        {
          "last": {
            "task": "T-0002",
            "last": "2026-05-04T10:30:00+00:00"
          }
        },
        {
          "decided": {
            "task": "T-0001",
            "decisions": [
              {
                "id": "P-0002",
                "day": "2026-05-04",
                "text": "Seeds are sold by weight."
              },
              {
                "id": "P-0001",
                "day": "2026-05-02",
                "text": "The shop opens in one country first."
              }
            ]
          }
        },
        {
          "decided": {
            "task": "T-0002",
            "decisions": []
          }
        },
        {
          "requests": {
            "task": "T-0001",
            "prs": [
              {
                "owner": "acme",
                "repo": "site",
                "number": 12,
                "registered_by": "dev-1",
                "move": "merge",
                "since": null,
                "rows": []
              }
            ]
          }
        },
        {
          "requests": {
            "task": "T-0002",
            "prs": [
              {
                "owner": "acme",
                "repo": "app",
                "number": 7,
                "registered_by": "dev-1",
                "move": "reviewers",
                "since": null,
                "rows": []
              }
            ]
          }
        }
      ],
      "gone": []
    },
    "staff": {
      "whole": true,
      "set": [
        {
          "staff": [
            "dev-1",
            "dev-2",
            "dev-3",
            "rev-1"
          ]
        },
        {
          "member": {
            "name": "dev-1",
            "role": "developer",
            "state": "working",
            "since": "2026-05-04T10:00:00+00:00",
            "stands": null
          }
        },
        {
          "member": {
            "name": "dev-2",
            "role": "developer",
            "state": "idle",
            "since": "2026-05-02T09:00:00+00:00",
            "stands": null
          }
        },
        {
          "member": {
            "name": "dev-3",
            "role": null,
            "state": "off",
            "since": null,
            "stands": {
              "is": "unable",
              "why": "off"
            }
          }
        },
        {
          "member": {
            "name": "rev-1",
            "role": "reviewer",
            "state": "headless",
            "since": null,
            "stands": {
              "is": "waits",
              "for": "run",
              "task": "T-0002",
              "row": null,
              "whom": [],
              "since": "2026-05-04T10:08:00+00:00"
            }
          }
        }
      ],
      "gone": []
    },
    "runs": {
      "whole": true,
      "set": [
        {
          "runs": {
            "hours": 3,
            "queue": true
          }
        },
        {
          "tests_read": [
            {
              "pr": {
                "owner": "acme",
                "repo": "app",
                "number": 7
              },
              "read": "2026-05-04T10:18:00+00:00"
            },
            {
              "pr": {
                "owner": "acme",
                "repo": "site",
                "number": 34
              },
              "read": "2026-05-04T10:16:00+00:00"
            },
            {
              "pr": {
                "owner": "acme",
                "repo": "site",
                "number": 36
              },
              "read": "2026-05-04T09:52:00+00:00"
            }
          ]
        },
        {
          "tested": {
            "pr": {
              "owner": "acme",
              "repo": "app",
              "number": 7
            },
            "title": "Show three buses at each stop",
            "owner": "dev-1",
            "task": "T-0002",
            "through": false,
            "checks": [
              {
                "name": "Lints",
                "stands": "passed",
                "since": "2026-05-04T10:14:00+00:00",
                "ended": "2026-05-04T10:15:00+00:00"
              },
              {
                "name": "Tests on Linux",
                "stands": "runs",
                "since": "2026-05-04T10:14:00+00:00",
                "ended": null
              },
              {
                "name": "The shop's pages",
                "stands": "waits",
                "since": "2026-05-04T10:14:00+00:00",
                "ended": null
              }
            ]
          }
        },
        {
          "tested": {
            "pr": {
              "owner": "acme",
              "repo": "site",
              "number": 34
            },
            "title": "Seeds by weight",
            "owner": null,
            "task": null,
            "through": true,
            "checks": [
              {
                "name": "Lints",
                "stands": "passed",
                "since": "2026-05-04T10:01:00+00:00",
                "ended": "2026-05-04T10:02:00+00:00"
              },
              {
                "name": "Tests on Linux",
                "stands": "passed",
                "since": "2026-05-04T10:01:00+00:00",
                "ended": "2026-05-04T10:06:00+00:00"
              },
              {
                "name": "Tests on a Mac",
                "stands": "waits",
                "since": "2026-05-04T10:01:00+00:00",
                "ended": null
              }
            ]
          }
        },
        {
          "tested": {
            "pr": {
              "owner": "acme",
              "repo": "site",
              "number": 36
            },
            "title": "A calendar without the days nobody delivers",
            "owner": null,
            "task": null,
            "through": false,
            "checks": [
              {
                "name": "Lints",
                "stands": "passed",
                "since": "2026-05-04T09:45:00+00:00",
                "ended": "2026-05-04T09:46:00+00:00"
              },
              {
                "name": "Tests on Linux",
                "stands": "failed",
                "since": "2026-05-04T09:45:00+00:00",
                "ended": "2026-05-04T09:51:00+00:00"
              },
              {
                "name": "The shop's pages",
                "stands": "passed",
                "since": "2026-05-04T09:45:00+00:00",
                "ended": "2026-05-04T09:48:00+00:00"
              }
            ]
          }
        },
        {
          "run": {
            "id": 40,
            "owner": "dev-1",
            "what": {
              "task": "T-0001",
              "repo": "site",
              "holds": false,
              "command": "npm test",
              "front": null
            },
            "added": "2026-05-04T08:50:00+00:00",
            "started": "2026-05-04T08:51:00+00:00",
            "ended": {
              "at": "2026-05-04T08:58:00+00:00",
              "how": "passed"
            }
          }
        },
        {
          "run": {
            "id": 41,
            "owner": "rev-1",
            "what": {
              "task": "T-0002",
              "repo": "site",
              "holds": false,
              "command": "npm test",
              "front": null
            },
            "added": "2026-05-04T08:55:00+00:00",
            "started": null,
            "ended": {
              "at": "2026-05-04T08:58:00+00:00",
              "how": "answered"
            }
          }
        },
        {
          "run": {
            "id": 42,
            "owner": "dev-1",
            "what": {
              "task": "T-0001",
              "repo": "site",
              "holds": false,
              "command": "npm run lint",
              "front": null
            },
            "added": "2026-05-04T09:10:00+00:00",
            "started": "2026-05-04T09:10:00+00:00",
            "ended": {
              "at": "2026-05-04T09:12:00+00:00",
              "how": "passed"
            }
          }
        },
        {
          "run": {
            "id": 43,
            "owner": "rev-1",
            "what": {
              "task": "T-0002",
              "repo": "site",
              "holds": false,
              "command": "npm run pages",
              "front": null
            },
            "added": "2026-05-04T09:15:00+00:00",
            "started": null,
            "ended": {
              "at": "2026-05-04T09:20:00+00:00",
              "how": "not_run"
            }
          }
        },
        {
          "run": {
            "id": 44,
            "owner": "dev-1",
            "what": {
              "task": "T-0001",
              "repo": "site",
              "holds": false,
              "command": "npm test basket",
              "front": null
            },
            "added": "2026-05-04T09:30:00+00:00",
            "started": "2026-05-04T09:31:00+00:00",
            "ended": {
              "at": "2026-05-04T09:36:00+00:00",
              "how": "failed"
            }
          }
        },
        {
          "run": {
            "id": 45,
            "owner": "rev-1",
            "what": {
              "task": "T-0002",
              "repo": "site",
              "holds": false,
              "command": "npm test menu",
              "front": null
            },
            "added": "2026-05-04T09:40:00+00:00",
            "started": "2026-05-04T09:41:00+00:00",
            "ended": {
              "at": "2026-05-04T09:44:00+00:00",
              "how": "passed"
            }
          }
        },
        {
          "run": {
            "id": 46,
            "owner": "dev-1",
            "what": {
              "task": "T-0001",
              "repo": "site",
              "holds": false,
              "command": "npm test",
              "front": null
            },
            "added": "2026-05-04T10:02:00+00:00",
            "started": "2026-05-04T10:05:00+00:00",
            "ended": null
          }
        },
        {
          "run": {
            "id": 47,
            "owner": "rev-1",
            "what": {
              "task": "T-0002",
              "repo": "site",
              "holds": false,
              "command": "npm run pages",
              "front": null
            },
            "added": "2026-05-04T10:08:00+00:00",
            "started": null,
            "ended": null
          }
        },
        {
          "run": {
            "id": 48,
            "owner": "dev-1",
            "what": {
              "task": "T-0001",
              "repo": "site",
              "holds": false,
              "command": "npm test basket",
              "front": "The shop is down without it."
            },
            "added": "2026-05-04T10:12:00+00:00",
            "started": null,
            "ended": null
          }
        }
      ],
      "gone": []
    },
    "merges": {
      "whole": true,
      "set": [
        {
          "merges": {
            "switched": {
              "to": "on",
              "by": {
                "member": "lead-1"
              },
              "at": "2026-05-04T08:40:00+00:00"
            },
            "repos": [
              "site"
            ],
            "hidden": 0,
            "merged_days": 7,
            "merged_more": 0,
            "merged_hidden": 0
          }
        },
        {
          "hold": {
            "pr": {
              "owner": "acme",
              "repo": "site",
              "number": 31
            },
            "by": "dev-1",
            "since": "2026-05-04T09:12:00+00:00",
            "reason": "The menu shows last year's prices."
          }
        },
        {
          "hold": {
            "pr": {
              "owner": "acme",
              "repo": "site",
              "number": 34
            },
            "by": "rev-1",
            "since": "2026-05-04T09:41:00+00:00",
            "reason": "It waits for https://github.com/acme/site/pull/33."
          }
        },
        {
          "merged": {
            "pr": {
              "owner": "acme",
              "repo": "site",
              "number": 28
            },
            "at": "2026-05-04T08:50:20+00:00",
            "end": {
              "merged": "acme-merger"
            },
            "commit": "5555555555555555555555555555555555555555",
            "approved": [
              "rev-1",
              "lead-1"
            ]
          }
        },
        {
          "merged": {
            "pr": {
              "owner": "acme",
              "repo": "site",
              "number": 29
            },
            "at": "2026-05-04T09:30:20+00:00",
            "end": {
              "not_merged": "GitHub asks for one more approval"
            },
            "commit": null,
            "approved": [
              "rev-1",
              "lead-1"
            ]
          }
        }
      ],
      "gone": []
    },
    "mail": {
      "whole": true,
      "set": [
        {
          "mail": {
            "task": "T-0001",
            "unread": 4
          }
        }
      ],
      "gone": []
    },
    "waits": {
      "whole": true,
      "set": [
        {
          "waits": {
            "items": [
              1,
              2,
              3
            ],
            "blockers": [
              {
                "task": "T-0002",
                "id": "B1"
              }
            ],
            "lists": [],
            "hidden": 1,
            "later": [],
            "later_hidden": 0,
            "unread": 0
          }
        },
        {
          "item": {
            "n": 1,
            "by": "lead-1",
            "what": "Offer delivery on Sundays?",
            "recommend": "yes",
            "since": "2026-05-04T09:30:00+00:00",
            "details": {
              "task": "T-0001",
              "step": "The calendar is built; Sunday is its last open day.",
              "why": "One in five orders asks for a Sunday.",
              "act": [
                "Say yes or no to the manager"
              ],
              "because": "It costs one more driver and brings more than that.",
              "choices": [
                {
                  "say": "yes",
                  "then": "The calendar opens Sundays from June."
                },
                {
                  "say": "no",
                  "then": "Sunday stays grey in the calendar."
                }
              ],
              "takes": "one answer",
              "by": "before June",
              "undo": "Close Sundays again; orders already placed are still driven.",
              "holds": [
                {
                  "row": {
                    "task": "T-0001",
                    "row": "Calendar"
                  }
                },
                {
                  "member": "dev-1"
                }
              ]
            },
            "mark": "469bf0306979da4c3b22d6148c2a2313923323f313daea3b8c4000f7da106159",
            "stand": null
          }
        },
        {
          "item": {
            "n": 2,
            "by": "lead-1",
            "what": "Merge the calendar",
            "recommend": "yes",
            "link": "https://github.com/acme/site/pull/12",
            "since": "2026-05-04T10:00:00+00:00",
            "details": {
              "task": "T-0001",
              "step": "Written and reviewed.",
              "why": "Customers choose a day in it.",
              "act": [
                "Open https://github.com/acme/site/pull/12 and press \"Merge\""
              ],
              "because": "Every check has passed and rev-1 has approved it.",
              "choices": [
                {
                  "say": "yes",
                  "then": "The shop shows it within the hour."
                },
                {
                  "say": "no",
                  "then": "dev-1 changes what you name."
                }
              ],
              "takes": "two presses",
              "undo": "Merge the change that takes it out again."
            },
            "mark": "7d1feb32c3a6108d8dac5e501202c230aa6bc4b98d9a0049fb52d5f8a1282608",
            "stand": {
              "is": "ready",
              "shown": {
                "words": "Merge",
                "facts": [
                  {
                    "name": "Pull request",
                    "text": "https://github.com/acme/site/pull/12"
                  },
                  {
                    "name": "Commit",
                    "text": "0123456789abcdef0123456789abcdef01234567"
                  },
                  {
                    "name": "Goes into",
                    "text": "main"
                  },
                  {
                    "name": "Merged",
                    "text": "squash"
                  },
                  {
                    "name": "Your approval",
                    "text": "this press gives it, then merges"
                  },
                  {
                    "name": "Title",
                    "text": "A calendar of the days without delivery"
                  },
                  {
                    "name": "What it does",
                    "text": "The site's next release has this change."
                  }
                ],
                "notes": [],
                "passkey": false
              },
              "mark": "75f2fd322b68442f2805ee417d364ca65c29da2b71f0683cdc03ffff4d3e8ddf"
            }
          }
        },
        {
          "item": {
            "n": 3,
            "by": null,
            "what": "Order new paper",
            "recommend": "yes",
            "since": "2026-05-03T10:00:00+00:00",
            "mark": "5e5048250b927feac11c477a8eef858c1de348223e2d8ac38ad253610acfb7f6",
            "stand": null
          }
        },
        {
          "blocker": {
            "blocker": {
              "task": "T-0002",
              "id": "B1"
            },
            "by": "dev-1",
            "what": "Which town comes second?",
            "recommend": "the one by the sea",
            "since": "2026-05-04T10:30:00+00:00"
          }
        }
      ],
      "gone": []
    },
    "disk": {
      "whole": true,
      "set": [
        {
          "disk": {
            "looked_at": "2026-05-04T10:20:00+00:00",
            "looking": false,
            "failed": null,
            "free": 61203283968,
            "docker_off": false,
            "by_settings": false,
            "freeing": null,
            "run": null,
            "run_failed": null,
            "docker": null
          }
        },
        {
          "disk_kind": {
            "kind": "builds",
            "name": "Build folders",
            "ticked": true,
            "up_to": false,
            "bytes": 52000000000,
            "things": 2,
            "mark": "54e688a95e47d1c9f9db9b93ae8828c16a3e7831f514197293dd4cfa3657973e",
            "goes": [
              {
                "name": "work/site/target",
                "bytes": 40000000000
              },
              {
                "name": "work/timetable/target",
                "bytes": 12000000000
              }
            ],
            "stays": [
              {
                "name": "work/calendar/target",
                "why": "a build runs in it"
              }
            ]
          }
        },
        {
          "disk_kind": {
            "kind": "caches",
            "name": "Downloaded packages",
            "ticked": true,
            "up_to": false,
            "bytes": 4300000000,
            "things": 1,
            "mark": "91ec3b7fa67517977833040e99d28886f3f2ae0d900edc448814d22200ef3e03",
            "goes": [
              {
                "name": "downloads/npm",
                "bytes": 4300000000
              }
            ],
            "stays": []
          }
        },
        {
          "disk_kind": {
            "kind": "packages",
            "name": "Installed packages",
            "ticked": true,
            "up_to": true,
            "bytes": 12400000000,
            "things": 1,
            "mark": "d66c4b74658a3875899d803620d72de25e8844fc3debeadc2ff6fdc531fe5e84",
            "goes": [
              {
                "name": "work/site/node_modules",
                "bytes": 12400000000
              }
            ],
            "stays": []
          }
        },
        {
          "disk_kind": {
            "kind": "images",
            "name": "Docker images",
            "ticked": false,
            "up_to": true,
            "bytes": 0,
            "things": 0,
            "mark": "6155c6f758c1b7d1463bc824c821f4e0a5f3a17944efaa2c3a104d72298dd71d",
            "goes": [],
            "stays": []
          }
        }
      ],
      "gone": []
    }
  }
},
'page.stream': {
  "held": {
    "started": "2026-05-04T08:00:00+00:00",
    "change": 7,
    "topics": [
      "table",
      "staff",
      "runs",
      "merges",
      "mail",
      "waits",
      "disk"
    ]
  },
  "whole": true,
  "set": [
    {
      "table": {
        "epics": [
          "T-0001",
          "T-0002"
        ],
        "hidden": 0,
        "bases": {
          "board": 1,
          "global": 1
        },
        "unread_in": [],
        "partly_in": [
          "T-0006"
        ]
      }
    },
    {
      "order": [
        "T-0001/Basket",
        "T-0001/Calendar",
        "T-0001/Receipt",
        "T-0001/Search",
        "T-0002/Stops",
        "T-0002/Routes",
        "T-0002/Delays",
        "T-0002/Fares"
      ]
    },
    {
      "epic": {
        "id": "T-0001",
        "title": "Garden shop",
        "new": false,
        "base": 0,
        "step": "execution",
        "paused": null,
        "cancelled": [
          {
            "key": "T-0001/Voucher",
            "id": "Voucher",
            "label": "A voucher as a present",
            "points": 3,
            "plain": {
              "what": "Customers buy a voucher and give it to somebody.",
              "why": "Many asked for one before a birthday.",
              "gives": null
            },
            "at": "2026-05-04T09:30:00+00:00",
            "word": "W-0009"
          }
        ],
        "more": {
          "goal": "Customers can order seeds for a day they choose.",
          "orbit": "now",
          "placed": "2026-05-01T08:00:00+00:00",
          "merges_without_owner": true,
          "filled": {
            "done": 18,
            "all": 25
          },
          "spec": null,
          "blockers": [],
          "prs": [
            {
              "owner": "acme",
              "repo": "site",
              "number": 12,
              "registered_by": "dev-1",
              "move": "merge",
              "since": null,
              "rows": []
            }
          ],
          "decisions": [
            {
              "id": "P-0002",
              "day": "2026-05-04",
              "text": "Seeds are sold by weight."
            },
            {
              "id": "P-0001",
              "day": "2026-05-02",
              "text": "The shop opens in one country first."
            }
          ]
        },
        "rows": [
          "T-0001/Calendar",
          "T-0001/Basket",
          "T-0001/Receipt",
          "T-0001/Search"
        ]
      }
    },
    {
      "epic": {
        "id": "T-0002",
        "title": "Bus times",
        "new": false,
        "base": 1,
        "step": "execution",
        "paused": null,
        "cancelled": [],
        "more": {
          "goal": "Each stop shows the next three buses.",
          "orbit": "now",
          "placed": "2026-05-02T08:00:00+00:00",
          "merges_without_owner": true,
          "filled": {
            "done": 9,
            "all": 20
          },
          "spec": null,
          "blockers": [
            {
              "id": "B1",
              "by": "dev-2",
              "what": "Which town comes second?",
              "to": "owner",
              "since": "2026-05-04T10:30:00+00:00"
            }
          ],
          "prs": [
            {
              "owner": "acme",
              "repo": "app",
              "number": 7,
              "registered_by": "dev-1",
              "move": "reviewers",
              "since": null,
              "rows": []
            }
          ],
          "decisions": []
        },
        "rows": [
          "T-0002/Stops",
          "T-0002/Routes",
          "T-0002/Delays",
          "T-0002/Fares"
        ]
      }
    },
    {
      "row": {
        "key": "T-0001/Basket",
        "id": "Basket",
        "label": "Seeds by weight",
        "new": false,
        "set": true,
        "points": 3,
        "owners": [
          "dev-2",
          "rev-1"
        ],
        "free_for": null,
        "after": [],
        "stage": "working",
        "last_known": false,
        "next": "is being written",
        "waits": null,
        "steps": null,
        "moved": "2026-05-04T09:10:00+00:00",
        "requests": [],
        "plain": {
          "what": "A customer types how many grams of a seed they want.",
          "why": "Until now they could only buy whole bags.",
          "gives": "Small gardens buy too."
        },
        "comments": 0,
        "unseen": 0,
        "more": {
          "says": null,
          "taken": null,
          "written": null,
          "on_hold": null,
          "state": "open"
        }
      }
    },
    {
      "row": {
        "key": "T-0001/Calendar",
        "id": "Calendar",
        "label": "Days without delivery",
        "new": false,
        "set": false,
        "points": 5,
        "owners": [
          "dev-1"
        ],
        "free_for": null,
        "after": [],
        "stage": "in_review",
        "last_known": false,
        "next": "waits for the approval of an architect",
        "waits": null,
        "steps": {
          "done": 3,
          "all": 5
        },
        "moved": "2026-05-04T09:40:00+00:00",
        "requests": [
          {
            "owner": "acme",
            "repo": "site",
            "number": 12,
            "state": "open"
          }
        ],
        "plain": {
          "what": "Customers see which days have no delivery and cannot choose them.",
          "why": "Three orders came for a holiday, and nobody could bring them.",
          "gives": "No more calls about a delivery that never comes."
        },
        "comments": 2,
        "unseen": 1,
        "more": {
          "says": null,
          "taken": "2026-05-04T09:35:00+00:00",
          "written": null,
          "on_hold": null,
          "state": "taken"
        }
      }
    },
    {
      "row": {
        "key": "T-0001/Receipt",
        "id": "Receipt",
        "label": "Receipt",
        "new": false,
        "set": false,
        "points": 2,
        "owners": [
          "dev-1"
        ],
        "free_for": null,
        "after": [],
        "stage": "working",
        "last_known": false,
        "next": "is a draft that its member finishes",
        "waits": null,
        "steps": null,
        "moved": "2026-05-04T08:55:00+00:00",
        "requests": [
          {
            "owner": "acme",
            "repo": "site",
            "number": 14,
            "state": "draft"
          }
        ],
        "plain": null,
        "comments": 0,
        "unseen": 0,
        "more": {
          "says": null,
          "taken": null,
          "written": null,
          "on_hold": null,
          "state": "open"
        }
      }
    },
    {
      "row": {
        "key": "T-0001/Search",
        "id": "Search",
        "label": "Search",
        "new": false,
        "set": false,
        "points": null,
        "owners": [],
        "free_for": "developer",
        "after": [],
        "stage": "not_started",
        "last_known": false,
        "next": "any free developer may begin it",
        "waits": null,
        "steps": null,
        "moved": null,
        "requests": [],
        "plain": null,
        "comments": 0,
        "unseen": 0,
        "more": {
          "says": null,
          "taken": null,
          "written": null,
          "on_hold": null,
          "state": "open"
        }
      }
    },
    {
      "row": {
        "key": "T-0002/Delays",
        "id": "Delays",
        "label": "Delays",
        "new": false,
        "set": false,
        "points": 3,
        "owners": [],
        "free_for": "developer",
        "after": [
          "Routes"
        ],
        "stage": "waiting",
        "last_known": false,
        "next": "waits for",
        "waits": [
          {
            "kind": "piece",
            "key": "T-0002/Routes",
            "name": "Routes",
            "never": false
          }
        ],
        "steps": null,
        "moved": null,
        "requests": [],
        "plain": null,
        "comments": 0,
        "unseen": 0,
        "more": {
          "says": null,
          "taken": null,
          "written": null,
          "on_hold": null,
          "state": "open"
        }
      }
    },
    {
      "row": {
        "key": "T-0002/Fares",
        "id": "Fares",
        "label": "Fares",
        "new": true,
        "set": false,
        "points": 1,
        "owners": [
          "dev-2"
        ],
        "free_for": null,
        "after": [],
        "stage": null,
        "last_known": false,
        "next": null,
        "waits": null,
        "steps": null,
        "moved": null,
        "requests": [],
        "plain": null,
        "comments": 0,
        "unseen": 0,
        "more": null
      }
    },
    {
      "row": {
        "key": "T-0002/Routes",
        "id": "Routes",
        "label": "Routes",
        "new": false,
        "set": false,
        "points": 5,
        "owners": [
          "dev-2"
        ],
        "free_for": null,
        "after": [],
        "stage": "stopped",
        "last_known": false,
        "next": "Stopped by you. Before that it was being written",
        "waits": null,
        "steps": null,
        "moved": null,
        "requests": [],
        "plain": null,
        "comments": 0,
        "unseen": 0,
        "more": {
          "says": null,
          "taken": null,
          "written": null,
          "on_hold": null,
          "state": "open"
        }
      }
    },
    {
      "row": {
        "key": "T-0002/Stops",
        "id": "Stops",
        "label": "The next three buses",
        "new": false,
        "set": false,
        "points": 8,
        "owners": [
          "rev-1"
        ],
        "free_for": null,
        "after": [],
        "stage": "ready_to_merge",
        "last_known": false,
        "next": "is approved, is merged next",
        "waits": null,
        "steps": null,
        "moved": "2026-05-03T16:00:00+00:00",
        "requests": [
          {
            "owner": "acme",
            "repo": "app",
            "number": 3,
            "state": "open"
          }
        ],
        "plain": {
          "what": "Each stop shows when the next three buses come.",
          "why": "People waited without knowing how long.",
          "gives": null
        },
        "comments": 0,
        "unseen": 0,
        "more": {
          "says": null,
          "taken": null,
          "written": null,
          "on_hold": null,
          "state": "open"
        }
      }
    },
    {
      "last": {
        "task": "T-0001",
        "last": "2026-05-04T09:40:00+00:00"
      }
    },
    {
      "last": {
        "task": "T-0002",
        "last": "2026-05-04T10:30:00+00:00"
      }
    },
    {
      "staff": [
        "dev-1",
        "dev-2",
        "dev-3",
        "rev-1"
      ]
    },
    {
      "member": {
        "name": "dev-1",
        "role": "developer",
        "state": "working",
        "since": "2026-05-04T10:00:00+00:00",
        "stands": null
      }
    },
    {
      "member": {
        "name": "dev-2",
        "role": "developer",
        "state": "idle",
        "since": "2026-05-02T09:00:00+00:00",
        "stands": null
      }
    },
    {
      "member": {
        "name": "dev-3",
        "role": null,
        "state": "off",
        "since": null,
        "stands": {
          "is": "unable",
          "why": "off"
        }
      }
    },
    {
      "member": {
        "name": "rev-1",
        "role": "reviewer",
        "state": "headless",
        "since": null,
        "stands": {
          "is": "waits",
          "for": "run",
          "task": "T-0002",
          "row": null,
          "whom": [],
          "since": "2026-05-04T10:08:00+00:00"
        }
      }
    },
    {
      "runs": {
        "hours": 3,
        "queue": true
      }
    },
    {
      "tests_read": [
        {
          "pr": {
            "owner": "acme",
            "repo": "app",
            "number": 7
          },
          "read": "2026-05-04T10:18:00+00:00"
        },
        {
          "pr": {
            "owner": "acme",
            "repo": "site",
            "number": 34
          },
          "read": "2026-05-04T10:16:00+00:00"
        },
        {
          "pr": {
            "owner": "acme",
            "repo": "site",
            "number": 36
          },
          "read": "2026-05-04T09:52:00+00:00"
        }
      ]
    },
    {
      "tested": {
        "pr": {
          "owner": "acme",
          "repo": "app",
          "number": 7
        },
        "title": "Show three buses at each stop",
        "owner": "dev-1",
        "task": "T-0002",
        "through": false,
        "checks": [
          {
            "name": "Lints",
            "stands": "passed",
            "since": "2026-05-04T10:14:00+00:00",
            "ended": "2026-05-04T10:15:00+00:00"
          },
          {
            "name": "Tests on Linux",
            "stands": "runs",
            "since": "2026-05-04T10:14:00+00:00",
            "ended": null
          },
          {
            "name": "The shop's pages",
            "stands": "waits",
            "since": "2026-05-04T10:14:00+00:00",
            "ended": null
          }
        ]
      }
    },
    {
      "tested": {
        "pr": {
          "owner": "acme",
          "repo": "site",
          "number": 34
        },
        "title": "Seeds by weight",
        "owner": null,
        "task": null,
        "through": true,
        "checks": [
          {
            "name": "Lints",
            "stands": "passed",
            "since": "2026-05-04T10:01:00+00:00",
            "ended": "2026-05-04T10:02:00+00:00"
          },
          {
            "name": "Tests on Linux",
            "stands": "passed",
            "since": "2026-05-04T10:01:00+00:00",
            "ended": "2026-05-04T10:06:00+00:00"
          },
          {
            "name": "Tests on a Mac",
            "stands": "waits",
            "since": "2026-05-04T10:01:00+00:00",
            "ended": null
          }
        ]
      }
    },
    {
      "tested": {
        "pr": {
          "owner": "acme",
          "repo": "site",
          "number": 36
        },
        "title": "A calendar without the days nobody delivers",
        "owner": null,
        "task": null,
        "through": false,
        "checks": [
          {
            "name": "Lints",
            "stands": "passed",
            "since": "2026-05-04T09:45:00+00:00",
            "ended": "2026-05-04T09:46:00+00:00"
          },
          {
            "name": "Tests on Linux",
            "stands": "failed",
            "since": "2026-05-04T09:45:00+00:00",
            "ended": "2026-05-04T09:51:00+00:00"
          },
          {
            "name": "The shop's pages",
            "stands": "passed",
            "since": "2026-05-04T09:45:00+00:00",
            "ended": "2026-05-04T09:48:00+00:00"
          }
        ]
      }
    },
    {
      "run": {
        "id": 40,
        "owner": "dev-1",
        "what": {
          "task": "T-0001",
          "repo": "site",
          "holds": false,
          "command": "npm test",
          "front": null
        },
        "added": "2026-05-04T08:50:00+00:00",
        "started": "2026-05-04T08:51:00+00:00",
        "ended": {
          "at": "2026-05-04T08:58:00+00:00",
          "how": "passed"
        }
      }
    },
    {
      "run": {
        "id": 41,
        "owner": "rev-1",
        "what": {
          "task": "T-0002",
          "repo": "site",
          "holds": false,
          "command": "npm test",
          "front": null
        },
        "added": "2026-05-04T08:55:00+00:00",
        "started": null,
        "ended": {
          "at": "2026-05-04T08:58:00+00:00",
          "how": "answered"
        }
      }
    },
    {
      "run": {
        "id": 42,
        "owner": "dev-1",
        "what": {
          "task": "T-0001",
          "repo": "site",
          "holds": false,
          "command": "npm run lint",
          "front": null
        },
        "added": "2026-05-04T09:10:00+00:00",
        "started": "2026-05-04T09:10:00+00:00",
        "ended": {
          "at": "2026-05-04T09:12:00+00:00",
          "how": "passed"
        }
      }
    },
    {
      "run": {
        "id": 43,
        "owner": "rev-1",
        "what": {
          "task": "T-0002",
          "repo": "site",
          "holds": false,
          "command": "npm run pages",
          "front": null
        },
        "added": "2026-05-04T09:15:00+00:00",
        "started": null,
        "ended": {
          "at": "2026-05-04T09:20:00+00:00",
          "how": "not_run"
        }
      }
    },
    {
      "run": {
        "id": 44,
        "owner": "dev-1",
        "what": {
          "task": "T-0001",
          "repo": "site",
          "holds": false,
          "command": "npm test basket",
          "front": null
        },
        "added": "2026-05-04T09:30:00+00:00",
        "started": "2026-05-04T09:31:00+00:00",
        "ended": {
          "at": "2026-05-04T09:36:00+00:00",
          "how": "failed"
        }
      }
    },
    {
      "run": {
        "id": 45,
        "owner": "rev-1",
        "what": {
          "task": "T-0002",
          "repo": "site",
          "holds": false,
          "command": "npm test menu",
          "front": null
        },
        "added": "2026-05-04T09:40:00+00:00",
        "started": "2026-05-04T09:41:00+00:00",
        "ended": {
          "at": "2026-05-04T09:44:00+00:00",
          "how": "passed"
        }
      }
    },
    {
      "run": {
        "id": 46,
        "owner": "dev-1",
        "what": {
          "task": "T-0001",
          "repo": "site",
          "holds": false,
          "command": "npm test",
          "front": null
        },
        "added": "2026-05-04T10:02:00+00:00",
        "started": "2026-05-04T10:05:00+00:00",
        "ended": null
      }
    },
    {
      "run": {
        "id": 47,
        "owner": "rev-1",
        "what": {
          "task": "T-0002",
          "repo": "site",
          "holds": false,
          "command": "npm run pages",
          "front": null
        },
        "added": "2026-05-04T10:08:00+00:00",
        "started": null,
        "ended": null
      }
    },
    {
      "run": {
        "id": 48,
        "owner": "dev-1",
        "what": {
          "task": "T-0001",
          "repo": "site",
          "holds": false,
          "command": "npm test basket",
          "front": "The shop is down without it."
        },
        "added": "2026-05-04T10:12:00+00:00",
        "started": null,
        "ended": null
      }
    },
    {
      "merges": {
        "switched": {
          "to": "on",
          "by": {
            "member": "lead-1"
          },
          "at": "2026-05-04T08:40:00+00:00"
        },
        "repos": [
          "site"
        ],
        "hidden": 0,
        "merged_days": 7,
        "merged_more": 0,
        "merged_hidden": 0
      }
    },
    {
      "hold": {
        "pr": {
          "owner": "acme",
          "repo": "site",
          "number": 31
        },
        "by": "dev-1",
        "since": "2026-05-04T09:12:00+00:00",
        "reason": "The menu shows last year's prices."
      }
    },
    {
      "hold": {
        "pr": {
          "owner": "acme",
          "repo": "site",
          "number": 34
        },
        "by": "rev-1",
        "since": "2026-05-04T09:41:00+00:00",
        "reason": "It waits for https://github.com/acme/site/pull/33."
      }
    },
    {
      "merged": {
        "pr": {
          "owner": "acme",
          "repo": "site",
          "number": 28
        },
        "at": "2026-05-04T08:50:20+00:00",
        "end": {
          "merged": "acme-merger"
        },
        "commit": "5555555555555555555555555555555555555555",
        "approved": [
          "rev-1",
          "lead-1"
        ]
      }
    },
    {
      "merged": {
        "pr": {
          "owner": "acme",
          "repo": "site",
          "number": 29
        },
        "at": "2026-05-04T09:30:20+00:00",
        "end": {
          "not_merged": "GitHub asks for one more approval"
        },
        "commit": null,
        "approved": [
          "rev-1",
          "lead-1"
        ]
      }
    },
    {
      "mail": {
        "task": "T-0001",
        "unread": 4
      }
    },
    {
      "waits": {
        "items": [
          1,
          2,
          3
        ],
        "blockers": [
          {
            "task": "T-0002",
            "id": "B1"
          }
        ],
        "lists": [],
        "hidden": 1,
        "later": [],
        "later_hidden": 0,
        "unread": 0
      }
    },
    {
      "item": {
        "n": 1,
        "by": "lead-1",
        "what": "Offer delivery on Sundays?",
        "recommend": "yes",
        "since": "2026-05-04T09:30:00+00:00",
        "details": {
          "task": "T-0001",
          "step": "The calendar is built; Sunday is its last open day.",
          "why": "One in five orders asks for a Sunday.",
          "act": [
            "Say yes or no to the manager"
          ],
          "because": "It costs one more driver and brings more than that.",
          "choices": [
            {
              "say": "yes",
              "then": "The calendar opens Sundays from June."
            },
            {
              "say": "no",
              "then": "Sunday stays grey in the calendar."
            }
          ],
          "takes": "one answer",
          "by": "before June",
          "undo": "Close Sundays again; orders already placed are still driven.",
          "holds": [
            {
              "row": {
                "task": "T-0001",
                "row": "Calendar"
              }
            },
            {
              "member": "dev-1"
            }
          ]
        },
        "mark": "469bf0306979da4c3b22d6148c2a2313923323f313daea3b8c4000f7da106159",
        "stand": null
      }
    },
    {
      "item": {
        "n": 2,
        "by": "lead-1",
        "what": "Merge the calendar",
        "recommend": "yes",
        "link": "https://github.com/acme/site/pull/12",
        "since": "2026-05-04T10:00:00+00:00",
        "details": {
          "task": "T-0001",
          "step": "Written and reviewed.",
          "why": "Customers choose a day in it.",
          "act": [
            "Open https://github.com/acme/site/pull/12 and press \"Merge\""
          ],
          "because": "Every check has passed and rev-1 has approved it.",
          "choices": [
            {
              "say": "yes",
              "then": "The shop shows it within the hour."
            },
            {
              "say": "no",
              "then": "dev-1 changes what you name."
            }
          ],
          "takes": "two presses",
          "undo": "Merge the change that takes it out again."
        },
        "mark": "7d1feb32c3a6108d8dac5e501202c230aa6bc4b98d9a0049fb52d5f8a1282608",
        "stand": {
          "is": "ready",
          "shown": {
            "words": "Merge",
            "facts": [
              {
                "name": "Pull request",
                "text": "https://github.com/acme/site/pull/12"
              },
              {
                "name": "Commit",
                "text": "0123456789abcdef0123456789abcdef01234567"
              },
              {
                "name": "Goes into",
                "text": "main"
              },
              {
                "name": "Merged",
                "text": "squash"
              },
              {
                "name": "Your approval",
                "text": "this press gives it, then merges"
              },
              {
                "name": "Title",
                "text": "A calendar of the days without delivery"
              },
              {
                "name": "What it does",
                "text": "The site's next release has this change."
              }
            ],
            "notes": [],
            "passkey": false
          },
          "mark": "75f2fd322b68442f2805ee417d364ca65c29da2b71f0683cdc03ffff4d3e8ddf"
        }
      }
    },
    {
      "item": {
        "n": 3,
        "by": null,
        "what": "Order new paper",
        "recommend": "yes",
        "since": "2026-05-03T10:00:00+00:00",
        "mark": "5e5048250b927feac11c477a8eef858c1de348223e2d8ac38ad253610acfb7f6",
        "stand": null
      }
    },
    {
      "blocker": {
        "blocker": {
          "task": "T-0002",
          "id": "B1"
        },
        "by": "dev-1",
        "what": "Which town comes second?",
        "recommend": "the one by the sea",
        "since": "2026-05-04T10:30:00+00:00"
      }
    },
    {
      "disk": {
        "looked_at": "2026-05-04T10:20:00+00:00",
        "looking": false,
        "failed": null,
        "free": 61203283968,
        "docker_off": false,
        "by_settings": false,
        "freeing": null,
        "run": null,
        "run_failed": null,
        "docker": null
      }
    },
    {
      "disk_kind": {
        "kind": "builds",
        "name": "Build folders",
        "ticked": true,
        "up_to": false,
        "bytes": 52000000000,
        "things": 2,
        "mark": "54e688a95e47d1c9f9db9b93ae8828c16a3e7831f514197293dd4cfa3657973e",
        "goes": [
          {
            "name": "work/site/target",
            "bytes": 40000000000
          },
          {
            "name": "work/timetable/target",
            "bytes": 12000000000
          }
        ],
        "stays": [
          {
            "name": "work/calendar/target",
            "why": "a build runs in it"
          }
        ]
      }
    },
    {
      "disk_kind": {
        "kind": "caches",
        "name": "Downloaded packages",
        "ticked": true,
        "up_to": false,
        "bytes": 4300000000,
        "things": 1,
        "mark": "91ec3b7fa67517977833040e99d28886f3f2ae0d900edc448814d22200ef3e03",
        "goes": [
          {
            "name": "downloads/npm",
            "bytes": 4300000000
          }
        ],
        "stays": []
      }
    },
    {
      "disk_kind": {
        "kind": "packages",
        "name": "Installed packages",
        "ticked": true,
        "up_to": true,
        "bytes": 12400000000,
        "things": 1,
        "mark": "d66c4b74658a3875899d803620d72de25e8844fc3debeadc2ff6fdc531fe5e84",
        "goes": [
          {
            "name": "work/site/node_modules",
            "bytes": 12400000000
          }
        ],
        "stays": []
      }
    },
    {
      "disk_kind": {
        "kind": "images",
        "name": "Docker images",
        "ticked": false,
        "up_to": true,
        "bytes": 0,
        "things": 0,
        "mark": "6155c6f758c1b7d1463bc824c821f4e0a5f3a17944efaa2c3a104d72298dd71d",
        "goes": [],
        "stays": []
      }
    }
  ],
  "gone": []
},
'page.switches': {
  "stopped": null,
  "quiet": {
    "since": null
  }
},
'page.table': {
  "epics": [
    {
      "id": "T-0001",
      "title": "Garden shop",
      "new": false,
      "base": 0,
      "step": "execution",
      "paused": null,
      "cancelled": [
        {
          "key": "T-0001/Voucher",
          "id": "Voucher",
          "label": "A voucher as a present",
          "points": 3,
          "plain": {
            "what": "Customers buy a voucher and give it to somebody.",
            "why": "Many asked for one before a birthday.",
            "gives": null
          },
          "at": "2026-05-04T09:30:00+00:00",
          "word": "W-0009"
        }
      ],
      "place": 1,
      "sum": {
        "rows": 4,
        "points": 10,
        "without_points": 1,
        "stages": {
          "not_started": 1,
          "working": 2,
          "in_review": 1
        }
      },
      "rows": [
        {
          "key": "T-0001/Calendar",
          "id": "Calendar",
          "label": "Days without delivery",
          "new": false,
          "set": false,
          "points": 5,
          "owners": [
            "dev-1"
          ],
          "free_for": null,
          "after": [],
          "stage": "in_review",
          "last_known": false,
          "next": "waits for the approval of an architect",
          "waits": null,
          "steps": {
            "done": 3,
            "all": 5
          },
          "moved": "2026-05-04T09:40:00+00:00",
          "requests": [
            {
              "owner": "acme",
              "repo": "site",
              "number": 12,
              "state": "open"
            }
          ],
          "plain": {
            "what": "Customers see which days have no delivery and cannot choose them.",
            "why": "Three orders came for a holiday, and nobody could bring them.",
            "gives": "No more calls about a delivery that never comes."
          },
          "comments": 2,
          "unseen": 1,
          "place": 1,
          "global": 2
        },
        {
          "key": "T-0001/Basket",
          "id": "Basket",
          "label": "Seeds by weight",
          "new": false,
          "set": true,
          "points": 3,
          "owners": [
            "dev-2",
            "rev-1"
          ],
          "free_for": null,
          "after": [],
          "stage": "working",
          "last_known": false,
          "next": "is being written",
          "waits": null,
          "steps": null,
          "moved": "2026-05-04T09:10:00+00:00",
          "requests": [],
          "plain": {
            "what": "A customer types how many grams of a seed they want.",
            "why": "Until now they could only buy whole bags.",
            "gives": "Small gardens buy too."
          },
          "comments": 0,
          "unseen": 0,
          "place": 2,
          "global": 1
        },
        {
          "key": "T-0001/Receipt",
          "id": "Receipt",
          "label": "Receipt",
          "new": false,
          "set": false,
          "points": 2,
          "owners": [
            "dev-1"
          ],
          "free_for": null,
          "after": [],
          "stage": "working",
          "last_known": false,
          "next": "is a draft that its member finishes",
          "waits": null,
          "steps": null,
          "moved": "2026-05-04T08:55:00+00:00",
          "requests": [
            {
              "owner": "acme",
              "repo": "site",
              "number": 14,
              "state": "draft"
            }
          ],
          "plain": null,
          "comments": 0,
          "unseen": 0,
          "place": 3,
          "global": 3
        },
        {
          "key": "T-0001/Search",
          "id": "Search",
          "label": "Search",
          "new": false,
          "set": false,
          "points": null,
          "owners": [],
          "free_for": "developer",
          "after": [],
          "stage": "not_started",
          "last_known": false,
          "next": "any free developer may begin it",
          "waits": null,
          "steps": null,
          "moved": null,
          "requests": [],
          "plain": null,
          "comments": 0,
          "unseen": 0,
          "place": 4,
          "global": 4
        }
      ]
    },
    {
      "id": "T-0002",
      "title": "Bus times",
      "new": false,
      "base": 1,
      "step": "execution",
      "paused": null,
      "cancelled": [],
      "place": 2,
      "sum": {
        "rows": 4,
        "points": 17,
        "without_points": 0,
        "stages": {
          "stopped": 1,
          "waiting": 1,
          "ready_to_merge": 1
        }
      },
      "rows": [
        {
          "key": "T-0002/Stops",
          "id": "Stops",
          "label": "The next three buses",
          "new": false,
          "set": false,
          "points": 8,
          "owners": [
            "rev-1"
          ],
          "free_for": null,
          "after": [],
          "stage": "ready_to_merge",
          "last_known": false,
          "next": "is approved, is merged next",
          "waits": null,
          "steps": null,
          "moved": "2026-05-03T16:00:00+00:00",
          "requests": [
            {
              "owner": "acme",
              "repo": "app",
              "number": 3,
              "state": "open"
            }
          ],
          "plain": {
            "what": "Each stop shows when the next three buses come.",
            "why": "People waited without knowing how long.",
            "gives": null
          },
          "comments": 0,
          "unseen": 0,
          "place": 1,
          "global": 5
        },
        {
          "key": "T-0002/Routes",
          "id": "Routes",
          "label": "Routes",
          "new": false,
          "set": false,
          "points": 5,
          "owners": [
            "dev-2"
          ],
          "free_for": null,
          "after": [],
          "stage": "stopped",
          "last_known": false,
          "next": "Stopped by you. Before that it was being written",
          "waits": null,
          "steps": null,
          "moved": null,
          "requests": [],
          "plain": null,
          "comments": 0,
          "unseen": 0,
          "place": 2,
          "global": 6
        },
        {
          "key": "T-0002/Delays",
          "id": "Delays",
          "label": "Delays",
          "new": false,
          "set": false,
          "points": 3,
          "owners": [],
          "free_for": "developer",
          "after": [
            "Routes"
          ],
          "stage": "waiting",
          "last_known": false,
          "next": "waits for",
          "waits": [
            {
              "kind": "piece",
              "key": "T-0002/Routes",
              "name": "Routes",
              "never": false
            }
          ],
          "steps": null,
          "moved": null,
          "requests": [],
          "plain": null,
          "comments": 0,
          "unseen": 0,
          "place": 3,
          "global": 7
        },
        {
          "key": "T-0002/Fares",
          "id": "Fares",
          "label": "Fares",
          "new": true,
          "set": false,
          "points": 1,
          "owners": [
            "dev-2"
          ],
          "free_for": null,
          "after": [],
          "stage": null,
          "last_known": false,
          "next": null,
          "waits": null,
          "steps": null,
          "moved": null,
          "requests": [],
          "plain": null,
          "comments": 0,
          "unseen": 0,
          "place": 4,
          "global": 8
        }
      ]
    }
  ],
  "sum": {
    "rows": 8,
    "points": 27,
    "without_points": 1,
    "stages": {
      "stopped": 1,
      "waiting": 1,
      "not_started": 1,
      "working": 2,
      "in_review": 1,
      "ready_to_merge": 1
    }
  },
  "hidden": 0,
  "bases": {
    "board": 1,
    "global": 1
  },
  "stages_at": "2026-05-04T09:41:00+00:00",
  "stages_missing": "https://github.com/acme/app/pull/8 is not read yet",
  "unread_in": []
},
'page.talk': {
  "entries": [
    {
      "place": "2026-05-04T09:20:00/W-0003",
      "day": "2026-05-04",
      "at": "2026-05-04T09:20:00+00:00",
      "kind": "word",
      "id": "W-0003",
      "text": "Print the day on the bill too.",
      "task": "T-0001",
      "readers": [
        {
          "member": "lead-1",
          "asked": true,
          "read": false,
          "until": null
        },
        {
          "member": "manager",
          "asked": false,
          "read": false,
          "until": null
        }
      ],
      "stands": {
        "is": "sent",
        "to": "lead-1",
        "since": "2026-05-04T09:20:00+00:00"
      },
      "settled": []
    },
    {
      "place": "2026-05-04T09:10:00/item-5",
      "day": "2026-05-04",
      "at": "2026-05-04T09:10:00+00:00",
      "kind": "question",
      "n": 5,
      "by": "lead-1",
      "text": "Offer delivery on Sundays?"
    },
    {
      "place": "2026-05-04T09:05:00/M-200004",
      "day": "2026-05-04",
      "at": "2026-05-04T09:05:00+00:00",
      "kind": "answer",
      "to": "W-0002",
      "by": "lead-1",
      "text": "The calendar is ready: https://github.com/acme/site/pull/12 has it."
    },
    {
      "place": "2026-05-04T09:00:00/W-0002",
      "day": "2026-05-04",
      "at": "2026-05-04T09:00:00+00:00",
      "kind": "word",
      "id": "W-0002",
      "text": "When can I see the calendar?",
      "task": "T-0001",
      "readers": [
        {
          "member": "lead-1",
          "asked": true,
          "read": true,
          "until": null
        },
        {
          "member": "manager",
          "asked": false,
          "read": false,
          "until": null
        }
      ],
      "settled": []
    },
    {
      "place": "2026-05-04T08:40:00/note-10",
      "day": "2026-05-04",
      "at": "2026-05-04T08:40:00+00:00",
      "kind": "note",
      "by": "lead-1",
      "text": "The calendar shows each open day. The shop's hours come from one list now.",
      "files": [
        {
          "sum": "0707070707070707070707070707070707070707070707070707070707070707",
          "name": "calendar.png",
          "kind": "png",
          "size": 48200
        }
      ]
    },
    {
      "place": "2026-05-04T08:30:00/https://github.com/acme/site/pull/12",
      "day": "2026-05-04",
      "at": "2026-05-04T08:30:00+00:00",
      "kind": "merged",
      "prs": [
        "https://github.com/acme/site/pull/12"
      ]
    },
    {
      "place": "2026-05-02T10:00:00/P-0001",
      "day": "2026-05-02",
      "at": "2026-05-02T10:00:00+00:00",
      "kind": "said",
      "text": "They pay at the door.\nNo card, no account.",
      "settled": [
        {
          "id": "P-0001",
          "text": null,
          "replaced_by": "P-0002"
        },
        {
          "id": "P-0002",
          "text": "Customers pay at the door.",
          "replaced_by": null
        }
      ]
    },
    {
      "place": "2026-05-01T00:00:00/1",
      "day": "2026-05-01",
      "at": null,
      "kind": "said",
      "text": "I want a shop for seeds.",
      "settled": []
    }
  ],
  "next": null,
  "hidden": 0
},
'page.tasks': {
  "tasks": [
    {
      "id": "T-0001",
      "title": "Garden shop",
      "step": "execution",
      "place": 1,
      "new": false,
      "base": 0,
      "paused": null,
      "rows": [
        {
          "id": "Calendar",
          "label": "Days without delivery",
          "owners": [
            "dev-1"
          ],
          "free_for": null,
          "key": "T-0001/Calendar",
          "place": 1,
          "new": false,
          "global": 1,
          "set": false,
          "points": null,
          "says": null,
          "taken": "2026-05-04T09:35:00+00:00",
          "written": null,
          "on_hold": null,
          "state": "taken"
        },
        {
          "id": "Basket",
          "label": "Seeds by weight",
          "owners": [
            "dev-2",
            "rev-1"
          ],
          "free_for": null,
          "key": "T-0001/Basket",
          "place": 2,
          "new": false,
          "global": 2,
          "set": false,
          "points": null,
          "says": null,
          "taken": null,
          "written": null,
          "on_hold": null,
          "state": "open"
        },
        {
          "id": "Receipt",
          "label": "Receipt",
          "owners": [],
          "free_for": "developer",
          "key": "T-0001/Receipt",
          "place": 3,
          "new": false,
          "global": 3,
          "set": false,
          "points": null,
          "says": null,
          "taken": null,
          "written": null,
          "on_hold": null,
          "state": "open"
        },
        {
          "id": "Search",
          "label": "Search",
          "owners": [],
          "free_for": "developer",
          "key": "T-0001/Search",
          "place": 4,
          "new": false,
          "global": 4,
          "set": false,
          "points": null,
          "says": null,
          "taken": null,
          "written": null,
          "on_hold": null,
          "state": "open"
        },
        {
          "id": "Labels",
          "label": "Labels",
          "owners": [],
          "free_for": "developer",
          "key": "T-0001/Labels",
          "place": 5,
          "new": false,
          "global": 5,
          "set": false,
          "points": null,
          "says": null,
          "taken": null,
          "written": null,
          "on_hold": null,
          "state": "open"
        },
        {
          "id": "Opening",
          "label": "Opening",
          "owners": [],
          "free_for": "developer",
          "key": "T-0001/Opening",
          "place": 6,
          "new": false,
          "global": 6,
          "set": false,
          "points": null,
          "says": null,
          "taken": null,
          "written": null,
          "on_hold": null,
          "state": "open"
        },
        {
          "id": "Stock",
          "label": "Stock",
          "owners": [],
          "free_for": "developer",
          "key": "T-0001/Stock",
          "place": 7,
          "new": false,
          "global": 7,
          "set": false,
          "points": null,
          "says": null,
          "taken": null,
          "written": null,
          "on_hold": null,
          "state": "open"
        }
      ],
      "points": {
        "open": 0,
        "done": 36,
        "open_without": 7,
        "done_without": 0
      },
      "last": "2026-05-04T09:40:00+00:00",
      "goal": "Customers can order seeds for a day they choose.",
      "orbit": "now",
      "placed": "2026-05-01T08:00:00+00:00",
      "merges_without_owner": true,
      "filled": {
        "done": 18,
        "all": 25
      },
      "spec": null,
      "blockers": [],
      "prs": [
        {
          "owner": "acme",
          "repo": "site",
          "number": 12,
          "registered_by": "dev-1",
          "move": "merge",
          "since": null,
          "rows": []
        }
      ],
      "decisions": [
        {
          "id": "P-0002",
          "day": "2026-05-04",
          "text": "Seeds are sold by weight."
        },
        {
          "id": "P-0001",
          "day": "2026-05-02",
          "text": "The shop opens in one country first."
        }
      ]
    },
    {
      "id": "T-0002",
      "title": "Bus times",
      "step": "execution",
      "place": 2,
      "new": false,
      "base": 0,
      "paused": null,
      "rows": [
        {
          "id": "Stops",
          "label": "The next three buses",
          "owners": [
            "rev-1"
          ],
          "free_for": null,
          "key": "T-0002/Stops",
          "place": 1,
          "new": false,
          "global": 8,
          "set": false,
          "points": null,
          "says": null,
          "taken": null,
          "written": null,
          "on_hold": null,
          "state": "open"
        },
        {
          "id": "Routes",
          "label": "Routes",
          "owners": [],
          "free_for": "developer",
          "key": "T-0002/Routes",
          "place": 2,
          "new": false,
          "global": 9,
          "set": false,
          "points": null,
          "says": null,
          "taken": null,
          "written": null,
          "on_hold": null,
          "state": "open"
        },
        {
          "id": "Delays",
          "label": "Delays",
          "owners": [],
          "free_for": "developer",
          "key": "T-0002/Delays",
          "place": 3,
          "new": false,
          "global": 10,
          "set": false,
          "points": null,
          "says": null,
          "taken": null,
          "written": null,
          "on_hold": null,
          "state": "open"
        },
        {
          "id": "Holidays",
          "label": "Holidays",
          "owners": [],
          "free_for": "developer",
          "key": "T-0002/Holidays",
          "place": 4,
          "new": false,
          "global": 11,
          "set": false,
          "points": null,
          "says": null,
          "taken": null,
          "written": null,
          "on_hold": null,
          "state": "open"
        },
        {
          "id": "Night",
          "label": "Night",
          "owners": [],
          "free_for": "developer",
          "key": "T-0002/Night",
          "place": 5,
          "new": false,
          "global": 12,
          "set": false,
          "points": null,
          "says": null,
          "taken": null,
          "written": null,
          "on_hold": null,
          "state": "open"
        },
        {
          "id": "Map",
          "label": "Map",
          "owners": [],
          "free_for": "developer",
          "key": "T-0002/Map",
          "place": 6,
          "new": false,
          "global": 13,
          "set": false,
          "points": null,
          "says": null,
          "taken": null,
          "written": null,
          "on_hold": null,
          "state": "open"
        },
        {
          "id": "Screen",
          "label": "Screen",
          "owners": [],
          "free_for": "developer",
          "key": "T-0002/Screen",
          "place": 7,
          "new": false,
          "global": 14,
          "set": false,
          "points": null,
          "says": null,
          "taken": null,
          "written": null,
          "on_hold": null,
          "state": "open"
        },
        {
          "id": "Sound",
          "label": "Sound",
          "owners": [],
          "free_for": "developer",
          "key": "T-0002/Sound",
          "place": 8,
          "new": false,
          "global": 15,
          "set": false,
          "points": null,
          "says": null,
          "taken": null,
          "written": null,
          "on_hold": null,
          "state": "open"
        },
        {
          "id": "Tickets",
          "label": "Tickets",
          "owners": [],
          "free_for": "developer",
          "key": "T-0002/Tickets",
          "place": 9,
          "new": false,
          "global": 16,
          "set": false,
          "points": null,
          "says": null,
          "taken": null,
          "written": null,
          "on_hold": null,
          "state": "open"
        },
        {
          "id": "Colours",
          "label": "Colours",
          "owners": [],
          "free_for": "developer",
          "key": "T-0002/Colours",
          "place": 10,
          "new": false,
          "global": 17,
          "set": false,
          "points": null,
          "says": null,
          "taken": null,
          "written": null,
          "on_hold": null,
          "state": "open"
        },
        {
          "id": "Print",
          "label": "Print",
          "owners": [],
          "free_for": "developer",
          "key": "T-0002/Print",
          "place": 11,
          "new": false,
          "global": 18,
          "set": false,
          "points": null,
          "says": null,
          "taken": null,
          "written": null,
          "on_hold": null,
          "state": "open"
        }
      ],
      "points": {
        "open": 0,
        "done": 18,
        "open_without": 11,
        "done_without": 0
      },
      "last": "2026-05-04T10:30:00+00:00",
      "goal": "Each stop shows the next three buses.",
      "orbit": "now",
      "placed": "2026-05-02T08:00:00+00:00",
      "merges_without_owner": true,
      "filled": {
        "done": 9,
        "all": 20
      },
      "spec": null,
      "blockers": [
        {
          "id": "B1",
          "by": "dev-2",
          "what": "Which town comes second?",
          "to": "owner",
          "since": "2026-05-04T10:30:00+00:00"
        }
      ],
      "prs": [
        {
          "owner": "acme",
          "repo": "app",
          "number": 7,
          "registered_by": "dev-1",
          "move": "reviewers",
          "since": null,
          "rows": []
        }
      ],
      "decisions": []
    },
    {
      "id": "T-0003",
      "title": "Recipe book",
      "step": "execution",
      "place": 3,
      "new": false,
      "base": 0,
      "paused": null,
      "rows": [],
      "points": {
        "open": 0,
        "done": 16,
        "open_without": 0,
        "done_without": 0
      },
      "last": "2026-05-03T08:00:00+00:00",
      "goal": "Families keep their recipes in one place.",
      "orbit": "next",
      "placed": "2026-05-03T08:00:00+00:00",
      "merges_without_owner": true,
      "filled": {
        "done": 8,
        "all": 8
      },
      "spec": null,
      "blockers": [],
      "prs": [],
      "decisions": []
    },
    {
      "id": "T-0004",
      "title": "Old maps",
      "step": "execution",
      "place": 4,
      "new": false,
      "base": 0,
      "paused": null,
      "rows": [
        {
          "id": "Scans",
          "label": "Sorted by year",
          "owners": [],
          "free_for": "developer",
          "key": "T-0004/Scans",
          "place": 1,
          "new": false,
          "global": 19,
          "set": false,
          "points": null,
          "says": null,
          "taken": null,
          "written": null,
          "on_hold": null,
          "state": "open"
        },
        {
          "id": "Names",
          "label": "Names",
          "owners": [],
          "free_for": "developer",
          "key": "T-0004/Names",
          "place": 2,
          "new": false,
          "global": 20,
          "set": false,
          "points": null,
          "says": null,
          "taken": null,
          "written": null,
          "on_hold": null,
          "state": "open"
        },
        {
          "id": "Paper",
          "label": "Paper",
          "owners": [],
          "free_for": "developer",
          "key": "T-0004/Paper",
          "place": 3,
          "new": false,
          "global": 21,
          "set": false,
          "points": null,
          "says": null,
          "taken": null,
          "written": null,
          "on_hold": null,
          "state": "open"
        }
      ],
      "points": {
        "open": 0,
        "done": 6,
        "open_without": 3,
        "done_without": 0
      },
      "last": "2026-05-04T08:00:00+00:00",
      "goal": "The town's old maps can be seen online.",
      "orbit": "later",
      "placed": "2026-05-04T08:00:00+00:00",
      "merges_without_owner": true,
      "filled": {
        "done": 3,
        "all": 6
      },
      "spec": null,
      "blockers": [],
      "prs": [],
      "decisions": []
    },
    {
      "id": "T-0005",
      "title": "Choir plan",
      "step": "discovery",
      "place": 5,
      "new": false,
      "base": 0,
      "paused": null,
      "rows": [],
      "points": {
        "open": 0,
        "done": 0,
        "open_without": 0,
        "done_without": 0
      },
      "last": "2026-05-01T07:00:00+00:00",
      "goal": null,
      "orbit": null,
      "placed": null,
      "merges_without_owner": true,
      "filled": null,
      "spec": null,
      "blockers": [],
      "prs": [],
      "decisions": []
    }
  ],
  "bases": {
    "board": 0,
    "global": 0
  },
  "unread": 1,
  "unread_in": [
    "T-0006"
  ]
},
'page.waits': {
  "items": [
    {
      "n": 1,
      "by": "lead-1",
      "what": "Offer delivery on Sundays?",
      "recommend": "yes",
      "since": "2026-05-04T09:30:00+00:00",
      "details": {
        "task": "T-0001",
        "step": "The calendar is built; Sunday is its last open day.",
        "why": "One in five orders asks for a Sunday.",
        "act": [
          "Say yes or no to the manager"
        ],
        "because": "It costs one more driver and brings more than that.",
        "choices": [
          {
            "say": "yes",
            "then": "The calendar opens Sundays from June."
          },
          {
            "say": "no",
            "then": "Sunday stays grey in the calendar."
          }
        ],
        "takes": "one answer",
        "by": "before June",
        "undo": "Close Sundays again; orders already placed are still driven.",
        "holds": [
          {
            "row": {
              "task": "T-0001",
              "row": "Calendar"
            }
          },
          {
            "member": "dev-1"
          }
        ]
      },
      "mark": "469bf0306979da4c3b22d6148c2a2313923323f313daea3b8c4000f7da106159",
      "stand": null
    },
    {
      "n": 2,
      "by": "lead-1",
      "what": "Merge the calendar",
      "recommend": "yes",
      "link": "https://github.com/acme/site/pull/12",
      "since": "2026-05-04T10:00:00+00:00",
      "details": {
        "task": "T-0001",
        "step": "Written and reviewed.",
        "why": "Customers choose a day in it.",
        "act": [
          "Open https://github.com/acme/site/pull/12 and press \"Merge\""
        ],
        "because": "Every check has passed and rev-1 has approved it.",
        "choices": [
          {
            "say": "yes",
            "then": "The shop shows it within the hour."
          },
          {
            "say": "no",
            "then": "dev-1 changes what you name."
          }
        ],
        "takes": "two presses",
        "undo": "Merge the change that takes it out again."
      },
      "mark": "7d1feb32c3a6108d8dac5e501202c230aa6bc4b98d9a0049fb52d5f8a1282608",
      "stand": {
        "is": "ready",
        "shown": {
          "words": "Merge",
          "facts": [
            {
              "name": "Pull request",
              "text": "https://github.com/acme/site/pull/12"
            },
            {
              "name": "Commit",
              "text": "0123456789abcdef0123456789abcdef01234567"
            },
            {
              "name": "Goes into",
              "text": "main"
            },
            {
              "name": "Merged",
              "text": "squash"
            },
            {
              "name": "Your approval",
              "text": "this press gives it, then merges"
            },
            {
              "name": "Title",
              "text": "A calendar of the days without delivery"
            },
            {
              "name": "What it does",
              "text": "The site's next release has this change."
            }
          ],
          "notes": [],
          "passkey": false
        },
        "mark": "75f2fd322b68442f2805ee417d364ca65c29da2b71f0683cdc03ffff4d3e8ddf"
      }
    },
    {
      "n": 3,
      "by": null,
      "what": "Order new paper",
      "recommend": "yes",
      "since": "2026-05-03T10:00:00+00:00",
      "mark": "5e5048250b927feac11c477a8eef858c1de348223e2d8ac38ad253610acfb7f6",
      "stand": null
    }
  ],
  "blockers": [
    {
      "blocker": {
        "task": "T-0002",
        "id": "B1"
      },
      "by": "dev-1",
      "what": "Which town comes second?",
      "recommend": "the one by the sea",
      "since": "2026-05-04T10:30:00+00:00"
    }
  ],
  "lists": [],
  "hidden": 1,
  "later": [],
  "later_hidden": 0,
  "unread": 0
},
'page.wishes': {
  "wishes": [
    {
      "number": 1,
      "kind": "action",
      "section": "What you do on the page",
      "wish": "Close a day",
      "what": "The calendar shows it grey at once.",
      "said": "2 May",
      "state": "live",
      "written": null,
      "rows": [],
      "lost": [],
      "prs": [
        {
          "owner": "acme",
          "repo": "site",
          "number": 12
        },
        {
          "owner": "acme",
          "repo": "site",
          "number": 14
        }
      ]
    },
    {
      "number": 1,
      "kind": "wish",
      "section": "The shop",
      "wish": "A calendar of the days without delivery",
      "what": null,
      "said": "1 May, 10:00",
      "state": "in work",
      "written": "planned",
      "rows": [
        {
          "task": "T-0001",
          "row": "Calendar",
          "state": "held"
        },
        {
          "task": "T-0001",
          "row": "Paper",
          "state": "done"
        }
      ],
      "lost": [],
      "prs": []
    },
    {
      "number": 2,
      "kind": "wish",
      "section": "The shop",
      "wish": "Stops by the sea",
      "what": null,
      "said": null,
      "state": "in work",
      "written": "in work",
      "rows": [
        {
          "task": "T-0002",
          "row": "Stops",
          "state": "done"
        },
        {
          "task": "T-0002",
          "row": "Ferry",
          "state": "dropped"
        }
      ],
      "lost": [],
      "prs": []
    },
    {
      "number": 3,
      "kind": "wish",
      "section": "The shop",
      "wish": "A second colour",
      "what": null,
      "said": null,
      "state": "with you",
      "written": null,
      "rows": [],
      "lost": [
        {
          "task": "T-0001",
          "row": "Colour"
        }
      ],
      "prs": []
    },
    {
      "number": 4,
      "kind": "wish",
      "section": "The shop",
      "wish": "A paper catalogue",
      "what": null,
      "said": null,
      "state": "dropped: nobody asked for one",
      "written": null,
      "rows": [],
      "lost": [],
      "prs": []
    },
    {
      "number": 5,
      "kind": "wish",
      "section": "The shop",
      "wish": "Gift cards",
      "what": null,
      "said": null,
      "state": "built: the till takes them from Monday on",
      "written": null,
      "rows": [],
      "lost": [],
      "prs": []
    },
    {
      "number": 6,
      "kind": "wish",
      "section": "The shop",
      "wish": "A bell at the door",
      "what": null,
      "said": null,
      "state": "hangs since 2 May, 21:30, and rings",
      "written": null,
      "rows": [],
      "lost": [],
      "prs": []
    }
  ],
  "unread": 0
},
'versions.read': {
  "report": {
    "run": "https://github.com/acme/site/actions/runs/7",
    "at": "2026-05-04T08:15:00+00:00",
    "places": [
      "testnet",
      "mainnet"
    ],
    "images": [
      {
        "name": "shop",
        "state": "same",
        "testnet": "1.4.0",
        "mainnet": "1.4.0",
        "hold": null,
        "releases": []
      },
      {
        "name": "timetable",
        "state": "testnet_ahead",
        "testnet": "2.2.0",
        "mainnet": "2.0.0",
        "hold": {
          "reason": "the new stops open in June",
          "owner": "dev-2",
          "expires": "2026-06-01",
          "pr": "https://github.com/acme/site/pull/9"
        },
        "releases": [
          "v2.1.0",
          "v2.2.0"
        ]
      },
      {
        "name": "scanner",
        "state": "testnet_only",
        "testnet": "0.1.0",
        "mainnet": null,
        "hold": null,
        "releases": []
      },
      {
        "name": "database",
        "state": "unparsed",
        "testnet": null,
        "mainnet": null,
        "hold": null,
        "releases": []
      }
    ]
  },
  "failed": null
},
}
