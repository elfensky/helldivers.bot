import { buildMermaidDefinition } from '@/app/docs/_diagram.mjs';

const BODY = `
    subgraph Frontend["FRONTEND"]
        dash["<b>Dashboard</b><br/>Live campaign view"]
        archives["<b>/archives</b><br/>War history"]
        profile["<b>/profile</b><br/>Account, Discord & API keys"]
        docs["<b>/docs</b><br/>Documentation"]
    end

    subgraph Backend["BACKEND"]
        api_live["<b>/api/h1/live</b><br/>Polling endpoint"]
        api_data["<b>/api/h1/wars · map · history</b><br/>War archive API"]
        api_rb["<b>/api/h1/rebroadcast</b><br/>API proxy"]
        api_update["<b>/api/h1/update</b><br/>Worker trigger"]
        auth_api["<b>/api/auth/*</b><br/>BetterAuth OAuth"]
    end

    subgraph Data["DATA LAYER"]
        worker["<b>Worker Thread</b><br/>Calls every UPDATE_INTERVAL s"]
        db[("<b>PostgreSQL</b><br/>Prisma 7")]
        hd1["<b>Official HD1 API</b><br/>api.helldiversgame.com"]
    end

    dash -->|"poll 10s"| api_live
    api_live --> db
    api_data --> db
    api_rb --> db
    worker -->|"setTimeout loop"| api_update
    api_update --> db
    api_update --> hd1

    %% Styles matching wiki color conventions
    classDef frontend fill:#1c1b1b,stroke:#a855f7,color:#c084fc
    classDef backend fill:#1c1b1b,stroke:#22c55e,color:#4ade80
    classDef data fill:#1c1b1b,stroke:#f59e0b,color:#fbbf24

    class dash,archives,profile,docs frontend
    class api_live,api_data,api_rb,api_update,auth_api backend
    class worker,db,hd1 data

    style Frontend fill:#131313,stroke:#a855f7,color:#c084fc
    style Backend fill:#131313,stroke:#22c55e,color:#4ade80
    style Data fill:#131313,stroke:#f59e0b,color:#fbbf24
`;

export const { DEFINITION_LR, DEFINITION_TD } = buildMermaidDefinition(BODY);
