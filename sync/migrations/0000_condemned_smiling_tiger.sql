CREATE TABLE `bookmarks` (
	`id` text PRIMARY KEY NOT NULL,
	`feed` text NOT NULL,
	`episode` text NOT NULL,
	`position` integer NOT NULL,
	`label` text,
	`createdAt` integer NOT NULL,
	`removed` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `episodes` (
	`feed` text NOT NULL,
	`episode` text NOT NULL,
	`state` text NOT NULL,
	`at` integer NOT NULL,
	PRIMARY KEY(`feed`, `episode`)
);
--> statement-breakpoint
CREATE TABLE `positions` (
	`feed` text NOT NULL,
	`episode` text NOT NULL,
	`device` text NOT NULL,
	`position` integer NOT NULL,
	`at` integer NOT NULL,
	`seen` integer NOT NULL,
	PRIMARY KEY(`feed`, `episode`, `device`)
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`name` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `shows` (
	`feed` text PRIMARY KEY NOT NULL,
	`url` text NOT NULL,
	`title` text,
	`artist` text,
	`artwork` text,
	`folder` text,
	`speed` real,
	`from` integer,
	`removed` integer DEFAULT false NOT NULL
);
