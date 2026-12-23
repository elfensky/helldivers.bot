import { buildMermaidDefinition } from '@/app/docs/_diagram.mjs';

const BODY = `
    post_update["POST /api/h1/update"]
    detect_changes["<b>detectWarChanges()</b><br/>wars vs baselines"]
    notify_push["<b>notifyPush()</b><br/>filter"]
    query_subs["<b>Query push_subscription</b><br/>table"]
    web_push["<b>web-push fan-out</b><br/>max 50 concurrent"]
    sw_push["<b>Service Worker</b><br/>push event handler"]
    show_noti["<b>showNotification()</b><br/>self.registration"]

    post_update --> detect_changes
    detect_changes --> notify_push
    notify_push --> query_subs
    query_subs --> web_push
    web_push --> sw_push
    sw_push --> show_noti

    %% Styles matching docs color conventions
    classDef server fill:#1c1b1b,stroke:#a855f7,color:#c084fc
    classDef database fill:#1c1b1b,stroke:#22c55e,color:#4ade80
    classDef transport fill:#1c1b1b,stroke:#3b82f6,color:#60a5fa
    classDef notification fill:#1c1b1b,stroke:#f59e0b,color:#fbbf24

    class post_update,detect_changes,notify_push server
    class query_subs database
    class web_push transport
    class sw_push,show_noti notification
`;

export const { DEFINITION_LR, DEFINITION_TD } = buildMermaidDefinition(BODY);
