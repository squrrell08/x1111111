import { createFileRoute } from "@tanstack/react-router";
import GameView from "@/game/GameView";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Project Gamma — Alpha" },
      { name: "description", content: "Browser arena shooter alpha: wall-running, double jumps and free-for-all on Stackyard." },
      { property: "og:title", content: "Project Gamma — Alpha" },
      { property: "og:description", content: "Fast free-for-all arena shooter in the browser. First to 20 kills." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GameView,
});
