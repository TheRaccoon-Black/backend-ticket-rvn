-- Drop the now-unused ticket_price column from the events table.
-- Per-event pricing is now handled by the event_classes table (see
-- 20261216063703_add_ticket_module).

ALTER TABLE `events` DROP COLUMN `ticket_price`;
