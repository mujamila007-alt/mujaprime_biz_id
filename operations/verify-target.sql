SELECT
 (SELECT count(*) FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%') AS business_tables,
 (SELECT count(*) FROM sqlite_schema WHERE type='index' AND sql IS NOT NULL) AS explicit_indexes,
 (SELECT count(*) FROM pragma_foreign_key_check) AS broken_links,
 (SELECT count(*) FROM products) AS products,
 (SELECT count(*) FROM users) AS members,
 (SELECT count(*) FROM orders) AS orders;
