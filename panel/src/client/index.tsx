import "./styles.css";
import { definePterodactylExtension } from "@pterodactyl/sdk";

import NodeConfiguration from "./forms/NodeConfiguration";

export default definePterodactylExtension({
    setup({ screens, forms, views }) {
        views.override("server.stats", { load: () => import("./views/ServerStats") });
        screens.register("main", () => import("./screens/ServerScreen"));
        forms.extend("admin.node", NodeConfiguration);
    },
});
