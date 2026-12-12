import { Dashboard } from "./model.ts";
import { mainPanel } from "./panel.ts";
import { initLanguage, langOf, type Env } from "./shared/lang.ts";
import { tray } from "./tray.ts";
import { widgets } from "./widget.ts";

export function createDashboard() {
  const dashboard = new Dashboard();
  return {
    async event(name: string, payload?: { type?: string }) {
      if (name === "lifecycle" && payload?.type === "start") await initLanguage();
    },
    scheduled(env: Env) {
      void dashboard.test.scheduled(env.inputs.sound === true);
    },
    render(env: Env) {
      const model = dashboard.view(langOf(env));
      return {
        tray: tray(model),
        panel: mainPanel(model),
        widget: widgets(model.lang, model.state),
      };
    },
  };
}

export default createDashboard();
