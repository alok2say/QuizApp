// Numbered, append-only. Never edit one that has run anywhere: add a new one.
export type Migration = { id: string; sql: string }

export const MIGRATIONS: Migration[] = [
  {
    id: '001_init',
    sql: `
create table analytics.events (
  id            uuid        primary key,
  app           text        not null,
  name          text        not null,
  user_id       text,
  anonymous_id  text,
  session_id    text,
  occurred_at   timestamptz not null,
  received_at   timestamptz not null default now(),
  path          text,
  device        text        check (device in ('mobile', 'desktop', 'tablet')),
  props         jsonb       not null default '{}'
);
create index events_app_name_time on analytics.events (app, name, occurred_at);
create index events_app_user_time on analytics.events (app, user_id, occurred_at desc);

-- "this anonymous visitor turned out to be this user", recorded at sign-up and login
create table analytics.identities (
  app            text        not null,
  anonymous_id   text        not null,
  user_id        text        not null,
  first_linked_at timestamptz not null default now(),
  primary key (app, anonymous_id, user_id)
);
create index identities_app_user on analytics.identities (app, user_id);
`,
  },
]
