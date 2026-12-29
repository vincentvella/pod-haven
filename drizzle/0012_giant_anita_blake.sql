ALTER TABLE `bookmarks` ADD `syncId` text;--> statement-breakpoint
CREATE UNIQUE INDEX `uq_bookmarks_syncId` ON `bookmarks` (`syncId`);--> statement-breakpoint
ALTER TABLE `episodes` ADD `progressAt` integer;--> statement-breakpoint
ALTER TABLE `episodes` ADD `progressSeen` integer;