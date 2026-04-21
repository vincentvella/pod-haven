CREATE INDEX `idx_episodes_podcastId` ON `episodes` (`podcastId`);--> statement-breakpoint
CREATE INDEX `idx_episodes_listened_dismissed` ON `episodes` (`listened`,`dismissed`);--> statement-breakpoint
CREATE INDEX `idx_episodes_podcastId_created` ON `episodes` (`podcastId`,`created`);