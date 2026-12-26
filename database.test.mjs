import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
test("private schema isolates owner and denies access to secrets", async () => {
  const db = new PGlite();
  try {
    const owner = crypto.randomUUID(),
      other = crypto.randomUUID();
    await db.exec(
      `create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);insert into auth.users values ('${owner}'),('${other}');create function auth.uid() returns uuid language sql stable as $$ select current_setting('mock.uid')::uuid $$; grant usage on schema auth to authenticated;`,
    );
    await db.exec(
      fs.readFileSync("supabase/migrations/001_private.sql", "utf8"),
    );
    await db.exec(
      `insert into command.owner(id) values ('${owner}');set role authenticated;set mock.uid='${owner}';insert into command.tasks(title) values ('private');`,
    );
    assert.equal(
      (await db.query("select * from command.tasks")).rows.length,
      1,
    );
    await assert.rejects(db.exec("select * from command.integrations"));
    await db.exec(`set mock.uid='${other}'`);
    assert.equal(
      (await db.query("select * from command.tasks")).rows.length,
      0,
    );
    await assert.rejects(
      db.exec("insert into command.tasks(title) values ('invalid')"),
    );
    await assert.rejects(
      db.exec(
        `insert into command.tasks(title,owner_id) values ('invalid','${owner}')`,
      ),
    );
    await db.exec("reset role;set role anon");
    await assert.rejects(db.exec("select * from command.tasks"));
  } finally {
    await db.close();
  }
});
