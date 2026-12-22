-- 024: these tables had row level security on but no policy for the app's server role, so online every read came back
-- empty and every write failed: messages, blocking, account reports, stories, comments, tags and night plans.
-- Same pattern as every other table: only the app server's role gets in, never the public API roles.
grant select, insert, update, delete on conversations to app_server;
drop policy if exists app_server_all on conversations;
create policy app_server_all on conversations for all to app_server using (true) with check (true);
grant select, insert, update, delete on messages to app_server;
drop policy if exists app_server_all on messages;
create policy app_server_all on messages for all to app_server using (true) with check (true);
grant select, insert, update, delete on message_reports to app_server;
drop policy if exists app_server_all on message_reports;
create policy app_server_all on message_reports for all to app_server using (true) with check (true);
grant select, insert, update, delete on message_settings to app_server;
drop policy if exists app_server_all on message_settings;
create policy app_server_all on message_settings for all to app_server using (true) with check (true);
grant select, insert, update, delete on night_plans to app_server;
drop policy if exists app_server_all on night_plans;
create policy app_server_all on night_plans for all to app_server using (true) with check (true);
grant select, insert, update, delete on user_blocks to app_server;
drop policy if exists app_server_all on user_blocks;
create policy app_server_all on user_blocks for all to app_server using (true) with check (true);
grant select, insert, update, delete on user_reports to app_server;
drop policy if exists app_server_all on user_reports;
create policy app_server_all on user_reports for all to app_server using (true) with check (true);
grant select, insert, update, delete on stories to app_server;
drop policy if exists app_server_all on stories;
create policy app_server_all on stories for all to app_server using (true) with check (true);
grant select, insert, update, delete on story_views to app_server;
drop policy if exists app_server_all on story_views;
create policy app_server_all on story_views for all to app_server using (true) with check (true);
grant select, insert, update, delete on reactions to app_server;
drop policy if exists app_server_all on reactions;
create policy app_server_all on reactions for all to app_server using (true) with check (true);
grant select, insert, update, delete on post_comments to app_server;
drop policy if exists app_server_all on post_comments;
create policy app_server_all on post_comments for all to app_server using (true) with check (true);
grant select, insert, update, delete on post_tags to app_server;
drop policy if exists app_server_all on post_tags;
create policy app_server_all on post_tags for all to app_server using (true) with check (true);
-- The app never uses Supabase's public API for tables, so its roles need no table rights at all.
revoke all on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
