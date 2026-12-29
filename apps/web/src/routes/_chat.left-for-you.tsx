import { createFileRoute } from "@tanstack/react-router";

import { LeftForYouPage } from "../loom/leftForYou/LeftForYouPage";

export const Route = createFileRoute("/_chat/left-for-you")({
  component: LeftForYouPage,
});
