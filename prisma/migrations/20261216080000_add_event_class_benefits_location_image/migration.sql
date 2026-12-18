-- Add benefits (JSON array), location, and image to event_classes.

ALTER TABLE `event_classes` ADD COLUMN `location` VARCHAR(191) NULL;
ALTER TABLE `event_classes` ADD COLUMN `benefits` JSON NOT NULL DEFAULT ('[]');
ALTER TABLE `event_classes` ADD COLUMN `image` VARCHAR(191) NULL;
