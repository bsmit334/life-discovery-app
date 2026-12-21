-- 016: let the app's server role read and write the 015 tables (RLS is on; same pattern as the other tables).
create policy app_server_all on activity_ratings for all to app_server using (true) with check (true);
create policy app_server_all on rating_reports for all to app_server using (true) with check (true);
