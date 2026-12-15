-- Runs once, when the postgres volume is created (docker-entrypoint-initdb.d).
CREATE DATABASE tumeplay_test OWNER tumeplay;
CREATE ROLE metabase LOGIN PASSWORD 'metabase';
CREATE DATABASE metabase OWNER metabase;
