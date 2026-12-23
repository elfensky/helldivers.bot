import { buildMermaidDefinition } from '@/app/docs/_diagram.mjs';

const BODY = `
    %% Server write path
    hd1_api["<b>Official HD1 API</b><br/>~1s updates"]
    worker["<b>Worker Thread</b><br/>polls every ~20s"]
    post_update["POST /api/h1/update"]
    update_status["<b>updateStatus()</b><br/>DB writes: h1_status, h1_event, h1_statistic"]

    %% Client poll path
    poll["<b>Client poll</b><br/>every 10s via setInterval"]
    live_api["GET /api/h1/live"]
    get_campaign["<b>getCampaign() + computeMapState()</b><br/>JSON response"]
    hook["<b>useLiveData hook</b><br/>fetch + state replacement"]
    rerender["React re-render"]
    detect_changes["<b>detectChanges</b><br/>client-side diff"]

    %% Notification outputs
    sonner_toast["<b>Sonner Toast</b><br/>always"]
    web_noti["<b>Web Notification</b><br/>tab hidden + leader + permission"]

    %% Server write flow
    hd1_api -->|"lease holder fetches"| post_update
    worker --> post_update
    post_update --> update_status

    %% Client poll flow
    poll --> live_api
    live_api --> get_campaign
    get_campaign --> hook
    hook --> rerender
    rerender --> detect_changes
    detect_changes --> sonner_toast
    detect_changes --> web_noti

    %% Styles matching docs color conventions
    classDef source fill:#1c1b1b,stroke:#3b82f6,color:#60a5fa
    classDef server fill:#1c1b1b,stroke:#a855f7,color:#c084fc
    classDef database fill:#1c1b1b,stroke:#22c55e,color:#4ade80
    classDef transport fill:#1c1b1b,stroke:#3b82f6,color:#60a5fa
    classDef client fill:#1c1b1b,stroke:#06b6d4,color:#22d3ee
    classDef notification fill:#1c1b1b,stroke:#f59e0b,color:#fbbf24

    class hd1_api source
    class worker,post_update,update_status server
    class poll,live_api,get_campaign transport
    class hook,rerender,detect_changes client
    class sonner_toast,web_noti notification
`;

export const { DEFINITION_LR, DEFINITION_TD } = buildMermaidDefinition(BODY);
