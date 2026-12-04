CREATE TABLE `workspace_conversations` (
	`id` varchar(36) NOT NULL,
	`userId` int NOT NULL,
	`title` varchar(200) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `workspace_conversations_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `workspace_documents` (
	`id` varchar(36) NOT NULL,
	`userId` int NOT NULL,
	`name` varchar(255) NOT NULL,
	`type` varchar(120) NOT NULL,
	`size` int NOT NULL,
	`pages` int,
	`summary` longtext,
	`extractedText` longtext NOT NULL,
	`originalBytes` longtext NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `workspace_documents_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `workspace_memories` (
	`id` varchar(36) NOT NULL,
	`userId` int NOT NULL,
	`content` longtext NOT NULL,
	`category` varchar(80) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `workspace_memories_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `workspace_messages` (
	`id` varchar(36) NOT NULL,
	`userId` int NOT NULL,
	`conversationId` varchar(36) NOT NULL,
	`role` enum('user','assistant') NOT NULL,
	`content` longtext NOT NULL,
	`sources` json,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `workspace_messages_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `workspace_notifications` (
	`id` varchar(36) NOT NULL,
	`userId` int NOT NULL,
	`title` varchar(200) NOT NULL,
	`body` longtext NOT NULL,
	`read` int NOT NULL DEFAULT 0,
	`dedupeKey` varchar(180) NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `workspace_notifications_id` PRIMARY KEY(`id`),
	CONSTRAINT `workspace_notifications_dedupeKey_unique` UNIQUE(`dedupeKey`)
);
--> statement-breakpoint
CREATE TABLE `workspace_preferences` (
	`userId` int NOT NULL,
	`name` varchar(200),
	`memoryEnabled` int NOT NULL DEFAULT 1,
	`voiceEnabled` int NOT NULL DEFAULT 1,
	`schedulerTaskUid` varchar(200),
	`schedulerEnabled` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `workspace_preferences_userId` PRIMARY KEY(`userId`)
);
--> statement-breakpoint
CREATE TABLE `workspace_reminders` (
	`id` varchar(36) NOT NULL,
	`userId` int NOT NULL,
	`title` varchar(500) NOT NULL,
	`dueAt` timestamp NOT NULL,
	`recurrence` enum('none','daily','weekly') NOT NULL DEFAULT 'none',
	`completed` int NOT NULL DEFAULT 0,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `workspace_reminders_id` PRIMARY KEY(`id`)
);
