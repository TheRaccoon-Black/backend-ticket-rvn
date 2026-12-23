-- AlterTable
ALTER TABLE `tickets` MODIFY `status` ENUM('PENDING', 'ACTIVE', 'CHECKED_IN', 'EXPIRED') NOT NULL DEFAULT 'ACTIVE';

-- CreateTable
CREATE TABLE `payments` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `order_ref` VARCHAR(191) NOT NULL,
    `user_id` INTEGER NOT NULL,
    `amount` INTEGER NOT NULL,
    `status` ENUM('PENDING', 'PAID', 'EXPIRED', 'FAILED') NOT NULL DEFAULT 'PENDING',
    `gateway_ref` VARCHAR(191) NULL,
    `snap_token` VARCHAR(191) NULL,
    `snap_url` VARCHAR(191) NULL,
    `paid_at` DATETIME(3) NULL,
    `expired_at` DATETIME(3) NULL,
    `ticket_ids` VARCHAR(191) NOT NULL DEFAULT '[]',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `payments_order_ref_key`(`order_ref`),
    INDEX `payments_user_id_idx`(`user_id`),
    INDEX `payments_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `_PaymentToTicket` (
    `A` INTEGER NOT NULL,
    `B` INTEGER NOT NULL,

    UNIQUE INDEX `_PaymentToTicket_AB_unique`(`A`, `B`),
    INDEX `_PaymentToTicket_B_index`(`B`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `payments` ADD CONSTRAINT `payments_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_PaymentToTicket` ADD CONSTRAINT `_PaymentToTicket_A_fkey` FOREIGN KEY (`A`) REFERENCES `payments`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `_PaymentToTicket` ADD CONSTRAINT `_PaymentToTicket_B_fkey` FOREIGN KEY (`B`) REFERENCES `tickets`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
