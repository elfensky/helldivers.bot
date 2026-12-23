import { buildMermaidDefinition } from '@/app/docs/_diagram.mjs';

const BODY = `
    subgraph Sources["DATA SOURCES"]
        api_status["<b>get_campaign_status</b><br/>Live war state + stats"]
        api_snapshot["<b>get_snapshots</b><br/>Historical snapshots (current + backfill)"]
        seed_files["<b>prisma/seed/seasons/*.json</b><br/>Bootstrap (seed data)"]
    end

    subgraph Processing["PROCESSING"]
        worker["<b>Worker Thread</b><br/>cron.js — setTimeout loop<br/>poll > validate > bucket-upsert"]
        lease["<b>Poller lease</b><br/>worker_heartbeat · one holder polls, others standby"]
        seed_script["<b>Seed Script</b><br/>prisma/seed/seed.mjs<br/>on start, when seed data changed"]
    end

    subgraph Normalized["NORMALIZED TABLES (5)"]
        h1_season["<b>h1_season</b><br/>per-season metadata + intro_order[] + points_max[]"]
        h1_status["<b>h1_status</b><br/>bucketed campaign timeseries"]
        h1_statistic["<b>h1_statistic</b><br/>bucketed stats timeseries"]
        h1_event["<b>h1_event</b><br/>current event state (mutable)"]
        h1_event_progress["<b>h1_event_progress</b><br/>bucketed event progression"]
    end

    subgraph Frontend["FRONTEND"]
        fe_live["<b>Live Dashboard</b><br/>latest bucket per faction"]
        fe_archives["<b>Archives</b><br/>full timeseries"]
        fe_rebroadcast["<b>Rebroadcast API</b><br/>reconstructed wire format"]
    end

    %% Sources → Processing
    api_status -->|"UPDATE_INTERVAL"| worker
    api_snapshot -->|"UPDATE_INTERVAL + on demand"| worker
    seed_files -->|"when changed"| seed_script

    %% Processing
    worker -->|"claim / renew"| lease

    %% Processing → Normalized
    worker --> h1_season
    worker --> h1_status
    worker --> h1_statistic
    worker --> h1_event
    worker --> h1_event_progress
    seed_script --> h1_season
    seed_script --> h1_status
    seed_script --> h1_event

    %% DB → Frontend
    h1_status -->|"latest bucket"| fe_live
    h1_statistic -->|"latest bucket"| fe_live
    h1_event -->|"active events"| fe_live
    h1_season -->|"arrays"| fe_live
    h1_status -->|"full history"| fe_archives
    h1_event -->|"all events"| fe_archives
    h1_statistic -->|"players"| fe_archives
    h1_season -->|"reconstruct"| fe_rebroadcast
    h1_status -->|"reconstruct"| fe_rebroadcast
    h1_statistic -->|"reconstruct"| fe_rebroadcast
    h1_event -->|"reconstruct"| fe_rebroadcast

    %% Styles
    classDef api fill:#1c1b1b,stroke:#3b82f6,color:#60a5fa
    classDef processing fill:#1c1b1b,stroke:#a855f7,color:#c084fc
    classDef norm fill:#1c1b1b,stroke:#22c55e,color:#4ade80
    classDef seed fill:#1c1b1b,stroke:#ec4899,color:#f472b6
    classDef frontend fill:#1c1b1b,stroke:#06b6d4,color:#22d3ee

    class api_status,api_snapshot api
    class worker,lease processing
    class h1_season,h1_status,h1_statistic,h1_event,h1_event_progress norm
    class seed_files,seed_script seed
    class fe_live,fe_archives,fe_rebroadcast frontend

    style Sources fill:#131313,stroke:#3b82f6,color:#60a5fa
    style Processing fill:#131313,stroke:#a855f7,color:#c084fc
    style Normalized fill:#131313,stroke:#22c55e,color:#4ade80
    style Frontend fill:#131313,stroke:#06b6d4,color:#22d3ee
`;

export const { DEFINITION_LR, DEFINITION_TD } = buildMermaidDefinition(BODY);
