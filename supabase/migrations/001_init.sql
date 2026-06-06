-- Games table
create table if not exists games (
  id text primary key,
  status text not null default 'lobby', -- lobby | playing | finished
  current_player_index integer not null default 0,
  deck jsonb not null default '[]',
  discard_pile jsonb not null default '[]',
  drawn_card jsonb,
  round integer not null default 1,
  ending_player_id text,
  scores jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Players table
create table if not exists players (
  id text primary key,
  game_id text not null references games(id) on delete cascade,
  name text not null,
  seat integer not null,
  grid jsonb not null default '[]', -- 3x4 array of {value, face_up}
  push_subscription jsonb,
  created_at timestamptz not null default now()
);

create index if not exists players_game_id on players(game_id);

-- Enable realtime on both tables
alter publication supabase_realtime add table games;
alter publication supabase_realtime add table players;
