CREATE TABLE `bookmarks` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`episodeId` text NOT NULL,
	`episodeDbId` integer,
	`position` integer NOT NULL,
	`label` text,
	`createdAt` integer NOT NULL,
	FOREIGN KEY (`episodeDbId`) REFERENCES `episodes`(`id`) ON UPDATE no action ON DELETE cascade
);
