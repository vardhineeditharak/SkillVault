export interface CuratedSkillItem {
  id: string;
  librarySlug: string;
  libraryName: string;
  name: string;
  skillSlug: string;
  sourceRepo: string;
  url: string;
  description: string;
  tags: string[];
  faviconUrl: string;
  sourceType: "skills_sh" | "github" | "directory";
}

export interface CuratedLibrary {
  id: string;
  slug: string;
  name: string;
  ownerRepo: string;
  description: string;
  homepageUrl: string;
  faviconUrl: string;
  category: string;
  isOfficial: boolean;
  skills: CuratedSkillItem[];
}

export const CURATED_LIBRARIES: CuratedLibrary[] = [
  {
    id: "lib-vercel-agent-skills",
    slug: "vercel-agent-skills",
    name: "Vercel Agent Skills",
    ownerRepo: "vercel-labs/agent-skills",
    description:
      "Official engineering & frontend quality skills from Vercel Labs for React, Next.js performance, and web guidelines.",
    homepageUrl: "https://skills.sh/vercel-labs/agent-skills",
    faviconUrl: "https://github.com/vercel-labs.png?size=64",
    category: "Web & Frontend",
    isOfficial: true,
    skills: [
      {
        id: "vercel-labs/agent-skills::react-best-practices",
        librarySlug: "vercel-agent-skills",
        libraryName: "Vercel Agent Skills",
        name: "React Best Practices",
        skillSlug: "react-best-practices",
        sourceRepo: "vercel-labs/agent-skills",
        url: "https://skills.sh/vercel-labs/agent-skills/react-best-practices",
        description:
          "React and Next.js performance optimization patterns, server-client boundaries, and rendering best practices.",
        tags: ["react", "nextjs", "performance"],
        faviconUrl: "https://github.com/vercel-labs.png?size=64",
        sourceType: "skills_sh",
      },
      {
        id: "vercel-labs/agent-skills::web-design-guidelines",
        librarySlug: "vercel-agent-skills",
        libraryName: "Vercel Agent Skills",
        name: "Web Design Guidelines",
        skillSlug: "web-design-guidelines",
        sourceRepo: "vercel-labs/agent-skills",
        url: "https://skills.sh/vercel-labs/agent-skills/web-design-guidelines",
        description:
          "Audit web interfaces for accessibility, focus ergonomics, typography hierarchy, and UX polish.",
        tags: ["ui", "accessibility", "audit"],
        faviconUrl: "https://github.com/vercel-labs.png?size=64",
        sourceType: "skills_sh",
      },
      {
        id: "vercel-labs/agent-skills::frontend-design",
        librarySlug: "vercel-agent-skills",
        libraryName: "Vercel Agent Skills",
        name: "Frontend Design",
        skillSlug: "frontend-design",
        sourceRepo: "vercel-labs/agent-skills",
        url: "https://skills.sh/vercel-labs/agent-skills/frontend-design",
        description:
          "Build cohesive, production-grade frontend layouts, palettes, and component systems.",
        tags: ["design", "frontend", "css"],
        faviconUrl: "https://github.com/vercel-labs.png?size=64",
        sourceType: "skills_sh",
      },
      {
        id: "vercel-labs/agent-skills::skill-creator",
        librarySlug: "vercel-agent-skills",
        libraryName: "Vercel Agent Skills",
        name: "Skill Creator",
        skillSlug: "skill-creator",
        sourceRepo: "vercel-labs/agent-skills",
        url: "https://skills.sh/vercel-labs/agent-skills/skill-creator",
        description:
          "Structured workflow for authoring, validating, and packaging reusable SKILL.md agent instructions.",
        tags: ["authoring", "skills", "tooling"],
        faviconUrl: "https://github.com/vercel-labs.png?size=64",
        sourceType: "skills_sh",
      },
    ],
  },
  {
    id: "lib-emil-design-skills",
    slug: "emilkowalski-skills",
    name: "Emil Kowalski Design Skills",
    ownerRepo: "emilkowalski/skills",
    description:
      "Design-engineering skills covering Sonner, motion choreography, interruptible UI, layout shift elimination, and mobile-native craft.",
    homepageUrl: "https://github.com/emilkowalski/skills",
    faviconUrl: "https://github.com/emilkowalski.png?size=64",
    category: "Design Engineering & Motion",
    isOfficial: true,
    skills: [
      {
        id: "emilkowalski/skills::emil-design-eng",
        librarySlug: "emilkowalski-skills",
        libraryName: "Emil Kowalski Design Skills",
        name: "Emil Design Engineering",
        skillSlug: "emil-design-eng",
        sourceRepo: "emilkowalski/skills",
        url: "https://github.com/emilkowalski/skills/tree/main/skills/emil-design-eng",
        description:
          "Core UI polish, press states, custom easing curves, origin-aware popovers, and invisible interaction details.",
        tags: ["design-engineering", "ui", "polish"],
        faviconUrl: "https://github.com/emilkowalski.png?size=64",
        sourceType: "github",
      },
      {
        id: "emilkowalski/skills::ask-sonner",
        librarySlug: "emilkowalski-skills",
        libraryName: "Emil Kowalski Design Skills",
        name: "Ask Sonner",
        skillSlug: "ask-sonner",
        sourceRepo: "emilkowalski/skills",
        url: "https://github.com/emilkowalski/skills/tree/main/skills/ask-sonner",
        description:
          "Complete Sonner toast setup, promise/loading toasts, headless customization, theming, and modal stacking fixes.",
        tags: ["sonner", "toasts", "react"],
        faviconUrl: "https://github.com/emilkowalski.png?size=64",
        sourceType: "github",
      },
      {
        id: "emilkowalski/skills::animate",
        librarySlug: "emilkowalski-skills",
        libraryName: "Emil Kowalski Design Skills",
        name: "Animate",
        skillSlug: "animate",
        sourceRepo: "emilkowalski/skills",
        url: "https://github.com/emilkowalski/skills/tree/main/skills/animate",
        description:
          "Decide when UI should animate, choose CSS vs WAAPI vs springs, and tune GPU-only durations and curves.",
        tags: ["motion", "css", "animation"],
        faviconUrl: "https://github.com/emilkowalski.png?size=64",
        sourceType: "github",
      },
      {
        id: "emilkowalski/skills::choreograph",
        librarySlug: "emilkowalski-skills",
        libraryName: "Emil Kowalski Design Skills",
        name: "Choreograph",
        skillSlug: "choreograph",
        sourceRepo: "emilkowalski/skills",
        url: "https://github.com/emilkowalski/skills/tree/main/skills/choreograph",
        description:
          "Coordinate staggered entrances, view swaps, and multi-part transitions without blocking interaction.",
        tags: ["motion", "stagger", "choreography"],
        faviconUrl: "https://github.com/emilkowalski.png?size=64",
        sourceType: "github",
      },
      {
        id: "emilkowalski/skills::interrupt-ui",
        librarySlug: "emilkowalski-skills",
        libraryName: "Emil Kowalski Design Skills",
        name: "Interrupt UI",
        skillSlug: "interrupt-ui",
        sourceRepo: "emilkowalski/skills",
        url: "https://github.com/emilkowalski/skills/tree/main/skills/interrupt-ui",
        description:
          "Ensure dialogs, menus, drawers, and toggles retarget smoothly mid-flight without jumping or ignoring clicks.",
        tags: ["interruptibility", "ux", "dialogs"],
        faviconUrl: "https://github.com/emilkowalski.png?size=64",
        sourceType: "github",
      },
      {
        id: "emilkowalski/skills::fix-layout-shift",
        librarySlug: "emilkowalski-skills",
        libraryName: "Emil Kowalski Design Skills",
        name: "Fix Layout Shift",
        skillSlug: "fix-layout-shift",
        sourceRepo: "emilkowalski/skills",
        url: "https://github.com/emilkowalski/skills/tree/main/skills/fix-layout-shift",
        description:
          "Audit and eliminate CLS and post-interaction layout jumps across mobile and desktop viewports.",
        tags: ["cls", "performance", "layout"],
        faviconUrl: "https://github.com/emilkowalski.png?size=64",
        sourceType: "github",
      },
      {
        id: "emilkowalski/skills::mobile-native",
        librarySlug: "emilkowalski-skills",
        libraryName: "Emil Kowalski Design Skills",
        name: "Mobile Native",
        skillSlug: "mobile-native",
        sourceRepo: "emilkowalski/skills",
        url: "https://github.com/emilkowalski/skills/tree/main/skills/mobile-native",
        description:
          "Eliminate sticky hover states, tap highlight flashes, 100vh bugs, and input zoom for native mobile feel.",
        tags: ["mobile", "touch", "css"],
        faviconUrl: "https://github.com/emilkowalski.png?size=64",
        sourceType: "github",
      },
      {
        id: "emilkowalski/skills::break-ui",
        librarySlug: "emilkowalski-skills",
        libraryName: "Emil Kowalski Design Skills",
        name: "Break UI",
        skillSlug: "break-ui",
        sourceRepo: "emilkowalski/skills",
        url: "https://github.com/emilkowalski/skills/tree/main/skills/break-ui",
        description:
          "Stress-test layouts against long names, unbreakable URLs, zero states, and extreme counts.",
        tags: ["qa", "resilience", "edge-cases"],
        faviconUrl: "https://github.com/emilkowalski.png?size=64",
        sourceType: "github",
      },
    ],
  },
  {
    id: "lib-neon-agent-skills",
    slug: "neon-agent-skills",
    name: "Neon Agent Skills",
    ownerRepo: "neondatabase/agent-skills",
    description:
      "Serverless Lakebase Postgres, pooled vs direct Drizzle migrations, branching, Better Auth, Functions, and Realtime skills.",
    homepageUrl: "https://github.com/neondatabase/agent-skills",
    faviconUrl: "https://github.com/neondatabase.png?size=64",
    category: "Database & Backend",
    isOfficial: true,
    skills: [
      {
        id: "neondatabase/agent-skills::neon",
        librarySlug: "neon-agent-skills",
        libraryName: "Neon Agent Skills",
        name: "Neon Overview",
        skillSlug: "neon",
        sourceRepo: "neondatabase/agent-skills",
        url: "https://github.com/neondatabase/agent-skills/tree/main/skills/neon",
        description:
          "Branch-first workflow, Neon CLI provisioning, neon.ts infrastructure config, and cloud backend architecture.",
        tags: ["neon", "postgres", "serverless"],
        faviconUrl: "https://github.com/neondatabase.png?size=64",
        sourceType: "github",
      },
      {
        id: "neondatabase/agent-skills::neon-postgres",
        librarySlug: "neon-agent-skills",
        libraryName: "Neon Agent Skills",
        name: "Neon Postgres",
        skillSlug: "neon-postgres",
        sourceRepo: "neondatabase/agent-skills",
        url: "https://github.com/neondatabase/agent-skills/tree/main/skills/neon-postgres",
        description:
          "Pooled vs direct connection strings, Drizzle schema migrations, scale-to-zero tuning, and query diagnostics.",
        tags: ["postgres", "drizzle", "migrations"],
        faviconUrl: "https://github.com/neondatabase.png?size=64",
        sourceType: "github",
      },
      {
        id: "neondatabase/agent-skills::neon-auth",
        librarySlug: "neon-agent-skills",
        libraryName: "Neon Agent Skills",
        name: "Neon Auth",
        skillSlug: "neon-auth",
        sourceRepo: "neondatabase/agent-skills",
        url: "https://github.com/neondatabase/agent-skills/tree/main/skills/neon-auth",
        description:
          "Better Auth identity routing, GitHub/Google social OAuth configuration, and session verification.",
        tags: ["auth", "better-auth", "oauth"],
        faviconUrl: "https://github.com/neondatabase.png?size=64",
        sourceType: "github",
      },
      {
        id: "neondatabase/agent-skills::neon-realtime",
        librarySlug: "neon-agent-skills",
        libraryName: "Neon Agent Skills",
        name: "Neon Realtime",
        skillSlug: "neon-realtime",
        sourceRepo: "neondatabase/agent-skills",
        url: "https://github.com/neondatabase/agent-skills/tree/main/skills/neon-realtime",
        description:
          "Subscribe to live SQL queries and build reactive dashboards and collaborative feeds on Postgres.",
        tags: ["realtime", "postgres", "react"],
        faviconUrl: "https://github.com/neondatabase.png?size=64",
        sourceType: "github",
      },
    ],
  },
  {
    id: "lib-vercel-cli-browser",
    slug: "vercel-cli-and-browser",
    name: "Vercel CLI & Browser Tools",
    ownerRepo: "vercel-labs/agent-browser",
    description:
      "Ecosystem discovery and headless browser automation skills maintained by Vercel Labs.",
    homepageUrl: "https://skills.sh/vercel-labs/agent-browser/agent-browser",
    faviconUrl: "https://github.com/vercel-labs.png?size=64",
    category: "Automation & Discovery",
    isOfficial: true,
    skills: [
      {
        id: "vercel-labs/agent-browser::agent-browser",
        librarySlug: "vercel-cli-and-browser",
        libraryName: "Vercel CLI & Browser Tools",
        name: "Agent Browser",
        skillSlug: "agent-browser",
        sourceRepo: "vercel-labs/agent-browser",
        url: "https://skills.sh/vercel-labs/agent-browser/agent-browser",
        description:
          "Browser automation CLI for AI agents to navigate, fill forms, capture screenshots, and QA web apps.",
        tags: ["browser", "qa", "automation"],
        faviconUrl: "https://github.com/vercel-labs.png?size=64",
        sourceType: "skills_sh",
      },
      {
        id: "vercel-labs/skills::find-skills",
        librarySlug: "vercel-cli-and-browser",
        libraryName: "Vercel CLI & Browser Tools",
        name: "Find Skills",
        skillSlug: "find-skills",
        sourceRepo: "vercel-labs/skills",
        url: "https://skills.sh/vercel-labs/skills/find-skills",
        description:
          "Search skills.sh, verify repository trust & install counts, and install modular agent skills via npx skills.",
        tags: ["cli", "discovery", "skills"],
        faviconUrl: "https://github.com/vercel-labs.png?size=64",
        sourceType: "skills_sh",
      },
    ],
  },
  {
    id: "lib-anthropic-skills",
    slug: "anthropics-skills",
    name: "Anthropic Official Skills",
    ownerRepo: "anthropics/skills",
    description:
      "Anthropic's open-source reference library of agent skills for frontend craft, testing, and skill packaging.",
    homepageUrl: "https://github.com/anthropics/skills",
    faviconUrl: "https://github.com/anthropics.png?size=64",
    category: "Official Reference",
    isOfficial: true,
    skills: [
      {
        id: "anthropics/skills::frontend-design",
        librarySlug: "anthropics-skills",
        libraryName: "Anthropic Official Skills",
        name: "Frontend Design",
        skillSlug: "frontend-design",
        sourceRepo: "anthropics/skills",
        url: "https://skills.sh/anthropics/skills/frontend-design",
        description:
          "Craft high-conviction, non-generic web interfaces with cohesive typography, color systems, and motion.",
        tags: ["design", "ui", "anthropic"],
        faviconUrl: "https://github.com/anthropics.png?size=64",
        sourceType: "skills_sh",
      },
      {
        id: "anthropics/skills::skill-creator",
        librarySlug: "anthropics-skills",
        libraryName: "Anthropic Official Skills",
        name: "Skill Creator",
        skillSlug: "skill-creator",
        sourceRepo: "anthropics/skills",
        url: "https://skills.sh/anthropics/skills/skill-creator",
        description:
          "Guide for creating well-structured, progressive-disclosure SKILL.md modules and scripts.",
        tags: ["authoring", "specification", "anthropic"],
        faviconUrl: "https://github.com/anthropics.png?size=64",
        sourceType: "skills_sh",
      },
    ],
  },
];

export const ALL_CURATED_SKILLS: CuratedSkillItem[] = CURATED_LIBRARIES.flatMap(
  (library) => library.skills
);
