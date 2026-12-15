-- CreateTable: companies_services (join table for many-to-many Company <-> Service)
CREATE TABLE `companies_services` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `company_id` INTEGER NOT NULL,
    `service_id` INTEGER NOT NULL,

    UNIQUE INDEX `companies_services_company_id_service_id_key`(`company_id`, `service_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Drop the old JSON-string column
ALTER TABLE `companies` DROP COLUMN `services`;

-- AddForeignKey
ALTER TABLE `companies_services` ADD CONSTRAINT `companies_services_company_id_fkey` FOREIGN KEY (`company_id`) REFERENCES `companies`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `companies_services` ADD CONSTRAINT `companies_services_service_id_fkey` FOREIGN KEY (`service_id`) REFERENCES `services`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
