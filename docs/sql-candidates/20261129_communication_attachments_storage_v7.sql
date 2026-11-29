-- SQL CANDIDATE — NOT APPLIED — REQUIRES SEPARATE OWNER YES
-- Do not apply until scan/cleanup and bucket creation are approved.
-- Must NOT reuse Companion or marketing storage.
-- Public bucket and executable MIME are forbidden.
-- This file is documentation + intended grants only; no bucket is created here
-- because storage.buckets inserts are environment-specific.
--
-- Intended bucket: communication_attachments (private)
-- Path: {company_id}/{ticket_or_message_id}/{uuid}_{safe_filename}
-- RLS: authenticated may insert/select only for companies they can access via
--      existing support/message RPCs. Anon: none. Public policies: none.
-- Signed download TTL: 60 seconds, issued only by a security definer RPC after
-- re-checking ticket/message access on every read.
-- Max size / MIME enforced in application contract lib/communication/secure-attachments.ts
-- until this SQL lands.
--
-- Rollback: drop policies; do not delete audit rows.

select 1;
-- Intentionally no CREATE TABLE / INSERT into storage.buckets in this candidate.
