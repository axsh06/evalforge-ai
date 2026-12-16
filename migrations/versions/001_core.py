from alembic import op

revision = "001"
down_revision = None


def upgrade():
    op.execute("""
CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE accounts(id serial primary key,login text unique not null,salt bytea not null,password_hash bytea not null);
CREATE TABLE sessions(digest text primary key, owner int not null references accounts on delete cascade, expires timestamptz default now()+interval '7 days');
CREATE TABLE datasets(id uuid primary key,owner int references accounts on delete cascade,name text not null,version int not null,records jsonb not null,created timestamptz default now(),unique(owner,name,version));
CREATE TABLE runs(id uuid primary key,owner int not null references accounts on delete cascade,config jsonb not null,status text not null,revision int default 0,created timestamptz default now());
CREATE INDEX personal_runs ON runs(owner,created);
CREATE TABLE results(run uuid references runs on delete cascade,seq int,data jsonb not null,created timestamptz default now(),primary key(run,seq));
CREATE TABLE reviews(run uuid references runs on delete cascade,seq int,decision text,comment text,primary key(run,seq),foreign key(run,seq) references results on delete cascade);
""")


def downgrade():
    op.execute("DROP TABLE reviews,results,runs,datasets,sessions,accounts")
