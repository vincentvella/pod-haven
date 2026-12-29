UPDATE `episodes` SET `episodeId` = json_extract(`enclosures`, '$[0].url') WHERE `episodeId` IS NULL;
--> statement-breakpoint
CREATE TABLE `__dup_podcasts` AS SELECT p.`id` AS `id`, k.`keep` AS `keep`, k.`folder` AS `folder` FROM `podcasts` p JOIN (SELECT `feedUrl`, min(`id`) AS `keep`, max(`folder`) AS `folder` FROM `podcasts` WHERE `feedUrl` IS NOT NULL GROUP BY `feedUrl` HAVING count(*) > 1) k ON k.`feedUrl` = p.`feedUrl`;
--> statement-breakpoint
UPDATE `podcasts` SET `folder` = coalesce(`folder`, (SELECT d.`folder` FROM `__dup_podcasts` d WHERE d.`id` = `podcasts`.`id`)) WHERE `id` IN (SELECT `keep` FROM `__dup_podcasts`);
--> statement-breakpoint
UPDATE `episodes` SET `podcastId` = (SELECT d.`keep` FROM `__dup_podcasts` d WHERE d.`id` = `episodes`.`podcastId`) WHERE `podcastId` IN (SELECT `id` FROM `__dup_podcasts` WHERE `id` <> `keep`);
--> statement-breakpoint
DELETE FROM `podcasts` WHERE `id` IN (SELECT `id` FROM `__dup_podcasts` WHERE `id` <> `keep`);
--> statement-breakpoint
DROP TABLE `__dup_podcasts`;
--> statement-breakpoint
DELETE FROM `episodes` WHERE `podcastId` NOT IN (SELECT `id` FROM `podcasts`) AND `listenedAt` IS NULL AND coalesce(`listened`, 0) = 0 AND coalesce(`progress`, 0) = 0 AND `id` NOT IN (SELECT `episodeDbId` FROM `bookmarks` WHERE `episodeDbId` IS NOT NULL);
--> statement-breakpoint
CREATE TABLE `__dup_episodes` AS SELECT `podcastId`, `episodeId`, min(`id`) AS `keep`, max(`listened`) AS `listened`, max(`dismissed`) AS `dismissed`, max(`progress`) AS `progress`, max(`listenedAt`) AS `listenedAt` FROM `episodes` WHERE `podcastId` IS NOT NULL AND `episodeId` IS NOT NULL GROUP BY `podcastId`, `episodeId` HAVING count(*) > 1;
--> statement-breakpoint
CREATE INDEX `__idx_dup_episodes` ON `__dup_episodes` (`podcastId`, `episodeId`);
--> statement-breakpoint
UPDATE `episodes` SET (`listened`, `dismissed`, `progress`, `listenedAt`) = (SELECT d.`listened`, d.`dismissed`, d.`progress`, d.`listenedAt` FROM `__dup_episodes` d WHERE d.`podcastId` = `episodes`.`podcastId` AND d.`episodeId` = `episodes`.`episodeId`) WHERE `id` IN (SELECT `keep` FROM `__dup_episodes`);
--> statement-breakpoint
UPDATE `bookmarks` SET `episodeDbId` = coalesce((SELECT d.`keep` FROM `episodes` e JOIN `__dup_episodes` d ON d.`podcastId` = e.`podcastId` AND d.`episodeId` = e.`episodeId` WHERE e.`id` = `bookmarks`.`episodeDbId`), `episodeDbId`);
--> statement-breakpoint
DELETE FROM `episodes` WHERE EXISTS (SELECT 1 FROM `__dup_episodes` d WHERE d.`podcastId` = `episodes`.`podcastId` AND d.`episodeId` = `episodes`.`episodeId` AND d.`keep` <> `episodes`.`id`);
--> statement-breakpoint
DROP TABLE `__dup_episodes`;
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_episodes_podcastId_episodeId` ON `episodes` (`podcastId`,`episodeId`);--> statement-breakpoint
CREATE UNIQUE INDEX `uq_podcasts_feedUrl` ON `podcasts` (`feedUrl`);