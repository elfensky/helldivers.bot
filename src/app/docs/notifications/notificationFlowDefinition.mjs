import { buildMermaidDefinition } from '@/app/docs/_diagram.mjs';

const BODY = `
    %% Server
    worker["<b>Worker Thread</b><br/>polls every ~20s"]
    update["<b>Update Route</b><br/>/api/h1/update"]
    pushcheck["<b>Push Notifier</b><br/>notifyPush()"]

    %% Transport
    live["<b>Live Endpoint</b><br/>GET /api/h1/live"]
    pushapi["<b>Subscriptions</b><br/>push_subscription DB"]

    %% Push delivery
    sw["<b>Service Worker</b><br/>Serwist + push handler"]

    %% Client
    hook["<b>useLiveData</b><br/>polling hook (10s)"]

    %% Change Detection + Outputs
    detect["<b>detectChanges</b><br/>client-side diff"]
    toast["<b>Sonner Toast</b><br/>persistent"]
    webnoti["<b>Web Notification</b><br/>leader tab only"]

    %% Server: worker writes to DB
    worker -->|"HTTP"| update
    update -->|"DB write"| db[("Database")]

    %% Client: polls live endpoint which reads from DB
    hook -->|"fetch 10s"| live
    live -->|"getCampaign"| db
    hook -->|"diff"| detect

    %% Toast + Web Notification from detectChanges
    detect --> toast
    detect --> webnoti

    %% Push path (from Update Route)
    update -.-> pushcheck
    pushcheck -->|"web-push"| pushapi
    pushapi -->|"showNotification"| sw

    %% Styles matching wiki color conventions
    classDef server fill:#1c1b1b,stroke:#a855f7,color:#c084fc
    classDef database fill:#1c1b1b,stroke:#22c55e,color:#4ade80
    classDef transport fill:#1c1b1b,stroke:#3b82f6,color:#60a5fa
    classDef client fill:#1c1b1b,stroke:#06b6d4,color:#22d3ee
    classDef notification fill:#1c1b1b,stroke:#f59e0b,color:#fbbf24

    class worker,update,pushcheck server
    class db,pushapi database
    class live transport
    class hook,detect client
    class toast,webnoti,sw notification
`;

export const { DEFINITION_LR, DEFINITION_TD } = buildMermaidDefinition(BODY);
