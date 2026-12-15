-- Mode A: Company no longer has a many-to-many relation to Service.
-- GET /company now returns ALL services from the services table.
-- Drop the join table (data in it is no longer needed).

DROP TABLE IF EXISTS `companies_services`;
