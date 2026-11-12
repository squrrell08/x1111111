import { createFileRoute } from "@tanstack/react-router";
import GameView from "@/game/GameView";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Project Gamma — Alpha" },
      { name: "description", content: "Browser arena shooter alpha: wall-running, double jumps and free-for-all across Stackyard and Foundry." },
      { property: "og:title", content: "Project Gamma — Alpha" },
      { property: "og:description", content: "Fast browser arena shooter across three rotating arenas, including Foundry. First to 20 kills." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GameView,
});
