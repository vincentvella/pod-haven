// Made by tidesync-migrations. Don't edit.
export default {
  "journal": {
    "version": "7",
    "dialect": "sqlite",
    "entries": [
      {
        "idx": 0,
        "version": "6",
        "when": 1798518889749,
        "tag": "0000_condemned_smiling_tiger",
        "breakpoints": true
      }
    ]
  },
  "migrations": {
    "m0000": "CREATE TABLE `bookmarks` (\n\t`id` text PRIMARY KEY NOT NULL,\n\t`feed` text NOT NULL,\n\t`episode` text NOT NULL,\n\t`position` integer NOT NULL,\n\t`label` text,\n\t`createdAt` integer NOT NULL,\n\t`removed` integer DEFAULT false NOT NULL\n);\n--> statement-breakpoint\nCREATE TABLE `episodes` (\n\t`feed` text NOT NULL,\n\t`episode` text NOT NULL,\n\t`state` text NOT NULL,\n\t`at` integer NOT NULL,\n\tPRIMARY KEY(`feed`, `episode`)\n);\n--> statement-breakpoint\nCREATE TABLE `positions` (\n\t`feed` text NOT NULL,\n\t`episode` text NOT NULL,\n\t`device` text NOT NULL,\n\t`position` integer NOT NULL,\n\t`at` integer NOT NULL,\n\t`seen` integer NOT NULL,\n\tPRIMARY KEY(`feed`, `episode`, `device`)\n);\n--> statement-breakpoint\nCREATE TABLE `settings` (\n\t`name` text PRIMARY KEY NOT NULL,\n\t`value` text NOT NULL\n);\n--> statement-breakpoint\nCREATE TABLE `shows` (\n\t`feed` text PRIMARY KEY NOT NULL,\n\t`url` text NOT NULL,\n\t`title` text,\n\t`artist` text,\n\t`artwork` text,\n\t`folder` text,\n\t`speed` real,\n\t`from` integer,\n\t`removed` integer DEFAULT false NOT NULL\n);\n"
  }
};
